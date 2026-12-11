import test from 'node:test'
import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import { createDeployHandler } from '../server/lib/deployWebhook.js'

const secret = 'fixture-only'
const main = '{"ref":"refs/heads/main"}'
function send(handler, raw, signedBody = raw) {
  const sig = 'sha256=' + createHmac('sha256', secret).update(signedBody).digest('hex')
  const res = { code: 200, status(n) { this.code = n; return this }, json(body) { this.body = body } }
  const done = handler({body: Buffer.from(raw), headers: {'x-hub-signature-256': sig}}, res)
  return {res, done}
}

test('authenticate raw bytes before parsing or ignoring a ref', async () => {
  let builds = 0
  const handler = createDeployHandler({ secret, deploy() { builds++ }, restart: assert.fail })
  for (const raw of ['{', '{"ref":"refs/heads/topic"}']) {
    assert.equal(send(handler, raw, main).res.code, 401)
  }
  assert.equal(send(handler, '{').res.code, 400)
  for (const raw of ['{}','null','{"ref":"refs/tags/main"}','{"ref":"refs/heads/topic"}']) {
    const {res, done} = send(handler, raw)
    await done
    assert.ok([200,202].includes(res.code))
    assert.match(res.body.message, /ignored/i)
  }
  assert.equal(builds, 0)
})

test('a burst on main coalesces into one follow-up, without overlapping builds or an early restart', async () => {
  const events = []
  let release
  const handler = createDeployHandler({ secret, async deploy() {
    events.push('start')
    if (events.length === 1) await new Promise(resolve => { release = resolve })
    events.push('end')
  }, restart() { events.push('restart') } })
  const first = send(handler, main)
  assert.equal(first.res.code, 200)
  for (let i=0; i<3; i++) assert.match(send(handler, main).res.body.message, /queued/i)
  assert.deepEqual(events,['start'])
  release()
  await first.done
  assert.deepEqual(events,['start','end','start','end','restart'])
})

test('a failed build does not restart or lock out the next push', async () => {
  let runs = 0, restarts = 0
  const handler = createDeployHandler({ secret, async deploy() {
    if (++runs === 1) throw new Error('fixture build failure')
  }, restart() { restarts++ }, onFailure() {} })
  await send(handler, main).done
  assert.equal(restarts, 0)
  await send(handler, main).done
  assert.equal(runs, 2)
  assert.equal(restarts, 1)
})
