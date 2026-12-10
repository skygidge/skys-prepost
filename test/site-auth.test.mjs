import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,cp,symlink,mkdir,writeFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {spawn} from 'node:child_process'
import {scryptSync} from 'node:crypto'
import net from 'node:net'

test('site requires sign-in for pages, admin, history, upload and videos; signed session works',async()=>{
 const root=await mkdtemp(join(tmpdir(),'prepost-auth-'));let child
 try{
  await cp(resolve('server'),join(root,'server'),{recursive:true,filter:p=>!p.includes('/server/tmp')})
  await writeFile(join(root,'package.json'),'{"type":"module"}')
  await symlink(resolve('node_modules'),join(root,'node_modules'))
  await mkdir(join(root,'dist'));await writeFile(join(root,'dist/index.html'),'PRIVATE FRONTEND')
  const listener=net.createServer();await new Promise(r=>listener.listen(0,'127.0.0.1',r));const port=listener.address().port;await new Promise(r=>listener.close(r))
  const hash='scrypt:regression-salt:'+scryptSync('local-test-only','regression-salt',32).toString('hex')
  child=spawn(process.execPath,[join(root,'server/index.js')],{cwd:root,env:{...process.env,PORT:String(port),DEPLOY_WEBHOOK_SECRET:'local-regression-only',SITE_PASSWORD_HASH:hash,SITE_SESSION_SECRET:'regression-secret-not-a-real-secret-123456789'},stdio:'ignore'})
  const b=`http://127.0.0.1:${port}`
  for(let i=0;i<100;i++){try{await fetch(b+'/login');break}catch{await new Promise(r=>setTimeout(r,25))}}
  for(const path of ['/api/history','/api/admin/status','/api/video/example'])assert.equal((await fetch(b+path)).status,401,path)
  assert.equal((await fetch(b+'/api/analyze/upload-chunk',{method:'POST',body:'test'})).status,401)
  const page=await fetch(b+'/upload',{redirect:'manual'});assert.equal(page.status,302);assert.match(page.headers.get('location'),/^\/login/)
  assert.equal((await fetch(b+'/api/deploy',{method:'POST'})).status,401)
  const login=async(password,origin)=>fetch(b+'/login',{method:'POST',redirect:'manual',headers:{'Content-Type':'application/x-www-form-urlencoded',...(origin?{Origin:origin}:{})},body:new URLSearchParams({password})})
  const bad=await login('wrong');assert.equal(bad.status,401);assert.equal(bad.headers.get('set-cookie'),null)
  assert.equal((await login('local-test-only','https://evil.example')).status,403)
  const good=await login('local-test-only');assert.equal(good.status,303)
  const cookie=good.headers.get('set-cookie');assert.match(cookie,/HttpOnly/);assert.match(cookie,/Secure/);assert.match(cookie,/SameSite=Lax/)
  const session=cookie.split(';')[0]
  const mediaDir=join(root,'server','tmp','example')
  await mkdir(mediaDir,{recursive:true})
  await writeFile(join(mediaDir,'video.mp4'),Buffer.from([0,1,2,3]))
  for(const [range,status,bytes] of [[null,200,[0,1,2,3]],['bytes=1-2',206,[1,2]]]){
    const video=await fetch(b+'/api/video/example',{headers:{Cookie:session,...(range?{Range:range}:{})}})
    assert.equal(video.status,status)
    assert.equal(video.headers.get('content-disposition'),'inline; filename="example.mp4"')
    assert.equal(video.headers.get('content-type'),'video/mp4')
    if(range)assert.equal(video.headers.get('content-range'),'bytes 1-2/4')
    assert.deepEqual([...new Uint8Array(await video.arrayBuffer())],bytes)
  }
  assert.equal((await fetch(b+'/api/history',{headers:{Cookie:session}})).status,200)
  const front=await fetch(b+'/',{headers:{Cookie:session}});assert.equal(await front.text(),'PRIVATE FRONTEND');assert.match(front.headers.get('cache-control'),/no-store/)
  assert.equal((await fetch(b+'/api/history',{headers:{Cookie:session+'tamper'}})).status,401)
  const worker=await fetch(b+'/sw.js');assert.equal(worker.status,200);assert.match(await worker.text(),/caches.delete/)
  const out=await fetch(b+'/logout',{method:'POST',headers:{Cookie:session},redirect:'manual'});assert.match(out.headers.get('set-cookie'),/Max-Age=0|Expires=Thu, 01 Jan 1970/)
  const burst=await Promise.all(Array.from({length:40},()=>login('wrong')))
  assert.ok(burst.filter(r=>r.status===429).length>=10,'concurrent attempts must be limited before password hashing finishes')
  assert.equal((await login('wrong')).status,429)
 }finally{child?.kill();await rm(root,{recursive:true,force:true})}
})

test('direct connections cannot spoof their rate-limit address with proxy headers',async()=>{
 const auth=await import('../server/lib/siteAuth.js')
 assert.equal(typeof auth.loginClientAddress,'function')
 assert.equal(auth.loginClientAddress('192.0.2.20','198.51.100.30'),'192.0.2.20')
 assert.equal(auth.loginClientAddress('192.0.2.20','198.51.100.31'),'192.0.2.20')
 assert.equal(auth.loginClientAddress('127.0.0.1','198.51.100.30'),'198.51.100.30')
 assert.equal(auth.loginClientAddress('::ffff:127.0.0.1','not-an-IP'),'::ffff:127.0.0.1')
})

test('missing password configuration fails closed instead of exposing the site',async()=>{
 const {default:express}=await import('express')
 const {siteAuth}=await import('../server/lib/siteAuth.js')
 const app=express();app.use(siteAuth({passwordHash:'',secret:''}));app.get('/api/history',(_q,r)=>r.json(['private']))
 const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r))
 try{const b=`http://127.0.0.1:${server.address().port}`;assert.equal((await fetch(b+'/api/history')).status,503);assert.equal((await fetch(b+'/login')).status,503)}finally{server.closeAllConnections();await new Promise(r=>server.close(r))}
})
