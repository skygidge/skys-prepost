import express from 'express'
import cors from 'cors'
import { readdir, copyFile, mkdir } from 'fs/promises'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'
import { existsSync } from 'fs'
import { createDeployHandler } from './lib/deployWebhook.js'
import { execFile } from 'child_process'
import { PORT, PATHS } from './config.js'
import * as config from './config.js'
import campaignsRouter from './routes/campaigns.js'
import analyzeRouter from './routes/analyze.js'
import videoRouter from './routes/video.js'
import adminRouter from './routes/admin.js'
import {siteAuth} from './lib/siteAuth.js'

const __dirname = dirname(fileURLToPath(import.meta.url))
const distPath = join(__dirname, '../dist')

const app = express()

// Deploy webhook — needs raw body for HMAC verification, must be before express.json()
async function deploy() {
  console.log('[deploy] Pulling and rebuilding...')
  const projectRoot = join(__dirname, '..')
  const run = (cmd, args) => new Promise((resolve, reject) => {
    execFile(cmd, args, { cwd: projectRoot, timeout: 120000 }, (err, stdout, stderr) => {
      if (err) { console.error(`[deploy] ${cmd} failed:`, stderr || err.message); return reject(err) }
      if (stdout.trim()) console.log(`[deploy] ${cmd}:`, stdout.trim())
      resolve()
    })
  })

  await run('git', ['pull', 'origin', 'main'])
  await run('npm', ['install', '--include=dev', '--no-audit', '--no-fund'])
  await run('npm', ['run', 'build'])
  // Keep the lock through the response grace period, including late deliveries.
  await new Promise(resolve => setTimeout(resolve, 500))
}
app.post('/api/deploy', express.raw({ type: '*/*' }), createDeployHandler({
  secret: process.env.DEPLOY_WEBHOOK_SECRET, deploy,
  restart() {
    console.log('[deploy] Build complete — restarting server...')
    process.exit(0) // launchd KeepAlive restarts us
  }
}))

app.use(cors())
app.use(siteAuth())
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

app.get('/upload', (_req, res) => res.redirect('/#upload'))

if (existsSync(distPath)) {
  app.use(express.static(distPath, { dotfiles: 'deny' }))
  app.get('*', (req, res) => {
    res.sendFile(join(distPath, 'index.html'))
  })
}

async function seedCampaigns() {
  const seedDir = join(__dirname, '../seed/campaigns')
  if (!existsSync(seedDir)) return
  try {
    await mkdir(PATHS.campaigns, { recursive: true })
    const existing = new Set((await readdir(PATHS.campaigns).catch(() => [])))
    const seeds = await readdir(seedDir)
    let count = 0
    for (const f of seeds) {
      if (!f.endsWith('.json')) continue
      if (existing.has(f)) continue // don't overwrite existing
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
})
