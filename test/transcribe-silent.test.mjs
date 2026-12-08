import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { transcribe } from '../server/lib/transcribe.js'
const exec = promisify(execFile)

test('a video with no audio continues with an explicitly empty transcript', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'prepost-silent-'))
  try {
    const video = join(dir, 'silent.mp4')
    await exec('ffmpeg', ['-v','error','-f','lavfi','-i','color=c=blue:s=64x64:d=0.2','-an','-y',video])
    const result = await transcribe(video, null, dir)
    assert.deepEqual(result, {source:'none', reason:'no-audio', segments:[], full:''})
  } finally { await rm(dir, {recursive:true, force:true}) }
})
