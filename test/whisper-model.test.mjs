import test from 'node:test'
import assert from 'node:assert/strict'
import * as config from '../server/config.js'
import { fileURLToPath } from 'node:url'
test('uses the permanent project Whisper medium model',()=>{
  assert.equal(config.WHISPER_MODEL_PATH, fileURLToPath(new URL('../models/ggml-medium.en.bin', import.meta.url)))
})
