import test from 'node:test'
import assert from 'node:assert/strict'
import * as config from '../server/config.js'
test('uses the permanent project Whisper medium model',()=>{
  assert.equal(config.WHISPER_MODEL_PATH, '/Users/insta360macstudio/skys-prepost/models/ggml-medium.en.bin')
})
