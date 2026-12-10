import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import * as campaigns from '../server/routes/campaigns.js'

// Run the route after body/multipart decoding, with a private directory and no network.
async function invoke(router, method, path, req = {}) {
  const route = router.stack.find(l => l.route?.path === path && l.route.methods[method]).route
  const res = { code: 200, status(code) { this.code = code; return this }, json(data) { this.data = data } }
  await route.stack.at(-1).handle(req, res)
  return res
}
async function fixture(t) {
  const dir = await mkdtemp(join(tmpdir(), 'prepost-presets-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  let calls = 0
  const parse = async ({type}) => {
    calls++
    assert.equal(type, 'campaign')
    return {data:{name:'Generated title', description:'Demo', checklist:[{item:'Show a clock', required:true, suggested_placement:''}]}}
  }
  const router = () => campaigns.createCampaignRouter({dir, parse})
  const app = router()
  return { dir, router, app, calls: () => calls, post: (body, file) => invoke(app, 'post', '/', {body,file}) }
}
test('same request across concurrent retries and a fresh router saves one exact brief and pays once', async t => {
  const f = await fixture(t), body = {requestId:randomUUID(), brief:'  Show a clock.\r\n\n'}
  const [a,b] = await Promise.all([f.post(body),f.post(body)])
  assert.equal(a.code,200); assert.deepEqual(b.data,a.data)
  assert.equal(a.data.name,'Generated title'); assert.equal(a.data.kind,'custom')
  assert.equal(a.data.brief,body.brief)
  assert.deepEqual((await invoke(f.router(),'post','/',{body})).data,a.data)
  assert.equal((await f.post({...body,brief:'other'})).code,409)
  assert.equal((await f.post({...body,name:'different'})).code,409)
  assert.equal(f.calls(),1); assert.deepEqual(await readdir(f.dir),[a.data.id + '.json'])
})
test('campaign creation preserves the public billing code and writes no preset',async t=>{
  const f=await fixture(t)
  const app=campaigns.createCampaignRouter({dir:f.dir,parse:async()=>{throw Object.assign(new Error('billing'),{code:'OUT_OF_CREDITS'})}})
  const res=await invoke(app,'post','/',{body:{brief:'Describe this clip'}})
  assert.equal(res.code,402);assert.equal(res.data.code,'OUT_OF_CREDITS')
  assert.deepEqual(await readdir(f.dir),[])
})
test('old named/file clients make unique custom copies, without inheriting built-in behavior', async t => {
  const f = await fixture(t), file = {originalname:'brief.md', buffer:Buffer.from('  Only this rule\r\n')}
  const body = {name:'deep-integration-xinkai',kind:'deep-integration',pinned:true}
  const a = await f.post(body,file), b = await f.post(body,file)
  assert.equal(a.code,200); assert.equal(b.code,200)
  assert.equal(a.data.name,body.name); assert.equal(a.data.brief,file.buffer.toString())
  assert.equal(a.data.kind,'custom'); assert.ok(!a.data.pinned)
  assert.notEqual(a.data.id,body.name); assert.notEqual(b.data.id,a.data.id)
  assert.equal((await f.post({brief:'ok',requestId:'bad'})).code,400)
  assert.equal((await f.post({brief:'  '})).code,400); assert.equal(f.calls(),2)
})
test('both reads serve current A1 requirements without modifying old stored JSON', async t => {
  const f = await fixture(t), id = 'deep-integration-xinkai'
  const raw = JSON.stringify({id,name:'Old name',kind:'deep-integration',pinned:true,checklist:[]})
  const path = join(f.dir,id+'.json'); await writeFile(path,raw)
  const one = (await invoke(f.app,'get','/:id',{params:{id}})).data
  const list = (await invoke(f.app,'get','/')).data
  assert.deepEqual(list,[one]); assert.equal(one.name,'A1 Deep Integration 5 Rules Check – Xinkai Wang')
  assert.match(one.brief,/before 3:00/i); assert.match(one.brief,/Antigravity/)
  assert.equal(one.checklist.length,5); assert.equal(await readFile(path,'utf8'),raw)
})
test('custom grading returns only saved checklist rows in order, with evidence and bounded timestamps', async () => {
  const {analyzeCustom} = await import('../server/lib/customGrader.js')
  const result = await analyzeCustom({campaign:{checklist:[
    {id:1,point:'clock',required:true},{id:2,point:'bell',required:false}
  ]},frames:[],transcript:{segments:[{time:0,text:'a clock'}]},duration:10}, async ({type,schema}) => {
    assert.equal(type,'custom-analysis'); assert.deepEqual(Object.keys(schema.properties),['checklist'])
    return {data:{checklist:[{id:2,status:'missing',evidence:'No bell',timecode:999},
      {id:1,status:'pass',evidence:'A clock at the opening',timecode:0},
      {id:4,status:'pass',evidence:'Unrequested',timecode:2}]},usage:{input_tokens:1}}
  })
  assert.deepEqual(result.analysis,{gradingVersion:2,checklist:[
    {id:1,point:'clock',required:true,status:'pass',evidence:'A clock at the opening',timecode:0},
    {id:2,point:'bell',required:false,status:'missing',evidence:'No bell',timecode:null}
  ]})
})

test('supported informational answers retain their own verdict, without evidence they are unanswered', async () => {
  const {analyzeCustom}=await import('../server/lib/customGrader.js')
  const {analysis}=await analyzeCustom({campaign:{checklist:[{id:1},{id:2}]},frames:[],transcript:{segments:[]},duration:24},
    async()=>({data:{checklist:[
      {id:1,status:'answered',evidence:'No. First appears at 10s.',timecode:10},
      {id:2,status:'answered',evidence:' ',timecode:0}]}}))
  assert.deepEqual(analysis.checklist.map(r=>r.status),['answered','unanswered'])
  assert.equal(analysis.gradingVersion,2)
})

test('same video evidence flips at the boundary only when the verbatim owner threshold changes', async () => {
  const {analyzeCustom} = await import('../server/lib/customGrader.js')
  const checklist = [{id:1,point:'Check the CTA timing',required:true}]
  const transcript = {segments:[{time:30,text:'Visit our store.'}]}
  const meta = {title:'Early CTA',description:'The CTA is at 10 seconds.'}
  const received = []
  async function gradeInput({content}) {
    const json = content.filter(b => b.type === 'text').flatMap(b => b.text.split('\n')).find(line => line.startsWith('{'))
    const input = JSON.parse(json)
    assert.equal(typeof input.ownerRequirements?.brief,'string','model input must carry the original brief')
    received.push(input.ownerRequirements.brief)
    assert.deepEqual(input.ownerRequirements.checklist,checklist)
    assert.deepEqual(input.contextOnly,meta)
    assert.deepEqual(input.videoEvidence,{duration:60,transcript:transcript.segments})
    const [,op,limit] = input.ownerRequirements.brief.match(/(strictly before|at or before) (\d+) seconds/)
    const {time,text} = input.videoEvidence.transcript[0]
    const pass = op === 'strictly before' ? time < Number(limit) : time <= Number(limit)
    return {data:{checklist:[{id:1,status:pass?'pass':'missing',evidence:text,timecode:time}]}}
  }
  const briefs = ['  CTA strictly before 30 seconds.\r\n','  CTA at or before 30 seconds.\r\n']
  const statuses = []
  for (const brief of briefs) {
    const {analysis} = await analyzeCustom({campaign:{brief,checklist},frames:[],transcript,duration:60,meta},gradeInput)
    statuses.push(analysis.checklist[0].status)
  }
  assert.deepEqual(received,briefs)
  assert.deepEqual(statuses,['missing','pass'])
})
