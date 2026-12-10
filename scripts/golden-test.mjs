#!/usr/bin/env node
import assert from 'node:assert/strict'
import { openAsBlob, createReadStream } from 'node:fs'
import { readFile, stat } from 'node:fs/promises'
import { basename, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createHash, randomUUID } from 'node:crypto'
const CHUNK_BYTES = 8 * 1024 * 1024 // 50 MiB stalls through the staging tunnel.

export function score(result, expected) {
  return Object.entries(expected).map(([n, want]) => {
    if (n === 'disclosure') {
      const actual = result.analysis?.sponsorship_disclosure?.found
      return {check:n,pass:actual === want,actual,expected:want}
    }
    const a = result.answers?.find(a => a.n === Number(n))
    let pass = false, actual = a ? `${a.status ?? ''} ${a.answer ?? ''}` : 'MISSING'
    if (a && typeof want === 'string') pass = a.status === want
    else if (a && 't' in want) {
      actual = a.timecodes?.[0] ?? 'MISSING TIMECODE'
      pass = Number.isFinite(actual) && Math.abs(actual - want.t) <= want.tol
    } else if (a && 'count' in want) {
      const count = Number(a.answer?.match(/(\d+)\s*[×x]/)?.[1] ?? NaN)
      actual += `; demonstrated=${count}`
      pass = a.status === want.status && count === want.count
    } else if (a && 'pctMin' in want) {
      const pct = Number(a.answer?.match(/(\d+(?:\.\d+)?)\s*%/)?.[1] ?? NaN)
      pass = a.status === want.status && pct >= want.pctMin && pct <= want.pctMax
    } else if (a && 'title' in want) {
      actual = JSON.stringify({ title: a.answer, description: a.detail, meta: result.meta })
      pass = a.answer === want.title && a.detail === want.description && result.meta?.title === want.title && result.meta?.description === want.description
    }
    return { check: n, pass, actual, expected: JSON.stringify(want) }
  })
}

export async function readSSE(body, onProgress) {
  if (!body) throw new Error('SSE response has no body')
  const reader = body.getReader(), decoder = new TextDecoder()
  let buffer = '', event = '', data = []
  function line(text) {
    if (text === '') {
      const type = event || 'message', payload = data.join('\n')
      event = ''; data = []
      if (!payload) return
      const value = JSON.parse(payload)
      if (type === 'error') throw new Error(value.error || 'SSE analysis failed')
      if (type === 'progress') onProgress(value)
      if (type === 'result') return value
    } else if (!text.startsWith(':')) {
      const at = text.indexOf(':'), key = at < 0 ? text : text.slice(0, at)
      let value = at < 0 ? '' : text.slice(at + 1)
      if (value.startsWith(' ')) value = value.slice(1)
      if (key === 'event') event = value
      if (key === 'data') data.push(value)
    }
  }
  try {
    while (true) {
      const { value, done } = await reader.read()
      buffer += decoder.decode(value, { stream: !done })
      let at
      while ((at = buffer.indexOf('\n')) >= 0) {
        const result = line(buffer.slice(0, at).replace(/\r$/, ''))
        buffer = buffer.slice(at + 1)
        if (result !== undefined) return result
      }
      if (done) throw new Error('SSE ended without a result')
    }
  } finally { await reader.cancel().catch(() => {}); reader.releaseLock() }
}

async function digest(stream) {
  const hash = createHash('sha256')
  let size = 0
  for await (const bytes of stream) { size += bytes.length; hash.update(bytes) }
  return { hash: hash.digest('hex'), size }
}

