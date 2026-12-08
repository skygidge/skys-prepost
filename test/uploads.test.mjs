import test from 'node:test'
import assert from 'node:assert/strict'
import express from 'express'
import { mkdtemp, readFile, writeFile, readdir, rm, utimes, symlink, truncate } from 'node:fs/promises'
import { request } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { createUploadService } from '../server/lib/uploads.js'

async function fixture(t, options = {}) {
  const dir = await mkdtemp(join(tmpdir(), 'prepost-uploads-'))
  let time = Date.now()
  const service = createUploadService({ tmpDir: dir, detectSource: u => /^https:\/\/example\.com\//.test(u) ? 'raw' : null,
    validateCampaign: async id => id === 'brief', now: () => time, ...options })
  const app = express()
  app.use(express.json())
  app.use('/api/analyze', service.router)
  const server = await new Promise(resolve => { const s = app.listen(0, '127.0.0.1', () => resolve(s)) })
  t.after(async () => { service.stopSweeper(); server.closeAllConnections(); await new Promise(r => server.close(r)); await rm(dir, { recursive: true, force: true }) })
  async function post(path, body, raw = false) {
    const res = await fetch(`http://127.0.0.1:${server.address().port}/api/analyze/${path}`, {
      method: 'POST', headers: { 'Content-Type': raw ? 'application/octet-stream' : 'application/json' },
      body: raw ? body : JSON.stringify(body) })
    return { status: res.status, body: await res.json() }
  }
  const chunk = (id, index, total, body) => post(`upload-chunk?uploadId=${id}&index=${index}&total=${total}`, body, true)
  const complete = (id, total, size, name = 'video.mov') => post('upload-complete', { uploadId: id, total, size, name })
  return { dir, service, post, chunk, complete, base: `http://127.0.0.1:${server.address().port}/api/analyze`, advance: n => { time += n } }
}

test('streams binary chunks in index order and handles concurrent retries exactly once', async t => {
  const f = await fixture(t), id = randomUUID()
  const a = Buffer.from([0, 255, 13, 10]), b = Buffer.from([2, 0, 128])
  assert.equal((await f.chunk(id, 1, 2, b)).status, 200)
  const duplicates = await Promise.all([f.chunk(id, 0, 2, a), f.chunk(id, 0, 2, a)])
  assert.deepEqual(duplicates.map(x => x.status), [200, 200])
  const completed = await Promise.all([f.complete(id, 2, 7), f.complete(id, 2, 7)])
  assert.deepEqual(completed, [{ status: 200, body: { uploadId: id, size: 7 } }, { status: 200, body: { uploadId: id, size: 7 } }])
  assert.deepEqual(await readFile(f.service.completedUploads.get(id).path), Buffer.concat([a, b]))
  assert.equal((await f.chunk(id, 0, 2, a)).status, 200)
  assert.equal((await f.chunk(id, 0, 2, Buffer.from('bad'))).status, 409)
  assert.equal((await f.complete(id, 2, 8)).status, 409)
  assert.deepEqual((await readdir(f.dir)).sort(), [`${id}.upload`])
})

test('rejects unsafe IDs, noninteger indices, excessive counts and bounded sizes', async t => {
  const f = await fixture(t, { maxChunkBytes: 4 }), id = randomUUID()
  for (const [uid, index, total] of [['../bad', 0, 1], [id, '1.2', 2], [id, '1e0', 2], [id, 0, 401], [id, 1, 1], [id, 0, 0]]) {
    assert.equal((await f.chunk(uid, index, total, 'x')).status, 400)
  }
  assert.equal((await f.chunk(id, 0, 1, '12345')).status, 413)
  assert.deepEqual(await readdir(f.dir), [])
  assert.equal((await f.complete(id, 1, 3 * 1024 ** 3 + 1)).status, 413)
  assert.equal((await f.complete(id, 1, -1)).status, 400)
  assert.equal((await f.complete(id, 1, 0)).status, 400)
})

test('400 chunks are accepted and assembled with matching completion metadata; 401 is rejected', async t => {
  const f = await fixture(t), id = randomUUID()
  assert.equal((await f.chunk(id, 0, 401, 'x')).status, 400)
  assert.equal((await f.complete(id, 401, 400)).status, 400)
  assert.equal((await f.chunk(id, 399, 400, Buffer.from([143]))).status, 200)
  // Small binary fixtures exercise the count boundary without allocating 3GiB.
  await Promise.all(Array.from({ length: 399 }, (_, i) => writeFile(join(f.dir, `${id}.${i}.chunk`), Buffer.from([i % 256]))))
  assert.equal((await f.complete(id, 400, 3 * 1024 ** 3 + 1)).status, 413)
  assert.deepEqual(await f.complete(id, 400, 400), { status: 200, body: { uploadId: id, size: 400 } })
  const entry = f.service.completedUploads.get(id)
  assert.equal(entry.total, 400)
  assert.equal(entry.chunks.length, 400)
  assert.deepEqual(await readFile(entry.path), Buffer.from(Array.from({ length: 400 }, (_, i) => i % 256)))
})

