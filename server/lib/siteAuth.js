import {Router,urlencoded} from 'express'
import {createHmac,scrypt,timingSafeEqual} from 'node:crypto'
import {promisify} from 'node:util'
import {isIP} from 'node:net'

const derive=promisify(scrypt), COOKIE='__Host-prepost_session', AGE=7*24*60*60
const equal=(a,b)=>a.length===b.length&&timingSafeEqual(a,b)
const safeNext=value=>typeof value==='string'&&value.startsWith('/')&&!value.startsWith('//')&&!/[\\\r\n]/.test(value)?value:'/'
const escape=value=>value.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;')

function loginPage(next,error=''){
 return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Sign in — Sky's PrePost</title><style>html{color-scheme:dark;font:18px system-ui;background:#03040a;color:#f0f4ff}body{max-width:420px;margin:12vh auto;padding:24px}form{padding:28px;border:1px solid #31516b;border-radius:16px;background:#0d1020}h1{font-size:28px}label,input,button{display:block;width:100%;box-sizing:border-box}input,button{font:inherit;padding:14px;margin-top:10px;border-radius:8px;-webkit-appearance:none}input{border:1px solid #64748b;background:#080d19;color:white}button{background:#78c8ff;border:0;color:#03040a;margin-top:24px;cursor:pointer}.error{color:#ff8e8e}</style><h1>Sky's PrePost</h1><form method="post" action="/login?next=${escape(encodeURIComponent(next))}"><h2>Sign in</h2><p>Enter the shared website password.</p>${error?`<p class="error" role="alert">${error}</p>`:''}<label for="password">Password</label><input id="password" name="password" type="password" autocomplete="current-password" maxlength="256" required autofocus><button type="submit">Sign in</button></form></html>`
}

export function loginClientAddress(peer,forwarded){
 const localProxy=['127.0.0.1','::1','::ffff:127.0.0.1'].includes(peer)
 return localProxy&&isIP(forwarded||'')?forwarded:peer
}

export function siteAuth({passwordHash=process.env.SITE_PASSWORD_HASH,secret=process.env.SITE_SESSION_SECRET}={}){
 const router=Router(), failures=new Map()
 let activeHashes=0
 const parts=(passwordHash||'').split(':')
 const configured=parts.length===3&&parts[0]==='scrypt'&&/^[a-f0-9]{64}$/.test(parts[2])&&secret?.length>=32
 const sign=value=>createHmac('sha256',secret).update(passwordHash+'\0'+value).digest('hex')
 function authenticated(req){
  if(!configured)return false
  const raw=(req.headers.cookie||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(COOKIE+'='))?.slice(COOKIE.length+1)||''
  const [expires,signature,...rest]=raw.split('.')
  return !rest.length&&/^\d+$/.test(expires)&&Number(expires)>Date.now()&&/^[a-f0-9]{64}$/.test(signature||'')&&equal(Buffer.from(signature),Buffer.from(sign(expires)))
 }
 const sameOrigin=req=>!req.get('origin')||(()=>{try{return new URL(req.get('origin')).host===req.get('host')}catch{return false}})()
 router.use((req,res,next)=>{res.set('Cache-Control','private, no-store');res.set('X-Content-Type-Options','nosniff');res.set('Content-Security-Policy',"frame-ancestors 'none'; form-action 'self'; base-uri 'self'");next()})
 // Replace old offline caches so installed PWAs cannot bypass network sign-in.
 router.get('/sw.js',(_req,res)=>res.type('application/javascript').send(`self.addEventListener('install',()=>self.skipWaiting());self.addEventListener('activate',event=>event.waitUntil((async()=>{for(const key of await caches.keys())await caches.delete(key);await self.clients.claim();})()));`))
 router.get('/login',(req,res)=>{
  if(!configured)return res.status(503).send('Website sign-in is not configured. Please contact Sky.')
  if(authenticated(req))return res.redirect(safeNext(req.query.next))
  res.type('html').send(loginPage(safeNext(req.query.next)))
 })
 router.post('/login',urlencoded({extended:false,limit:'2kb'}),async(req,res,next)=>{
  if(!configured)return res.status(503).send('Website sign-in is not configured. Please contact Sky.')
  if(!sameOrigin(req))return res.sendStatus(403)
  const ip=loginClientAddress(req.socket.remoteAddress,req.get('cf-connecting-ip'))
  const now=Date.now()
  for(const [key,v]of failures)if(now-v.start>15*60*1000)failures.delete(key)
  const failed=failures.get(ip)||{start:now,count:0}
  if(failed.count>=30||(failures.size>=1000&&!failures.has(ip)))return res.status(429).set('Retry-After','900').type('html').send(loginPage('/', 'Too many attempts. Please try again in 15 minutes.'))
  // Reserve the shared counter before the first await: parallel guesses must
  // not each create an independent counter or queue unbounded scrypt work.
  failed.count++
  failures.set(ip,failed)
  if(activeHashes>=8)return res.status(429).set('Retry-After','2').type('html').send(loginPage('/', 'Sign-in is busy. Please try again shortly.'))
  activeHashes++
  try{
   const password=typeof req.body.password==='string'?req.body.password:''
   const valid=password.length>0&&password.length<=256&&equal(await derive(password,parts[1],32),Buffer.from(parts[2],'hex'))
   if(!valid)return res.status(401).type('html').send(loginPage(safeNext(req.query.next),'Incorrect password.'))
   failures.delete(ip)
   const expires=String(Date.now()+AGE*1000)
   res.cookie(COOKIE,expires+'.'+sign(expires),{httpOnly:true,secure:true,sameSite:'lax',maxAge:AGE*1000,path:'/'})
   return res.redirect(303,safeNext(req.query.next))
  }catch(error){next(error)}finally{activeHashes--}
 })
 router.post('/logout',(req,res)=>{
  if(!sameOrigin(req))return res.sendStatus(403)
  res.clearCookie(COOKIE,{httpOnly:true,secure:true,sameSite:'lax',path:'/'})
  res.redirect(303,'/login')
 })
 router.use((req,res,next)=>{
  if(!configured)return res.status(503).send('Website sign-in is not configured. Please contact Sky.')
  if(authenticated(req))return next()
  if(req.path.startsWith('/api/'))return res.status(401).json({error:'Sign in required'})
  res.redirect('/login?next='+encodeURIComponent(safeNext(req.originalUrl)))
 })
 return router
}
