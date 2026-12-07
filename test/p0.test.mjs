import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { CLAUDE_MODEL, API_PRICING } from '../server/config.js'

test('release model and pricing match the approved hotfix', () => {
  assert.equal(CLAUDE_MODEL, 'claude-opus-5-5')
  assert.deepEqual(API_PRICING, { inputPerMTok: 4, outputPerMTok: 20 })
})
test('analysis has a ten minute deadline', () => {
  assert.match(readFileSync(new URL('../server/lib/analyze.js', import.meta.url), 'utf8'), /controller\.abort\(\), 600000/)
})
test('SSE heartbeats are scheduled and cleared', () => {
  const source = readFileSync(new URL('../server/routes/analyze.js', import.meta.url), 'utf8')
  assert.match(source, /res\.write\(': hb\\n\\n'\)/)
  assert.match(source, /15000/)
  assert.match(source, /clearInterval\(hb\)/)
})