test('incomplete assembly reports missing indices and size mismatch without destroying chunks', async t => {
  const f = await fixture(t), id = randomUUID()
  await f.chunk(id, 0, 2, 'abc')
  assert.deepEqual((await f.complete(id, 2, 6)).body.missing, [1])
  assert.equal((await f.chunk(id, 1, 3, 'abc')).status, 409)
  await f.chunk(id, 1, 2, 'def')
  const mismatch = await f.complete(id, 2, 5)
  assert.equal(mismatch.status, 409)
  assert.deepEqual(mismatch.body.missing, [])
  assert.equal((await f.complete(id, 2, 6)).status, 200)
})

test('jobs validate source and campaign, truncate metadata, and preserve uploads across stream retries', async t => {
  const f = await fixture(t), id = randomUUID()
  await f.chunk(id, 0, 1, 'video'); await f.complete(id, 1, 5)
  for (const payload of [{}, { campaignId: '../brief', url: 'https://example.com/v' }, { campaignId: 'missing', uploadId: id },
    { campaignId: 'brief', url: 'https://bad.invalid/v' }, { campaignId: 'brief', uploadId: randomUUID() },
    { campaignId: 'brief', url: 'https://example.com/v', uploadId: id }, { campaignId: 'brief', uploadId: id, title: {} }]) {
    assert.ok((await f.post('jobs', payload)).status >= 400)
  }
  const job = await f.post('jobs', { campaignId: 'brief', uploadId: id, title: 't'.repeat(400), description: 'd'.repeat(6000) })
  assert.equal(job.status, 200)
  const lease = await f.service.resolveStream({ jobId: job.body.jobId })
  assert.equal(lease.meta.title.length, 300); assert.equal(lease.meta.description.length, 5000)
  const work = join(f.dir, 'work');
  const copy = await f.service.prepareUploadFile(lease.videoPath, work)
  await rm(copy)
  assert.equal((await readFile(lease.videoPath)).toString(), 'video')
  lease.release(); lease.release()
  const retry = await f.service.resolveStream({ jobId: job.body.jobId }); retry.release()
  const link = await f.post('jobs', { campaignId: 'brief', url: 'https://example.com/v' })
  const linked = await f.service.resolveStream({ jobId: link.body.jobId })
  assert.equal(linked.url, 'https://example.com/v'); linked.release()
  await assert.rejects(f.service.resolveStream({ jobId: randomUUID() }), { status: 404 })
})

test('60 minute TTL expires jobs; sweeper protects active leases and leaves unrelated files untouched', async t => {
  const f = await fixture(t), id = randomUUID(), orphan = randomUUID()
  await f.chunk(id, 0, 1, 'abc'); await f.complete(id, 1, 3)
  const job = await f.post('jobs', { campaignId: 'brief', uploadId: id })
  const lease = await f.service.resolveStream({ jobId: job.body.jobId })
  await writeFile(join(f.dir, `${orphan}.0.chunk`), 'orphan')
  await writeFile(join(f.dir, 'unrelated.upload'), 'keep')
  await symlink(join(f.dir, 'unrelated.upload'), join(f.dir, `${randomUUID()}.upload`))
  const old = new Date(Date.now() - 3 * 60 * 60 * 1000)
  for (const name of [ `${orphan}.0.chunk`, `${id}.upload`, 'unrelated.upload' ]) await utimes(join(f.dir, name), old, old)
  f.advance(60 * 60 * 1000)
  await assert.rejects(f.service.resolveStream({ jobId: job.body.jobId }), { status: 404 })
  await f.service.sweep()
  assert.equal((await readFile(lease.videoPath)).toString(), 'abc')
  assert.ok(!(await readdir(f.dir)).includes(`${orphan}.0.chunk`))
  assert.equal((await readFile(join(f.dir, 'unrelated.upload'))).toString(), 'keep')
  lease.release(); await f.service.sweep()
  assert.ok(!(await readdir(f.dir)).includes(`${id}.upload`))
})