export async function main() {
  const [base, video, expectedPath] = process.argv.slice(2)
  if (!base || !video || !expectedPath) throw new Error('Usage: node scripts/golden-test.mjs <baseUrl> <video> <expected.json>\n       node scripts/golden-test.mjs --self-test')
  const url = new URL(base)
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.pathname !== '/') throw new Error('baseUrl must be an HTTP(S) origin, without credentials')
  const size = (await stat(video)).size
  if (size <= 300 * 1024 * 1024 || size > 3 * 1024 ** 3) throw new Error('Golden video must be >300 MiB and <=3 GiB')
  const expected = JSON.parse(await readFile(expectedPath, 'utf8'))
  for (let n = 1; n <= 8; n++) if (!(String(n) in expected)) throw new Error(`Expected check ${n} is missing`)
  const started = performance.now(), signal = AbortSignal.timeout(45 * 60 * 1000)
  let before, after
  const request = async (path, options = {}) => {
    const res = await fetch(new URL(path, url), { ...options, signal })
    if (!res.ok) { await res.body?.cancel(); throw new Error(`${path.split('?')[0]}: HTTP ${res.status}`) }
    return res
  }
  const json = async (path, data) => (await request(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) })).json()
  try {
    before = (await (await request('/api/admin/status')).json()).apiUsage
    const local = await digest(createReadStream(video))
    console.log(`Local SHA-256: ${local.hash}; ${size} bytes`)
    const file = await openAsBlob(video), chunkSize = CHUNK_BYTES, total = Math.ceil(size / chunkSize), uploadId = randomUUID()
    for (let index = 0; index < total; index++) {
      for (let attempt = 0; ; attempt++) {
        try {
          const ack = await (await request(`/api/analyze/upload-chunk?uploadId=${uploadId}&index=${index}&total=${total}`, {
            method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: file.slice(index * chunkSize, Math.min(size, (index + 1) * chunkSize)),
          })).json()
          assert.equal(ack.ok, true); assert.equal(ack.index, index)
          break
        } catch (error) {
          if (attempt === 3 || signal.aborted) throw error
          console.warn(`Chunk ${index + 1} retry ${attempt + 1}: ${error.message}`)
          await new Promise(r => setTimeout(r, [1000, 3000, 6000][attempt]))
        }
      }
      console.log(`Uploaded chunk ${index + 1}/${total}`)
    }
    const completed = await json('/api/analyze/upload-complete', { uploadId, total, size, name: basename(video) })
    assert.equal(completed.uploadId, uploadId); assert.equal(completed.size, size)
    const { jobId } = await json('/api/analyze/jobs', { uploadId, campaignId: 'deep-integration-xinkai', ...expected['8'] })
    if (typeof jobId !== 'string' || !jobId) throw new Error('No jobId returned')
    const response = await request(`/api/analyze/stream?jobId=${encodeURIComponent(jobId)}`)
    if (!response.headers.get('content-type')?.includes('text/event-stream')) throw new Error('Expected SSE Content-Type')
    const result = await readSSE(response.body, p => console.log(`Progress: ${p.step || ''} ${p.progress ?? ''}`))
    const rows = score(result, expected)
    rows.push({ check: 'duration', pass: Number.isFinite(result.duration) && Math.abs(result.duration - 720) <= 1, actual: result.duration, expected: '720 ±1 seconds' })
    if (typeof result.id !== 'string' || !/^[a-zA-Z0-9_-]+$/.test(result.id)) throw new Error('Invalid report video ID')
    const remote = await digest((await request(`/api/video/${result.id}`)).body)
    rows.push({ check: 'SHA-256', pass: remote.hash === local.hash && remote.size === size, actual: `${remote.hash} (${remote.size} bytes)`, expected: `${local.hash} (${size} bytes)` })
    console.table(rows.map(({ pass, ...row }) => ({ ...row, verdict: pass ? 'PASS' : 'FAIL' })))
    if (rows.some(r => !r.pass)) process.exitCode = 1
  } finally {
    try { after = (await (await request('/api/admin/status')).json()).apiUsage } catch { /* report unavailable, never invent zero cost */ }
    console.log(`Elapsed: ${((performance.now() - started) / 1000).toFixed(1)} seconds`)
    if (before && after && Number.isFinite(before.totalCostUsd) && Number.isFinite(after.totalCostUsd)) {
      console.log(`API usage delta: ${after.totalCalls - before.totalCalls} calls; ${after.totalInputTokens - before.totalInputTokens} input / ${after.totalOutputTokens - before.totalOutputTokens} output tokens; ~$${(after.totalCostUsd - before.totalCostUsd).toFixed(2)} (aggregate, cent-rounded; concurrent calls may be included)`)
    } else console.log('API usage/cost: unavailable')
  }
}

async function selfTest() {
  assert.equal(CHUNK_BYTES, 8 * 1024 * 1024, 'tunnel-safe 8 MiB chunks')
  assert.equal(Math.ceil(416000000 / CHUNK_BYTES), 50)
  const e = { '1': { t: 200, tol: 12 }, '6': { status: 'no', count: 3 }, '7': { status: 'manual', pctMin: 15, pctMax: 35 }, '8': { title: 'Title', description: 'Description' } }
  const result = { meta: { title: 'Title', description: 'Description' }, answers: [
    { n: 1, timecodes: [212] }, { n: 6, status: 'no', answer: 'No, only 3× key-feature showcases and corresponding BTS' },
    { n: 7, status: 'manual', answer: '≈25% A1 drone footage' }, { n: 8, answer: 'Title', detail: 'Description' },
  ] }
  assert.equal(score(result, e).every(r => r.pass), true)
  assert.equal(score({answers:[{n:7,status:'yes',answer:'≈25% A1 drone footage'}]},e).find(r=>r.check==='7').pass,false)
  result.answers[0].timecodes = [213]
  assert.equal(score(result, e)[0].pass, false)
  result.answers[1].answer = 'No, only 2× key-feature showcases and corresponding BTS'
  assert.equal(score(result, e)[1].pass, false)
  result.answers[2].answer = '≈40% A1 drone footage'
  assert.equal(score(result, e)[2].pass, false)
  result.answers[3].detail = 'wrong'
  assert.equal(score(result, e)[3].pass, false)
  assert.equal(score({ answers: [] }, e).some(r => r.pass), false)
  const bytes = new TextEncoder().encode(': hb\r\n\r\nevent: progress\r\ndata: {"step":"café"}\r\n\r\nevent: result\ndata: {"id":\ndata: "ok"}\n\n')
  const body = new ReadableStream({ start(c) { for (const b of bytes) c.enqueue(Uint8Array.of(b)); c.close() } })
  assert.deepEqual(await readSSE(body, () => {}), { id: 'ok' })
  await assert.rejects(readSSE(new ReadableStream({ start(c) { c.close() } }), () => {}), /without a result/)
  console.log('PASS: scorer boundaries, missing answers, metadata, fragmented UTF-8/CRLF/multiline SSE, premature EOF')
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    if (process.env.NODE_TEST_CONTEXT || process.argv[2] === '--self-test') await selfTest()
    else await main()
  } catch (error) { console.error(`FAIL: ${error.message}`); process.exitCode = 1 }
}
