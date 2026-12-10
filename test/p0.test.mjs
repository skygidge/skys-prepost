import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { EventEmitter } from 'node:events'
import { tmpdir } from 'node:os'
import { createUploadService } from '../server/lib/uploads.js'
import { CLAUDE_MODEL, API_PRICING } from '../server/config.js'

test('release model and pricing match the approved hotfix', () => {
  assert.equal(CLAUDE_MODEL, 'claude-opus-5-5')
  assert.deepEqual(API_PRICING, { inputPerMTok: 4, outputPerMTok: 20 })
})
test('analysis has a ten minute deadline', () => {
  assert.match(readFileSync(new URL('../server/lib/analyze.js', import.meta.url), 'utf8'), /controller\.abort\(\), 600000/)
})
test('idle SSE clients receive 15-second heartbeat comments until disconnect or completion', async t => {
  t.mock.timers.enable({ apis: ['setInterval'] })
  const service = createUploadService({ tmpDir: tmpdir(), detectSource: () => 'raw', validateCampaign: async () => true })
  const query = await service.createJob({ url: 'https://example.test/video', campaignId: 'brief' })
  const gate = Promise.withResolvers()
  const subscribe = service.streamHandler(() => gate.promise, () => {})
  const response = () => Object.assign(new EventEmitter(), {
    writes: [], writeHead() {}, flushHeaders() {}, write(data) { this.writes.push(data) },
    end() { this.writableEnded = true },
  })
  const a = response(), b = response()
  await subscribe({ query }, a); await subscribe({ query }, b)
  t.mock.timers.tick(14999)
  assert.deepEqual(a.writes, [])
  t.mock.timers.tick(1)
  assert.deepEqual(a.writes, [': hb\n\n'])
  a.emit('close')
  t.mock.timers.tick(15000)
  assert.equal(a.writes.length, 1); assert.equal(b.writes.length, 2)
  gate.resolve({ ok: true })
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(b.writableEnded, true)
  t.mock.timers.tick(15000)
  assert.equal(b.writes.length, 2)
})