test('stream resolver supports legacy pending uploads and url without consuming the retry source', async t => {
  const pendingUploads = new Map(), f = await fixture(t, { pendingUploads }), id = randomUUID()
  const path = join(f.dir, 'legacy'); await writeFile(path, 'legacy')
  pendingUploads.set(id, { path, campaignId: 'brief', created: Date.now() })
  const lease = await f.service.resolveStream({ jobId: id })
  assert.equal(lease.videoPath, path); assert.ok(pendingUploads.has(id)); lease.release()
  const link = await f.service.resolveStream({ url: 'https://example.com/v', campaignId: 'brief' })
  assert.equal(link.campaignId, 'brief'); link.release()
})

test('expired legacy uploads are cleaned after two hours but active leases remain protected', async t => {
  const pendingUploads=new Map(), f=await fixture(t,{pendingUploads}), id=randomUUID()
  const path=join(f.dir,'legacy-multer-file');await writeFile(path,'video')
  pendingUploads.set(id,{path,campaignId:'brief',created:Date.now()})
  const lease=await f.service.resolveStream({jobId:id})
  f.advance(3*60*60*1000);await f.service.sweep()
  assert.equal(await readFile(path,'utf8'),'video')
  lease.release();await f.service.sweep()
  await assert.rejects(readFile(path),{code:'ENOENT'})
  assert.equal(pendingUploads.has(id),false)
})

test('streamed bodies without Content-Length are capped and interrupted parts are removed', { timeout: 3000 }, async t => {
  const f = await fixture(t, { maxChunkBytes: 4 }), id = randomUUID()
  const send = (abort = false) => new Promise((resolve, reject) => {
    const req = request(`${f.base}/upload-chunk?uploadId=${id}&index=0&total=1`, {
      method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }
    }, res => { res.resume(); res.on('end', () => resolve(res.statusCode)) })
    req.on('error', err => abort ? resolve(err.code) : reject(err))
    req.write('123');
    if (abort) setImmediate(() => req.destroy())
    else req.end('45')
  })
  assert.equal(await send(), 413)
  t.diagnostic('streaming cap returned 413')
  await send(true)
  t.diagnostic('aborted client connection')
  // A queued successful retry must wait for the aborted write's cleanup.
  assert.equal((await f.chunk(id, 0, 1, 'abcd')).status, 200)
  assert.deepEqual(await readdir(f.dir), [`${id}.0.chunk`])
})

test('aggregate chunk bytes cannot exceed 3GB, even before completion', async t => {
  const f = await fixture(t), id = randomUUID()
  for (let i = 0; i < 62; i++) {
    const path = join(f.dir, `${id}.${i}.chunk`)
    await writeFile(path, ''); await truncate(path, 50 * 1024 ** 2)
  }
  assert.equal((await f.chunk(id, 62, 63, 'x')).status, 413)
  assert.ok(!(await readdir(f.dir)).includes(`${id}.62.chunk`))
})

test('missing chunk responses do not accept omitted JSON bodies', async t => {
  const f = await fixture(t)
  await assert.rejects(f.service.completeUpload(null), { status: 400 })
  await assert.rejects(f.service.createJob(null), { status: 400 })
})

test('an unexpired job retains an older upload after the upload map TTL', async t => {
  const f = await fixture(t), id = randomUUID()
  await f.chunk(id, 0, 1, 'abc'); await f.complete(id, 1, 3)
  f.advance(59 * 60 * 1000)
  const job = await f.post('jobs', { campaignId: 'brief', uploadId: id })
  f.advance(3 * 60 * 1000)
  const old = new Date(Date.now() - 3 * 60 * 60 * 1000)
  await utimes(join(f.dir, `${id}.upload`), old, old)
  await f.service.sweep()
  const lease = await f.service.resolveStream({ jobId: job.body.jobId })
  assert.equal((await readFile(lease.videoPath)).toString(), 'abc'); lease.release()
})

test('assembly never follows a pre-existing temporary-file symlink', async t => {
  const f = await fixture(t), id = randomUUID(), victim = join(f.dir, 'do-not-overwrite')
  await f.chunk(id, 0, 1, 'abc')
  await writeFile(victim, 'original')
  await symlink(victim, join(f.dir, `${id}.assemble.part`))
  assert.equal((await f.complete(id, 1, 3)).status, 500)
  assert.equal((await readFile(victim)).toString(), 'original')
  assert.equal((await f.complete(id, 1, 3)).status, 200)
})

test('failed or oversized retries do not overwrite a previously accepted chunk', async t => {
  const f = await fixture(t, { maxChunkBytes: 4 }), id = randomUUID()
  await f.chunk(id, 0, 1, 'good')
  assert.equal((await f.chunk(id, 0, 1, 'bad!!')).status, 413)
  assert.equal((await f.complete(id, 1, 4)).status, 200)
  assert.equal((await readFile(f.service.completedUploads.get(id).path)).toString(), 'good')
})
