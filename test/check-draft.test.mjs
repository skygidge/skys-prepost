import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as draft from '../src/checkDraft.mjs'

test('unchanged legacy presets present their real checklist and reuse the original ID', async () => {
  const preset = {id:'built-in', description:'summary', checklist:[{point:'Show the lens', required:true, suggested_placement:'intro'},{item:'Show the case',required:false}]}
  assert.equal(typeof draft.presetText,'function')
  const brief = draft.presetText(preset)
  for (const text of ['Show the lens','Required','intro','Optional','Show the case']) assert.ok(brief.includes(text))
  assert.equal(await draft.resolvePreset({preset,brief}, () => assert.fail('unnecessary save')),preset)
})
test('an edited copy preserves exact text, optional title and stable save token',async () => {
  assert.equal(typeof draft.resolvePreset,'function')
  const original={id:'one', brief:'Before 0:15?'}
  const saved=await draft.resolvePreset({preset:original,brief:'Before 0:05?\n',title:'  Timing  ',requestId:'save-token'},async p=>({...p,id:'two'}))
  assert.deepEqual(saved,{id:'two',name:'Timing',brief:'Before 0:05?\n',requestId:'save-token'})
  assert.equal(original.brief,'Before 0:15?')
})
test('blank name requests automatic naming; missing requirements cannot run',async () => {
  assert.equal(typeof draft.resolvePreset,'function')
  const saved=await draft.resolvePreset({brief:'Is a logo shown?',title:'  ',requestId:'token'},async p=>p)
  assert.equal(saved.name,'')
  await assert.rejects(draft.resolvePreset({brief:'  ',title:'Title only'},()=>assert.fail()),/requirements/i)
})
