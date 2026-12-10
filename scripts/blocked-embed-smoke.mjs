import http from 'node:http'
import {readFile} from 'node:fs/promises'
import {resolve,extname,sep} from 'node:path'
import assert from 'node:assert/strict'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE || 'playwright')
const root=resolve(process.argv[2] || 'dist')
const server=http.createServer(async(req,res)=>{
  try{
    const path=resolve(root,'.'+new URL(req.url,'http://localhost').pathname.replace(/^\/$/,'/index.html'))
    if(!path.startsWith(root+sep)){res.writeHead(404).end();return}
    const body=await readFile(path);res.writeHead(200,{'content-type':({'.html':'text/html','.js':'application/javascript','.css':'text/css'})[extname(path)]||'application/octet-stream'}).end(body)
  }catch{res.writeHead(404).end()}
})
await new Promise(r=>server.listen(0,'127.0.0.1',r))
const origin='http://127.0.0.1:'+server.address().port
let browser
try{
  browser=await chromium.launch({executablePath:process.env.CHROME_BIN})
  const ctx=await browser.newContext({serviceWorkers:'block'})
  const page=await ctx.newPage()
  const id='abcdefghijk',url='https://www.youtube.com/watch?v='+id
  let blocks=0,externalClicks=[]
  await ctx.route('**/*',async route=>{
    const u=new URL(route.request().url())
    if(u.origin===origin){
      if(u.pathname==='/api/history')return route.fulfill({json:[{id:'qa',kind:'custom',campaignName:'Fallback QA',source:'youtube',url,analysis:{gradingVersion:2,checklist:[2,12].map(t=>({id:t,status:'answered',point:'Moment '+t,evidence:'Evidence '+t,timecode:t}))}}]})
      if(u.pathname.startsWith('/api/'))return route.fulfill({json:[]})
      return route.continue()
    }
    if(u.pathname==='/iframe_api')blocks++
    if(u.origin==='https://www.youtube.com' && u.pathname==='/watch'){
      externalClicks.push(u.href);return route.fulfill({contentType:'text/html',body:'Fixture destination'})
    }
    return route.abort()
  })
  await page.goto(origin+'/#history')
  await page.getByText('Fallback QA',{exact:true}).click()
  const retry=page.getByRole('button',{name:/Retry player/i})
  await retry.waitFor()
  for(const t of [2,12]){
    const clock='0:'+String(t).padStart(2,'0')
    await page.getByRole('button',{name:'▶ '+clock}).click()
    const a=page.getByRole('link',{name:'Open on YouTube at '+clock})
    const expected=url+'&t='+t+'s'
    assert.equal(await a.getAttribute('href'),expected)
    const [dest]=await Promise.all([ctx.waitForEvent('page'),a.click()])
    await dest.waitForLoadState();assert.equal(dest.url(),expected);await dest.close()
  }
  await retry.click();await retry.waitFor()
  assert.ok(blocks>=2); assert.deepEqual(externalClicks,[url+'&t=2s',url+'&t=12s'])
  console.log('PASS: after History restore, blocked iframe API exposes Retry; actual clicks open both correct timestamped destinations; retry re-attempts load and preserves fallback. Offline fixture, desktop Chromium.')
}finally{await browser?.close();server.closeAllConnections();await new Promise(r=>server.close(r))}
