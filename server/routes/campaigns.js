import { Router } from 'express'
import { readdir, readFile } from 'fs/promises'
import { join } from 'path'
import { PATHS } from '../config.js'

const router = Router()

router.get('/', async (req, res) => {
  try {
    const files = await readdir(PATHS.campaigns)
    const campaigns = await Promise.all(
      files
        .filter(f => f.endsWith('.json'))
        .map(async f => {
          const raw = await readFile(join(PATHS.campaigns, f), 'utf8')
          return JSON.parse(raw)
        })
    )
    res.json(campaigns)
  } catch (err) {
    console.error('campaigns error:', err)
    res.status(500).json({ error: 'Failed to load campaigns' })
  }
})

router.get('/:id', async (req, res) => {
  try {
    const raw = await readFile(join(PATHS.campaigns, `${req.params.id}.json`), 'utf8')
    res.json(JSON.parse(raw))
  } catch {
    res.status(404).json({ error: 'Campaign not found' })
  }
})

export default router
