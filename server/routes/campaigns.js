import { Router } from 'express'
import { readdir, readFile } from 'fs/promises'
import { join, resolve } from 'path'
import { PATHS } from '../config.js'

const router = Router()

function safeCampaignPath(id) {
  const resolved = resolve(PATHS.campaigns, `${id}.json`)
  if (!resolved.startsWith(resolve(PATHS.campaigns))) return null
  return resolved
}

router.get('/', async (req, res) => {
  try {
    const files = await readdir(PATHS.campaigns)
    const campaigns = []
    for (const f of files) {
      if (!f.endsWith('.json')) continue
      try {
        const raw = await readFile(join(PATHS.campaigns, f), 'utf8')
        campaigns.push(JSON.parse(raw))
      } catch (err) {
        console.warn(`Skipping malformed campaign file: ${f}`, err.message)
      }
    }
    res.json(campaigns)
  } catch (err) {
    console.error('campaigns error:', err)
    res.status(500).json({ error: 'Failed to load campaigns' })
  }
})

router.get('/:id', async (req, res) => {
  const filePath = safeCampaignPath(req.params.id)
  if (!filePath) return res.status(400).json({ error: 'Invalid campaign ID' })
  try {
    const raw = await readFile(filePath, 'utf8')
    res.json(JSON.parse(raw))
  } catch {
    res.status(404).json({ error: 'Campaign not found' })
  }
})

export default router
