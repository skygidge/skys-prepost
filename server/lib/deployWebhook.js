import { createHmac, timingSafeEqual } from 'node:crypto'

// One handler instance per server process. Remember at most one newer push:
// pulling main on the next pass includes the tip, not just that delivery's SHA.
export function createDeployHandler({ secret, deploy, restart, onFailure = () => console.error('[deploy] Deploy failed') }) {
  let running = false, queued = false
  return async (req, res) => {
    if (!secret) return res.status(501).json({error:'Webhook not configured'})
    const sig = req.headers['x-hub-signature-256']
    if (!sig) return res.status(401).json({error:'Missing signature'})
    if (typeof sig !== 'string' || !Buffer.isBuffer(req.body)) return res.status(401).json({error:'Invalid signature'})
    const expected = Buffer.from('sha256=' + createHmac('sha256', secret).update(req.body).digest('hex'))
    const actual = Buffer.from(sig)
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return res.status(401).json({error:'Invalid signature'})
    let payload
    try { payload = JSON.parse(req.body.toString('utf8')) }
    catch { return res.status(400).json({error:'Invalid JSON'}) }
    if (payload?.ref !== 'refs/heads/main') return res.json({ok:true, message:'Ignored: not main'})
    if (running) {
      queued = true
      return res.status(202).json({ok:true, message:'Deploy queued'})
    }
    running = true
    try {
      res.json({ok:true, message:'Deploy started'})
      let built
      do {
        queued = false
        try { await deploy(); built = true }
        catch (error) { built = false; onFailure(error) }
      } while (queued)
      if (built) restart()
    } finally { running = false }
  }
}
