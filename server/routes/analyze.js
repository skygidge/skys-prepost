import { Router } from 'express'
import { resolve } from 'path'
import { readFile } from 'fs/promises'
import { PATHS } from '../config.js'
import { downloadVideo, detectSource } from '../lib/download.js'

const router = Router()

router.post('/', async (req, res) => {
  const { url, campaignId } = req.body
  if (!url || !campaignId) {
    return res.status(400).json({ error: 'url and campaignId are required' })
  }

  if (!detectSource(url)) {
    return res.status(400).json({ error: 'Invalid or unsupported URL' })
  }

  const campaignPath = resolve(PATHS.campaigns, `${campaignId}.json`)
  if (!campaignPath.startsWith(resolve(PATHS.campaigns))) {
    return res.status(400).json({ error: 'Invalid campaign ID' })
  }

  try {
    await readFile(campaignPath, 'utf8')
  } catch {
    return res.status(404).json({ error: 'Campaign not found' })
  }

  try {
    const result = await downloadVideo(url, PATHS.tmp)
    res.json({
      status: 'downloaded',
      id: result.id,
      source: result.source,
    })
  } catch (err) {
    console.error('Download failed:', err)
    res.status(500).json({ error: `Download failed: ${err.message}` })
  }
})

export default router
