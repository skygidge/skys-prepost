import test from 'node:test'
import assert from 'node:assert/strict'
import * as api from './api.js'

test('uploads sequential 8 MiB slices and completes with the original metadata', async () => {
  assert.equal(typeof api.uploadInChunks, 'function')
  const calls = [], progress = []
  const original = globalThis.fetch
  globalThis.fetch = async (url, options) => {
    calls.push({ url, options })
    return { ok: true, json: async () => ({}) }
  }
  try {
    const file = { size: 17 * 1024 * 1024, name: 'movie.mov', slice: (a, b) => ({ a, b }) }
    const id = await api.uploadInChunks(file, { onProgress: p => progress.push(p) })
    assert.match(id, /^[0-9a-f-]{36}$/)
    assert.deepEqual(calls.slice(0, 3).map(c => c.options.body), [
      { a: 0, b: 8388608 }, { a: 8388608, b: 16777216 }, { a: 16777216, b: 17825792 },
    ])
    assert.equal(calls[3].url, '/api/analyze/upload-complete')
    assert.deepEqual(JSON.parse(calls[3].options.body), { uploadId: id, total: 3, size: 17825792, name: 'movie.mov' })
    assert.equal(progress.at(-1), 1)
  } finally { globalThis.fetch = original }
})

test('pre-aborted uploads send no requests', async () => {
  assert.equal(typeof api.uploadInChunks, 'function')
  const controller = new AbortController()
  controller.abort()
  await assert.rejects(api.uploadInChunks({ size: 1 }, { signal: controller.signal }), { name: 'AbortError' })
})

test('rejects files over 3 GiB before uploading', async () => {
  assert.equal(typeof api.uploadInChunks, 'function')
  await assert.rejects(api.uploadInChunks({ size: 3221225473 }), /3 GB/)
})

test('creates jobs with title/description and only the chosen source', async () => {
  assert.equal(typeof api.createJob, 'function')
  const original = globalThis.fetch
  let sent
  globalThis.fetch = async (url, options) => {
    assert.equal(url, '/api/analyze/jobs')
    sent = JSON.parse(options.body)
    return { ok: true, json: async () => ({ jobId: 'job-1' }) }
  }
  try {
    const payload = { campaignId: 'deep', uploadId: 'upload-1', title: 'Title', description: 'Description' }
    assert.equal(await api.createJob(payload), 'job-1')
    assert.deepEqual(sent, payload)
  } finally { globalThis.fetch = original }
})

test('a failed chunk is retried with the same upload ID and bytes', async () => {
  const original = globalThis.fetch
  const calls = []
  globalThis.fetch = async (url, options) => {
    calls.push({ url, options })
    if (calls.length === 1) return { ok: false, status: 502, json: async () => ({}) }
    return { ok: true, json: async () => ({}) }
  }
  try {
    await api.uploadInChunks({ size: 5, name: 'test.mp4', slice: (a, b) => ({ a, b }) })
    assert.equal(calls.length, 3)
    assert.equal(calls[0].url, calls[1].url)
    assert.equal(calls[0].options.body, calls[1].options.body)
  } finally { globalThis.fetch = original }
})

test('cancelling during retry backoff does not send more chunks or complete', async () => {
  const original = globalThis.fetch
  const controller = new AbortController()
  let calls = 0
  globalThis.fetch = async () => { calls++; return { ok: false, status: 530, json: async () => ({}) } }
  try {
    const promise = api.uploadInChunks({ size: 5, name: 'test.mp4', slice() {} }, { signal: controller.signal })
    setTimeout(() => controller.abort(), 20)
    await assert.rejects(promise, { name: 'AbortError' })
    assert.equal(calls, 1)
  } finally { globalThis.fetch = original }
})

test('chunks never overlap in flight', async () => {
  const original = globalThis.fetch
  let active = 0, max = 0
  globalThis.fetch = async () => {
    max = Math.max(max, ++active)
    await new Promise(resolve => setImmediate(resolve))
    active--
    return { ok: true, json: async () => ({}) }
  }
  try {
    await api.uploadInChunks({ size: 120 * 1024 ** 2, name: 'video.mp4', slice() {} })
    assert.equal(max, 1)
  } finally { globalThis.fetch = original }
})

test('job streaming uses only jobId and cancellation closes and rejects', async () => {
  const original = globalThis.EventSource
  let source
  globalThis.EventSource = class {
    constructor(url) { this.url = url; this.handlers = {}; source = this }
    addEventListener(name, handler) { this.handlers[name] = handler }
    close() { this.closed = true }
  }
  try {
    const progress = []
    const stream = api.streamJob('job 1', event => progress.push(event))
    assert.equal(source.url, '/api/analyze/stream?jobId=job+1')
    source.handlers.progress({ data: '{"step":"Frames","progress":20}' })
    assert.deepEqual(progress, [{ step: 'Frames', progress: 20 }])
    stream.cancel()
    await assert.rejects(stream, /Cancelled/)
    assert.equal(source.closed, true)
    source.handlers.progress({ data: '{"step":"Late event","progress":99}' })
    assert.equal(progress.length, 1)
  } finally { globalThis.EventSource = original }
})
