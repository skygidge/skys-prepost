import test from 'node:test'
import assert from 'node:assert/strict'
const routing = await import('./routing.mjs').catch(()=>({}))
test('upload entry works when a service worker bypasses server redirect',()=>{
  assert.equal(typeof routing.isUploadEntry,'function')
  assert.equal(routing.isUploadEntry({pathname:'/upload',hash:''}),true)
  assert.equal(routing.isUploadEntry({pathname:'/upload/',hash:''}),true)
  assert.equal(routing.isUploadEntry({pathname:'/',hash:'#upload'}),true)
  assert.equal(routing.isUploadEntry({pathname:'/upload',hash:'#history'}),false)
  assert.equal(routing.isUploadEntry({pathname:'/',hash:''}),false)
})
