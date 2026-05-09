import { Router } from 'express'

const router = Router()

// POST /api/analyze
// Body: { url: string, campaignId: string }
// Stub — pipeline will be wired in Sessions 2-4
router.post('/', async (req, res) => {
  const { url, campaignId } = req.body
  if (!url || !campaignId) {
    return res.status(400).json({ error: 'url and campaignId are required' })
  }
  res.json({ status: 'stub', message: 'Pipeline not yet implemented', url, campaignId })
})

export default router
