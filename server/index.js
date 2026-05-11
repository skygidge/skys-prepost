import express from 'express'
import cors from 'cors'
import { readdir, stat, unlink, rm, copyFile, mkdir } from 'fs/promises'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'
import { existsSync } from 'fs'
import { createHmac, timingSafeEqual } from 'crypto'
import { execFile } from 'child_process'
import { PORT, PATHS } from './config.js'
import * as config from './config.js'
import campaignsRouter from './routes/campaigns.js'
import analyzeRouter from './routes/analyze.js'
import videoRouter from './routes/video.js'
import adminRouter from './routes/admin.js'

const __dirname = dirname(fileURLToPath(import.meta.url))
const distPath = join(__dirname, '../dist')

const app = express()

// Deploy webhook — needs raw body for HMAC verification, must be before express.json()
const DEPLOY_SECRET = process.env.DEPLOY_WEBHOOK_SECRET
app.post('/api/deploy', express.raw({ type: '*/*' }), async (req, res) => {
  if (!DEPLOY_SECRET) return res.status(501).json({ error: 'Webhook not configured' })

  const sig = req.headers['x-hub-signature-256']
  if (!sig) return res.status(401).json({ error: 'Missing signature' })

  const expected = 'sha256=' + createHmac('sha256', DEPLOY_SECRET).update(req.body).digest('hex')
  try {
    if (!timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
      return res.status(401).json({ error: 'Invalid signature' })
    }
  } catch {
    return res.status(401).json({ error: 'Invalid signature' })
  }

  console.log('[deploy] Webhook received — pulling and rebuilding...')
  res.json({ ok: true, message: 'Deploy started' })

  const projectRoot = join(__dirname, '..')
  const run = (cmd, args) => new Promise((resolve, reject) => {
    execFile(cmd, args, { cwd: projectRoot, timeout: 120000 }, (err, stdout, stderr) => {
      if (err) { console.error(`[deploy] ${cmd} failed:`, stderr || err.message); return reject(err) }
      if (stdout.trim()) console.log(`[deploy] ${cmd}:`, stdout.trim())
      resolve()
    })
  })

  try {
    await run('git', ['pull', 'origin', 'main'])
    await run('npm', ['run', 'build'])
    console.log('[deploy] Build complete — restarting server...')
    setTimeout(() => process.exit(0), 500) // launchd KeepAlive restarts us
  } catch (err) {
    console.error('[deploy] Deploy failed:', err.message)
  }
})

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
      if (now - s.mtimeMs > 7 * 24 * 60 * 60 * 1000) {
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
