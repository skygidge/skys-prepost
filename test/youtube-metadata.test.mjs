import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import * as download from '../server/lib/download.js'
import { computeAnswers } from '../server/lib/deepIntegration.js'

for (const [name, input, printed, expected, retry] of [
  ['blank name', '   ', {title:'YT title', description:'First\nSecond'}, ['YT title','First\nSecond'], false],
  ['typed override on cookie retry', '  Sky cut  ', {title:'YT title',description:'YT description'}, ['Sky cut','YT description'], true],
  ['missing metadata', '', null, ['Not provided','Not provided'], false],
  ['partial metadata', 'My cut', {description:null}, ['My cut','Not provided'], false],
]) test('YouTube check 8: '+name, async t=>{
  const dir=await mkdtemp(join(tmpdir(),'prepost-meta-'))
  t.after(()=>rm(dir,{recursive:true,force:true}))
  let calls=0
  const run=async (cmd,args)=>{
    calls++
    assert.equal(cmd,'yt-dlp')
    assert.equal(args[args.indexOf('--print')+1],'after_move:%(.{title,description})j')
    if(retry && calls===1) throw new Error('Fixture requires cookies')
    if(retry) assert.ok(args.includes('--cookies-from-browser'))
    await writeFile(args[args.indexOf('-o')+1],'offline video')
    return {stdout:printed ? JSON.stringify(printed) : 'not JSON'}
  }
  const result=await download.downloadYouTube('https://youtu.be/abcdefghijk',dir,{title:input},run)
  assert.equal(calls,retry?2:1)
  const row=computeAnswers({}, {duration:1,framesSent:0,meta:result.meta})[7]
  assert.deepEqual([row.answer,row.detail,row.status],[...expected,'info'])
})
