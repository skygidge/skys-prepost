import test from 'node:test'
import assert from 'node:assert/strict'
import * as claude from '../server/lib/claude.js'
import Anthropic from '@anthropic-ai/sdk'
for (const [status,type,msg,billing] of [
  [400,'invalid_request_error','Your CREDIT BALANCE IS TOO LOW',true],
  [402,'billing_error','Payment required',true],
  [402,'api_error','Payment required',true],
  [400,'billing_error','Billing is unavailable',true],
  [400,'invalid_request_error','You have reached your specified API usage limits. You will regain access on January 1.',true],
  [429,'rate_limit_error','You have reached your specified API usage limits',false],
  [400,'invalid_request_error','Invalid image',false],
  [429,'rate_limit_error','Rate limit',false],
  [529,'overloaded_error','Overloaded',false],
]) test('mock SDK '+status+' '+msg,async t=>{
  const error=Anthropic.APIError.generate(status,{error:{type,message:msg}},undefined,new Headers())
  t.mock.method(globalThis,'fetch',async()=>{throw Error('network disabled')})
  const sdk={beta:{messages:{stream(){return {finalMessage:async()=>{throw error}}}}}}
  await assert.rejects(claude.structuredClaude({content:[],schema:{}},sdk),
    err=>billing ? err.code==='OUT_OF_CREDITS' : err===error)
})
test('refusal and truncation cannot be mistaken for a report', () => {
  assert.equal(typeof claude.parseClaudeMessage, 'function')
  assert.throws(()=>claude.parseClaudeMessage({stop_reason:'refusal',content:[]}),/declined/)
  assert.throws(()=>claude.parseClaudeMessage({stop_reason:'max_tokens',content:[]}),/truncated/)
  assert.deepEqual(claude.parseClaudeMessage({stop_reason:'end_turn',content:[{type:'thinking',thinking:'private'},{type:'text',text:'{"ok":true}'}]}),{ok:true})
})
