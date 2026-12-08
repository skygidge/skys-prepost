import test from 'node:test'
import assert from 'node:assert/strict'
const ui = await import('./presentation.mjs').catch(()=>({}))
test('messages are newest first without mutating the feed',()=>{
  assert.equal(typeof ui.newestMessages,'function')
  const rows=[{at:'2026-12-07T14:00:00-08:00',text:'old'},{at:'2026-12-07T15:00:00-08:00',text:'new'}]
  assert.deepEqual(ui.newestMessages(rows).map(x=>x.text),['new','old'])
  assert.equal(rows[0].text,'old')
})
test('work states have explicit accessible labels and distinct colors',()=>{
  assert.equal(typeof ui.workStatus,'function')
  for(const [key,color,label] of [['ongoing','blue','Ongoing work'],['input','orange','Needs your input'],['failure','red','Failure'],['claude','purple','Job is with Claude']]){
    assert.equal(ui.workStatus(key).color,color)
    assert.equal(ui.workStatus(key).label,label)
  }
  assert.equal(ui.workStatus('ongoing').animated,true)
  assert.equal(ui.workStatus('failure').animated,false)
})
