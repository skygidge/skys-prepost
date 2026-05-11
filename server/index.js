import express from 'express'
import cors from 'cors'
import { readdir, stat, unlink, rm, copyFile, mkdir } from 'fs/promises'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'
import { existsSync } from 'fs'
import { PORT, PATHS } from './config.js'
import * as config from './config.js'
import campaignsRouter from './routes/campaigns.js'
import analyzeRouter from './routes/analyze.js'
import videoRouter from './routes/video.js'
import adminRouter from './routes/admin.js'

const __dirname = dirname(fileURLToPath(import.meta.url))
const distPath = join(__dirname, '../dist')

const app = express()

app.use(cors())
app.use(express.json())

app.use('/api/admin', adminRouter)

app.use((req, res, next) => {
  if (!config.ENABLED) return res.status(503).json({ error: 'Maintenance mode' })
  next()
})

app.use('/api/campaigns', campaignsRouter)
app.use('/api/analyze', analyzeRouter)
app.use('/api/video', videoRouter)

app.get('/api/history', async (req, res) => {
  try {
    const { readFile } = await import('fs/promises')
    const raw = await readFile(PATHS.history, 'utf8')
    res.json(JSON.parse(raw))
  } catch {
    res.json([])
  }
})

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Not found' })
})

if (existsSync(distPath)) {
  app.use(express.static(distPath, { dotfiles: 'deny' }))
  app.get('*', (req, res) => {
    res.sendFile(join(distPath, 'index.html'))
  })
}

async function cleanupTmp() {
  try {
    const files = await readdir(PATHS.tmp)
    const now = Date.now()
    for (const f of files) {
      const filePath = join(PATHS.tmp, f)
      const s = await stat(filePath)
      if (now - s.mtimeMs > 24 * 60 * 60 * 1000) {
        if (s.isDirectory()) {
          await rm(filePath, { recursive: true, force: true })
        } else {
          await unlink(filePath)
        }
        console.log(`Cleaned up: ${f}`)
      }
    }
  } catch (err) {
    console.error('tmp cleanup error:', err.message)
  }
}

async function seedCampaigns() {
  const seedDir = join(__dirname, '../seed/campaigns')
  if (!existsSync(seedDir)) return
  try {
    await mkdir(PATHS.campaigns, { recursive: true })
    const existing = await readdir(PATHS.campaigns).catch(() => [])
    const hasJson = existing.some(f => f.endsWith('.json'))
    if (hasJson) return // campaigns already exist, skip seeding

    const seeds = await readdir(seedDir)
    let count = 0
    for (const f of seeds) {
      if (!f.endsWith('.json')) continue
      await copyFile(join(seedDir, f), join(PATHS.campaigns, f))
      count++
    }
    if (count > 0) console.log(`Seeded ${count} campaign(s) from seed/campaigns/`)
  } catch (err) {
    console.warn('Campaign seeding skipped:', err.message)
  }
}

app.listen(PORT, () => {
  console.log(`PrePost server running on http://localhost:${PORT}`)
  seedCampaigns()
  cleanupTmp()
  setInterval(cleanupTmp, 60 * 60 * 1000)
})
