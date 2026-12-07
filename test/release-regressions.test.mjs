import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
test('Whisper medium model location can survive Homebrew upgrades', () => {
  const value=execFileSync(process.execPath,['--input-type=module','-e',"import {WHISPER_MODEL_PATH} from './server/config.js';console.log(WHISPER_MODEL_PATH)"],{cwd:new URL('..',import.meta.url),env:{...process.env,WHISPER_MODEL_PATH:'/custom/medium.en.bin'},encoding:'utf8'})
  assert.equal(value.trim(),'/custom/medium.en.bin')
})
test('brief parsing uses structured streaming rather than the first thinking block', () => {
  const source=readFileSync(new URL('../server/routes/campaigns.js',import.meta.url),'utf8')
  assert.ok(source.includes('structuredClaude('))
  assert.ok(!source.includes('msg.content[0]'))
})
