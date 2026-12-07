import test from 'node:test'
import assert from 'node:assert/strict'

test('verdicts merge intervals, deduplicate CTAs and count unique valid drone frames', async () => {
  const mod = await import('../server/lib/deepIntegration.js').catch(() => null)
  assert.ok(mod, 'Deep Integration analyzer must exist')
  const answers = mod.computeAnswers({
    cta_mentions: [{timecode_seconds:200,quote:'Click the link'}, {timecode_seconds:210,quote:'Click the link'}, {timecode_seconds:571,quote:'Get A1'}],
    dedicated_segments: [{start_seconds:85,end_seconds:200},{start_seconds:180,end_seconds:305}],
    feature_showcases: [{feature:'one',showcase_seconds:100,bts_seconds:110},{feature:'two',showcase_seconds:120,bts_seconds:130},{feature:'three',showcase_seconds:140,bts_seconds:150}],
    drone: {drone_frame_numbers:[1,1,2,3,999],certainty_percent:180},
  }, {duration:720,framesSent:12,meta:{title:'Example',description:'Description'}})
  assert.equal(answers.length,8)
  assert.deepEqual(answers[0].timecodes,[200])
  assert.deepEqual(answers[1].timecodes,[571])
  assert.equal(answers[3].status,'yes')
  assert.match(answers[3].answer,/3:40/)
  assert.equal(answers[4].status,'yes')
  assert.equal(answers[5].status,'no')
  assert.match(answers[5].answer,/3/)
  assert.match(answers[6].answer,/25%/)
  assert.equal(answers[6].certainty,100)
  assert.match(answers[7].answer,/Example/)
})
test('missing evidence stays missing instead of inventing timestamps', async () => {
  const mod = await import('../server/lib/deepIntegration.js').catch(() => null)
  assert.ok(mod, 'Deep Integration analyzer must exist')
  const a=mod.computeAnswers({}, {duration:90,framesSent:0,meta:{}})
  assert.equal(a[0].status,'missing')
  assert.equal(a[2].status,'missing')
  assert.equal(a[6].status,'missing')
})
