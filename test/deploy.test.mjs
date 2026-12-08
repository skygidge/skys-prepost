import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, cp, symlink, mkdir, writeFile, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { spawn } from 'node:child_process'
import { createHmac } from 'node:crypto'
import net from 'node:net'

test('production webhook explicitly installs build tools before building and exits for launchd', async () => {
  const root=await mkdtemp(join(tmpdir(),'prepost-deploy-'))
  let child
  try {
    await cp(resolve('server'),join(root,'server'),{recursive:true,filter:p=>!p.includes('/server/tmp')})
    await writeFile(join(root,'package.json'),'{"type":"module"}')
    await symlink(resolve('node_modules'),join(root,'node_modules'))
    const bin=join(root,'bin'),log=join(root,'commands.log')
    await mkdir(bin)
    await writeFile(join(bin,'git'),'#!/bin/sh\nexit 0\n',{mode:0o755})
    await writeFile(join(bin,'npm'),'#!/bin/sh\nprintf "%s\\n" "$*" >> "$DEPLOY_TEST_LOG"\nexit 0\n',{mode:0o755})
    const reserve=net.createServer()
    await new Promise(r=>reserve.listen(0,'127.0.0.1',r))
    const port=reserve.address().port
    await new Promise(r=>reserve.close(r))
    child=spawn(process.execPath,[join(root,'server/index.js')],{cwd:root,env:{...process.env,NODE_ENV:'production',PORT:String(port),DEPLOY_WEBHOOK_SECRET:'local-regression-only',PATH:bin+':'+process.env.PATH,DEPLOY_TEST_LOG:log},stdio:['ignore','pipe','pipe']})
    let output=''
    child.stdout.on('data',b=>output+=b)
    child.stderr.on('data',b=>output+=b)
    const exit=new Promise(r=>child.once('exit',(code,signal)=>r({code,signal})))
    const origin=`http://127.0.0.1:${port}`
    let ready=false
    for(let i=0;i<100;i++) {
      if(child.exitCode!==null)break
      try {const r=await fetch(origin+'/login');if(r.ok||r.status===503){ready=true;break}}catch{}
      await new Promise(r=>setTimeout(r,25))
    }
    assert.ok(ready,output)
    const body=JSON.stringify({ref:'refs/heads/main'})
    const signature='sha256='+createHmac('sha256','local-regression-only').update(body).digest('hex')
    const r=await fetch(origin+'/api/deploy',{method:'POST',headers:{'Content-Type':'application/json','x-hub-signature-256':signature},body})
    assert.equal(r.status,200)
    const ended=await Promise.race([exit,new Promise((_,reject)=>{const timer=setTimeout(()=>reject(new Error('deploy did not exit')),5000);timer.unref()})])
    assert.equal(ended.code,0,output)
    const commands=(await readFile(log,'utf8')).trim().split('\n')
    assert.deepEqual(commands,['install --include=dev --no-audit --no-fund','run build'])
  } finally {
    if(child&&child.exitCode===null)child.kill()
    await rm(root,{recursive:true,force:true})
  }
})
