import test from 'node:test'
import assert from 'node:assert/strict'
import {score} from '../scripts/golden-test.mjs'
import expected from './golden/expected.json' with {type:'json'}

test('golden clip names Insta360, not Antigravity, as sponsor: missing disclosure is scored separately', () => {
  const check = found => score({answers:[],analysis:{sponsorship_disclosure:{found}}},expected)
    .find(row => row.check === 'disclosure')?.pass
  assert.equal(check(false),true)
  assert.equal(check(true),false)
  assert.equal(check(undefined),false)
})

test('verdicts merge intervals, deduplicate CTAs and count unique valid drone frames', async () => {
  const mod = await import('../server/lib/deepIntegration.js').catch(() => null)
  assert.ok(mod, 'Deep Integration analyzer must exist')
  const answers = mod.computeAnswers({
    cta_mentions: [{event_id:1,timecode_seconds:200,quote:'Click the link'}, {event_id:1,timecode_seconds:240,quote:'Click the link'}, {event_id:2,timecode_seconds:250,quote:'Click the link'}],
    dedicated_segments: [{start_seconds:85,end_seconds:200},{start_seconds:180,end_seconds:305}],
    feature_showcases: [{feature:'one',showcase_seconds:100,bts_seconds:110},{feature:'two',showcase_seconds:120,bts_seconds:130},{feature:'three',showcase_seconds:140,bts_seconds:150}],
    drone: {drone_frame_numbers:[1,1,2,3,999],certainty_percent:180},
  }, {duration:720,framesSent:12,meta:{title:'Example',description:'Description'}})
  assert.equal(answers.length,8)
  assert.deepEqual(answers[0].timecodes,[200])
  assert.deepEqual(answers[1].timecodes,[250])
  assert.equal(answers[3].status,'info')
  assert.match(answers[3].answer,/3:40/)
  assert.equal(answers[4].status,'yes')
  assert.equal(answers[5].status,'no')
  assert.match(answers[5].answer,/3/)
  assert.match(answers[6].answer,/25%/)
  assert.equal(answers[6].certainty,100)
  assert.match(answers[7].answer,/Example/)
})
test('segment must start strictly before 180s on every video length; one second is sufficient', async () => {
  const {computeAnswers} = await import('../server/lib/deepIntegration.js')
  for (const [start,status] of [[179.99,'yes'],[180,'no'],[181,'no']]) {
    const a=computeAnswers({dedicated_segments:[{start_seconds:start,end_seconds:start+1}]},{duration:1800,framesSent:0})
    assert.equal(a[4].status,status); assert.equal(a[3].status,'info')
  }
})
test('four distinct demonstrated features pass; an additional undemonstrated feature fails', async () => {
  const {computeAnswers} = await import('../server/lib/deepIntegration.js')
  const features=['a','b','c','d'].map((feature,i)=>({feature,showcase_seconds:i,bts_seconds:null}))
  const grade=items=>computeAnswers({feature_showcases:items},{duration:100,framesSent:0})[5].status
  assert.equal(grade(features),'yes')
  assert.equal(grade([...features,{feature:'e',showcase_seconds:null,bts_seconds:null}]),'no')
  assert.equal(grade([...features.slice(0,3),features[0]]),'no')
})
test('reject whole out-of-bounds intervals without inventing starts, ends or early passes', async () => {
  const {computeAnswers} = await import('../server/lib/deepIntegration.js')
  const grade = ranges => computeAnswers({
    dedicated_segments:ranges.map(([start_seconds,end_seconds])=>({start_seconds,end_seconds})),
  },{duration:210,framesSent:0})
  for (const range of [[-1,8],[10,211],[211,220],[3,-1],[4,4],[8,4],[NaN,3],[3,Infinity]]) {
    const a = grade([range])
    assert.equal(a[4].status,'no',JSON.stringify(range))
    assert.deepEqual(a[4].timecodes,[]); assert.deepEqual(a[2].timecodes,[])
    assert.equal(a[2].status,'missing'); assert.equal(a[3].answer,'0:00 observed')
  }
  const mixed = grade([[-1,8],[10,211],[200,210]])
  assert.deepEqual(mixed[2].timecodes,[200]); assert.equal(mixed[3].answer,'0:10 observed')
  assert.equal(mixed[4].status,'no')
  assert.deepEqual(grade([[0,210]])[4].timecodes,[0])
})
test('new deep report fields carry numeric rulesVersion at envelope level only', async () => {
  const {campaignResultFields} = await import('../server/lib/currentCampaign.js')
  const analysis = {summary_feedback:'Example'}, answers = []
  assert.deepEqual(campaignResultFields('deep-integration',{analysis,answers}),{
    analysis:{summary_feedback:'Example'}, answers:[], kind:'deep-integration', rulesVersion:3,
  })
  assert.deepEqual(campaignResultFields('custom',{analysis}),{analysis,kind:'custom'})
  assert.deepEqual(campaignResultFields(undefined,{analysis}),{analysis})
})
test('missing evidence stays missing instead of inventing timestamps', async () => {
  const mod = await import('../server/lib/deepIntegration.js').catch(() => null)
  assert.ok(mod, 'Deep Integration analyzer must exist')
  const a=mod.computeAnswers({}, {duration:90,framesSent:0,meta:{}})
  assert.equal(a[0].status,'missing')
  assert.equal(a[2].status,'missing')
  assert.equal(a[6].status,'manual')
  assert.doesNotMatch(a[6].answer,/%/)
})

test('A1 estimates below, at, and above target require human review', async () => {
  const {computeAnswers}=await import('../server/lib/deepIntegration.js')
  for(const [numbers,expected] of [[[],0],[[1],20],[[1,2,3,4,5],100]]){
    const row=computeAnswers({drone:{drone_frame_numbers:numbers,certainty_percent:99}}, {duration:10,framesSent:5})[6]
    assert.equal(row.status,'manual')
    assert.match(row.answer,new RegExp('≈'+expected+'%'))
    assert.doesNotMatch(row.answer,/yes|no\b/i)
  }
})
