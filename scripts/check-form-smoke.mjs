// Offline browser regression: serve the supplied compiled bundle, answer only with fixtures.
// PLAYWRIGHT_MODULE and CHROME_BIN select already-installed tooling; this never installs it.
import express from 'express'
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE || 'playwright')
const app=express(), root=resolve(process.argv[2] || 'dist')
app.use(express.static(root))
app.get('*',(_req,res)=>res.sendFile(resolve(root,'index.html')))
const server=await new Promise(ok=>{const s=app.listen(0,'127.0.0.1',()=>ok(s))})
const base='http://127.0.0.1:'+server.address().port
let browser
try {
  browser=await chromium.launch({executablePath:process.env.CHROME_BIN || undefined})
  const page=await browser.newPage({serviceWorkers:'block'})
  page.setDefaultTimeout(5000)
  const presets=[{id:'original',name:'Published preset',kind:'deep-integration',brief:'Before 0:15?'}]
  let saves=0, attempts=[], failJob=true, finishChunk
  const pendingChunk=new Promise(ok=>{finishChunk=ok})
  await page.route('**/*',async route=>{
    const r=route.request(),u=new URL(r.url())
    if(u.origin!==base) return route.abort()
    if(u.pathname==='/api/campaigns'){
      if(r.method()==='GET') return route.fulfill({json:presets})
      const fields=r.headers()['content-type'].includes('application/json') ? r.postDataJSON()
        : Object.fromEntries(await new Response(r.postDataBuffer(),{headers:{'Content-Type':r.headers()['content-type']}}).formData())
      const item={id:'copy-'+(++saves),name:fields.name || 'Generated title',brief:fields.brief,kind:'custom'}
      presets.push(item);return route.fulfill({json:item})
    }
    if(u.pathname==='/api/analyze/jobs'){
      attempts.push(r.postDataJSON())
      return route.fulfill(failJob?{status:503,json:{error:'Test retry'}}:{json:{jobId:'demo'}})
    }
    if(u.pathname.endsWith('/stream')) return route.fulfill({contentType:'text/event-stream',body:'event: result\ndata: '+JSON.stringify({id:'demo',analysis:{checklist:[]},campaignName:'Test report'})+'\n\n'})
    if(u.pathname.endsWith('/upload-chunk')) {await pendingChunk;return route.fulfill({json:{ok:true}})}
    if(u.pathname.endsWith('/upload-complete')) return route.fulfill({json:{uploadId:r.postDataJSON().uploadId}})
    if(u.pathname==='/api/history') return route.fulfill({json:[]})
    if(u.pathname.startsWith('/api/')) return route.fulfill({status:404,body:''})
    await route.continue()
  })
  await page.goto(base+'/upload')
  const text=page.locator('#requirements-text'), menu=page.locator('#requirements'), title=page.locator('#preset-title'), run=page.getByRole('button',{name:'Run Check'})
  await page.getByRole('heading',{name:'Check a Video'}).waitFor()
  await page.waitForFunction(()=>document.querySelector('#requirements-text')?.value==='Before 0:15?')
  const heightRatio=await text.evaluate(el=>{
    const original=el.cloneNode(false)
    original.removeAttribute('id'); original.rows=7
    el.after(original)
    const ratio=el.offsetHeight/original.offsetHeight
    original.remove()
    return ratio
  })
  assert.ok(Math.abs(heightRatio-3)<0.05,'Requirements editor height ratio: '+heightRatio)
  await menu.selectOption('__custom__')
  assert.equal(await text.inputValue(),'');assert.equal(await title.inputValue(),'')
  await title.fill('  Custom test  ')
  await page.locator('#upload-youtube-url').fill('https://youtu.be/abcdefghijk')
  assert.equal(await run.isDisabled(),true)
  const multiline='Does the card appear before 0:05?\nPlease cite the first frame.'
  await text.fill(multiline)
  await run.click()
  await page.getByRole('alert').filter({hasText:'Test retry'}).waitFor()
  assert.equal(await menu.inputValue(),'copy-1')
  assert.equal(presets[1].name,'Custom test')
  assert.equal(presets[1].brief,multiline)
  await run.click();await page.waitForFunction(()=>!document.querySelector('fieldset').disabled)
  assert.equal(saves,1);assert.equal(attempts.length,2)
  assert.deepEqual(attempts[0],attempts[1])
  await menu.selectOption('original')
  await text.fill('Before 0:25?')
  await title.waitFor()
  await run.click();await page.waitForFunction(()=>document.querySelector('#requirements')?.value==='copy-2')
  assert.equal(presets[2].name,'Generated title');assert.equal(presets[0].brief,'Before 0:15?')
  await menu.selectOption('original');await text.fill('Before 0:25?');await text.fill('Before 0:15?')
  assert.equal(await title.count(),0)
  failJob=false;await run.click()
  await page.getByText('Test report',{exact:true}).first().waitFor()
  assert.equal(saves,2);assert.equal(attempts.at(-1).campaignId,'original')
  await page.goto(base);await page.getByRole('link',{name:'History',exact:true}).click()
  assert.equal(new URL(page.url()).hash,'#history')
  await page.getByRole('button',{name:'CHECK',exact:true}).click()
  await page.getByRole('heading',{name:'Check a Video'}).waitFor()
  await page.getByRole('link',{name:'History',exact:true}).click()
  await page.goBack();await page.getByRole('heading',{name:'Check a Video'}).waitFor()
  await page.setViewportSize({width:390,height:844})
  await page.locator('input[type=file]').setInputFiles({name:'sample.mp4',mimeType:'video/mp4',buffer:Buffer.from('synthetic upload')})
  assert.equal(await page.locator('#video-title,#video-description').count(),0)
  await text.fill('Changed during upload?')
  await menu.selectOption('__custom__')
  assert.equal(await title.count(),1)
  assert.equal(await page.locator('.drop-main').textContent(),'sample.mp4')
  await text.fill('Is the clock visible?')
  assert.equal(await run.isDisabled(),true)
  finishChunk()
  await page.getByText(/UPLOAD COMPLETE/).first().waitFor()
  await run.click();await page.getByText('Test report',{exact:true}).first().waitFor()
  assert.ok(attempts.at(-1).uploadId);assert.equal(attempts.at(-1).url,undefined)
  console.log('PASS: entry, validation, typed/AI titles, copy and reuse, retry, result, History/Back, editing during upload in a phone-sized viewport.')
}finally{await browser?.close();server.closeAllConnections();await new Promise(ok=>server.close(ok))}
