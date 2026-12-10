import test from 'node:test'
import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { createRequire } from 'node:module'
import { streamJob } from './api.js'

const bundle = await build({ entryPoints: [new URL('./screens/Loading.jsx', import.meta.url).pathname],
  bundle: true, write: false, platform: 'node', format: 'cjs', packages: 'external' })
const mod = { exports: {} }
new Function('require', 'module', 'exports', bundle.outputFiles[0].text)(createRequire(import.meta.url), mod, mod.exports)

test('Loading uses the supplied job; legacy creation reuses the request UUID after a lost POST response', async t => {
  const requests = []
  t.mock.method(globalThis, 'fetch', async (_url, init) => {
    requests.push(JSON.parse(init.body))
    if (requests.length === 1) throw new Error('connection lost')
    return { ok: true, json: async () => ({ jobId: 'legacy' }) }
  })
  assert.equal(typeof mod.exports.loadingJob, 'function')
  const existing = mod.exports.loadingJob('supplied')
  assert.equal(await existing({}), 'supplied'); assert.equal(requests.length, 0)
  const legacy = mod.exports.loadingJob(null)
  const input = { campaignId: 'brief', url: 'https://example.test' }
  await assert.rejects(legacy(input), /connection lost/)
  assert.equal(await legacy(input), 'legacy'); assert.equal(await legacy(input), 'legacy')
  assert.equal(requests.length, 2); assert.deepEqual(requests[0], requests[1])
  assert.match(requests[0].requestId, /^[\da-f-]{36}$/i)
})

test('streamJob distinguishes disconnection from pipeline failure and sends only the explicit failure token', async t => {
  let source
  const old = globalThis.EventSource
  t.after(() => { globalThis.EventSource = old })
  globalThis.EventSource = class {
    constructor(url) { source = this; this.url = url; this.handlers = {} }
    addEventListener(name, cb) { this.handlers[name] = cb }
    close() { this.closed = true }
  }
  const lost = streamJob('job', () => {})
  source.handlers.error({})
  await assert.rejects(lost, e => !e.retryToken && /connection/i.test(e.message))
  assert.equal(source.closed, true)
  const reconnect = streamJob('job', () => {})
  assert.equal(source.url, '/api/analyze/stream?jobId=job')
  source.handlers.error({ data: JSON.stringify({ error: 'failed', retryToken: 'attempt' }) })
  await assert.rejects(reconnect, { message: 'failed', retryToken: 'attempt' })
  const retry = streamJob('job', () => {}, { retryToken: 'attempt' })
  assert.equal(source.url, '/api/analyze/stream?jobId=job&retry=attempt')
  source.handlers.result({ data: '{"ok":true}' })
  assert.deepEqual(await retry, { ok: true })
})
