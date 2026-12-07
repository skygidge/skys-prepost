import test from 'node:test'
import assert from 'node:assert/strict'
import * as claude from '../server/lib/claude.js'
test('refusal and truncation cannot be mistaken for a report', () => {
  assert.equal(typeof claude.parseClaudeMessage, 'function')
  assert.throws(()=>claude.parseClaudeMessage({stop_reason:'refusal',content:[]}),/declined/)
  assert.throws(()=>claude.parseClaudeMessage({stop_reason:'max_tokens',content:[]}),/truncated/)
  assert.deepEqual(claude.parseClaudeMessage({stop_reason:'end_turn',content:[{type:'thinking',thinking:'private'},{type:'text',text:'{"ok":true}'}]}),{ok:true})
})
