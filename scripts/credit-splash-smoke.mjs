// Local-only browser acceptance: use the real routes and bundled UI, not a real API key.
import assert from 'node:assert/strict'
import {mkdtemp,rm,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import express from 'express'
import Anthropic from '@anthropic-ai/sdk'
import {structuredClaude} from '../server/lib/claude.js'
import {createUploadService} from '../server/lib/uploads.js'
import {createCampaignRouter} from '../server/routes/campaigns.js'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE || 'playwright')
const dir=await mkdtemp(join(tmpdir(),'credit-splash-'))
let status=400, attempts=0, browser, server
const saved={campaignName:'Saved QA report',analysis:{checklist:[]}}
const messages={400:['invalid_request_error','Credit balance is too low'],429:['rate_limit_error','Slow down'],529:['overloaded_error','Busy']}
const parse=args=>structuredClaude(args,{beta:{messages:{stream:()=>({finalMessage:async()=>{
  attempts++
  const [type,message]=messages[status]
  throw Anthropic.APIError.generate(status,{error:{type,message}},undefined,new Headers())
}})}}})
try {
  await writeFile(join(dir,'qa.json'),JSON.stringify({id:'qa',name:'QA',brief:'What is visible?',kind:'custom'}))
  const app=express().use(express.json()).use('/api/campaigns',createCampaignRouter({dir,parse}))
  const jobs=createUploadService({tmpDir:dir,detectSource:()=>'youtube',validateCampaign:async()=>true})
  app.use('/api/analyze',jobs.router)
  app.get('/api/analyze/stream',jobs.streamHandler(()=>parse({content:[],schema:{}}),
    (res,event,data)=>res.write('event: '+event+'\ndata: '+JSON.stringify(data)+'\n\n')))
  app.get('/api/history',(_req,res)=>res.json([saved]))
  app.use(express.static(resolve(process.argv[2] || 'dist')))
  server=await new Promise(ok=>{const s=app.listen(0,'127.0.0.1',()=>ok(s))})
  const base='http://127.0.0.1:'+server.address().port
  browser=await chromium.launch({executablePath:process.env.CHROME_BIN || undefined})
  const page=await browser.newPage({viewport:{width:390,height:844},serviceWorkers:'block'})
  page.setDefaultTimeout(6000)
  await page.route('**/*',r=>new URL(r.request().url()).origin===base?r.continue():r.abort())
  const btn=name=>page.getByRole('button',{name})
  for(const via of ['scan','brief']) for(status of [400,429,529]){
    await page.goto(base)
    await page.getByRole('option',{name:'QA',exact:true}).waitFor({state:'attached'})
    if(via==='brief'){
      await page.getByLabel('Requirements',{exact:true}).selectOption('__custom__')
      await page.getByLabel('Requirements and questions').fill('What happens?')
    }
    await page.getByLabel('Or paste a YouTube link').fill('https://youtu.be/abcdefghijk')
    const n=attempts
    await btn('Run Check').click()
    if(status===400){
      await page.getByRole('heading',{name:"YOU SPENT ALL OF SKY'S TOKENS"}).waitFor()
      assert.equal(await page.getByRole('button').count(),1)
      await btn('Back to History').click()
      await page.getByText(saved.campaignName,{exact:true}).click()
      await btn('New Check').waitFor()
      assert.equal(attempts,n+1)
    }else{
      const retry=btn(via==='scan'?'RETRY ANALYSIS':'Run Check')
      await page.getByText(via==='scan'?'ANALYSIS FAILED':'Failed to create campaign',{exact:true}).waitFor()
      assert.equal(await page.getByRole('heading',{name:/SKY'S TOKENS/}).count(),0)
      await retry.click()
      await page.getByText(via==='scan'?'ANALYSIS FAILED':'Failed to create campaign',{exact:true}).waitFor()
      assert.equal(attempts,n+2)
    }
    console.log('PASS:',via,status,status===400?'splash → saved report; no retry':'normal retry')
  }
} finally {
  await browser?.close()
  if(server){server.closeAllConnections();await new Promise(ok=>server.close(ok))}
  await rm(dir,{recursive:true,force:true})
}
