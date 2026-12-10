import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import express from 'express'
import { createUploadService, JOB_TTL_MS } from '../server/lib/uploads.js'

const payload = { campaignId: 'brief', url: 'https://example.test/video' }
async function setup(t, run, options = {}, sendSSE = (res, event, data) =>
  res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)) {
  const dir = await mkdtemp(join(tmpdir(), 'job-replay-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  let clock = Date.now(), campaignExists = true
  const service = createUploadService({ tmpDir: dir, detectSource: () => 'raw',
    validateCampaign: async () => campaignExists, now: () => clock, ...options })
  const app = express().use(express.json()).use(service.router)
  if (run) {
    assert.equal(typeof service.streamHandler, 'function', 'stream subscriptions must share a pipeline')
    app.get('/stream', service.streamHandler(run, sendSSE))
  }
  const server = app.listen(0, '127.0.0.1')
  await new Promise((resolve, reject) => server.once('listening', resolve).once('error', reject))
  t.after(async () => { server.closeAllConnections(); await new Promise(r => server.close(r)) })
  const base = 'http://127.0.0.1:' + server.address().port
  const post = async body => {
    const res = await fetch(base + '/jobs', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    return { status: res.status, ...await res.json() }
  }
  const stream = (jobId, retry) => fetch(base + '/stream?' + new URLSearchParams({ jobId, ...(retry && { retry }) }))
  return { dir, post, stream, service, expire: () => { clock += JOB_TTL_MS }, archive: () => { campaignExists = false } }
}

test('concurrent POSTs with the same UUID bind one job; conflicts never replace it', async t => {
  const f = await setup(t), requestId = randomUUID(), body = { ...payload, requestId }
  const [a, b] = await Promise.all([f.post(body), f.post({ ...body, requestId: requestId.toUpperCase() })])
  assert.equal(a.status, 200); assert.deepEqual(a, b)
  for (const change of [{ title: 'new' }, { description: 'new' }, { campaignId: 'other' }, { url: payload.url + '2' }])
    assert.equal((await f.post({ ...body, ...change })).status, 409)
  assert.equal((await f.post({ ...body, requestId: 'bad' })).status, 400)
  assert.notEqual((await f.post(payload)).jobId, (await f.post(payload)).jobId)
  f.archive()
  assert.deepEqual(await f.post(body), a, 'replay must not depend on mutable campaign state')
})

test('disconnected and concurrent listeners share work across TTL, replay latest progress and result, then expire', async t => {
  const gate = Promise.withResolvers()
  let calls = 0
  const f = await setup(t, async ({ onProgress }) => {
    calls++; onProgress({ progress: 42 }); await gate.promise; return { report: 'one' }
  })
  t.after(gate.resolve)
  const body = { ...payload, requestId: randomUUID() }, job = await f.post(body)
  const first = await f.stream(job.jobId)
  const reader = first.body.getReader()
  assert.match(new TextDecoder().decode((await reader.read()).value), /42/)
  await reader.cancel()
  f.expire(); await f.service.sweep()
  assert.deepEqual(await f.post(body), job)
  const joined = await f.stream(job.jobId)
  gate.resolve()
  const contents = await joined.text()
  assert.match(contents, /event: progress\ndata: {"progress":42}/)
  assert.match(contents, /event: result\ndata: {"report":"one"}/)
  assert.match(await (await f.stream(job.jobId, randomUUID())).text(), /event: result/)
  assert.equal(calls, 1)
  f.expire(); await f.service.sweep()
  assert.equal((await f.stream(job.jobId)).status, 404)
  assert.notEqual((await f.post(body)).jobId, job.jobId)
})

test('failed attempts replay; only an explicit retry of the observed failure may run again', async t => {
  let calls = 0
  const f = await setup(t, async () => { if (++calls <= 2) throw new Error('pipeline failed'); return { ok: true } })
  const { jobId } = await f.post(payload)
  const read = async retry => (await f.stream(jobId, retry)).text()
  const first = await read()
  assert.match(first, /event: error/)
  const token = text => JSON.parse(text.match(/event: error\ndata: ([^\n]+)/)[1]).retryToken
  const a = token(first); assert.ok(a)
  assert.equal(await read(), first)
  const [retry, duplicate] = await Promise.all([read(a), read(a)])
  assert.equal(retry, duplicate); assert.equal(calls, 2)
  const b = token(retry); assert.notEqual(b, a)
  assert.match(await read(b), /event: result/)
  assert.match(await read(b), /event: result/)
  assert.equal(calls, 3)
})

test('credit failure replays its code without a paid retry or a retry token', async t => {
  let calls=0
  const f=await setup(t,async()=>{calls++;throw Object.assign(new Error('Billing unavailable'),{code:'OUT_OF_CREDITS'})})
  const {jobId}=await f.post(payload)
  for(const retry of [undefined,undefined,randomUUID()]){
    const s=await (await f.stream(jobId,retry)).text()
    const data=JSON.parse(s.match(/event: error\ndata: ([^\n]+)/)[1])
    assert.equal(data.code,'OUT_OF_CREDITS');assert.equal(data.retryToken,undefined)
  }
  assert.equal(calls,1)
})

test('expiry during async source validation cannot launch an orphaned pipeline', async t => {
  const pendingUploads = new Map(), entered = Promise.withResolvers(), resume = Promise.withResolvers()
  let calls = 0
  const f = await setup(t, async () => { calls++; return {} }, { pendingUploads,
    validateCampaign: async () => { entered.resolve(); await resume.promise; return true } })
  const id = randomUUID(), path = join(f.dir, 'legacy-file')
  await writeFile(path, 'input')
  pendingUploads.set(id, { path, campaignId: 'brief', created: Date.now() - 1000 })
  const response = f.stream(id)
  await entered.promise; f.expire(); await f.service.sweep(); resume.resolve()
  assert.equal((await response).status, 404); assert.equal(calls, 0)
})

test('one subscriber write failure does not fail a healthy pipeline or permit paid retry', async t => {
  const gate = Promise.withResolvers()
  let broken = true, calls = 0
  const f = await setup(t, async ({ onProgress }) => {
    calls++; await gate.promise; onProgress({ progress: 90 }); return { ok: true }
  }, {}, (res, event, data) => {
    if (broken && event === 'progress') { broken = false; throw new Error('subscriber write failed') }
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
  })
  const { jobId } = await f.post(payload)
  const first = await f.stream(jobId), second = await f.stream(jobId)
  gate.resolve()
  await first.text().catch(() => {})
  assert.match(await second.text(), /event: result/)
  assert.match(await (await f.stream(jobId)).text(), /event: result/)
  assert.equal(calls, 1)
})
