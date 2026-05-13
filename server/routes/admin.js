import { Router } from 'express'
import { readdir, stat, readFile, writeFile, mkdir } from 'fs/promises'
import { join, resolve } from 'path'
import { execFile } from 'child_process'
import multer from 'multer'
import { PATHS, ENABLED, setEnabled } from '../config.js'
import { getPipelineStats } from './analyze.js'
import { getUsageStats } from '../lib/usage.js'

const router = Router()

function getVersion(cmd, args) {
  return new Promise((resolve) => {
    execFile(cmd, args, { timeout: 5000 }, (err, stdout, stderr) => {
      if (err) return resolve(null)
      const out = (stdout || stderr || '').trim().split('\n')[0]
      resolve(out || null)
    })
  })
}

function commandExists(cmd) {
  return new Promise((resolve) => {
    execFile('which', [cmd], { timeout: 3000 }, (err, stdout) => {
      resolve(err ? null : stdout.trim())
    })
  })
}

async function getDiskUsage(dir) {
  let totalBytes = 0
  let fileCount = 0
  try {
    const entries = await readdir(dir)
    for (const entry of entries) {
      try {
        const p = join(dir, entry)
        const s = await stat(p)
        if (s.isDirectory()) {
          const sub = await getDiskUsage(p)
          totalBytes += sub.bytes
          fileCount += sub.files
        } else {
          totalBytes += s.size
          fileCount++
        }
      } catch { /* skip */ }
    }
  } catch { /* empty */ }
  return { bytes: totalBytes, files: fileCount }
}

const bugsPath = join(PATHS.data, 'bugs.json')

router.get('/status', async (_req, res) => {
  const [pipeline, disk, historyCount, bugCount, ytdlp, ffmpeg, whisper, apiUsage] = await Promise.all([
    Promise.resolve(getPipelineStats()),
    getDiskUsage(PATHS.tmp),
    readFile(PATHS.history, 'utf8').then(r => JSON.parse(r).length).catch(() => 0),
    readFile(bugsPath, 'utf8').then(r => JSON.parse(r).length).catch(() => 0),
    getVersion('yt-dlp', ['--version']),
    getVersion('ffmpeg', ['-version']),
    commandExists('whisper-cli').then(v => v || commandExists('whisper-cpp')),
    getUsageStats(),
  ])

  res.json({
    enabled: ENABLED,
    pipeline,
    disk: {
      bytes: disk.bytes,
      mb: Math.round(disk.bytes / 1024 / 1024),
      files: disk.files,
    },
    historyCount,
    bugCount,
    apiUsage,
    deps: {
      'yt-dlp': ytdlp || 'not found',
      ffmpeg: ffmpeg ? ffmpeg.match(/version\s+(\S+)/)?.[1] || ffmpeg : 'not found',
      'whisper-cpp': whisper ? 'installed' : 'not found',
    },
  })
})

router.post('/toggle', (req, res) => {
  const { enabled } = req.body
  if (typeof enabled !== 'boolean') {
    return res.status(400).json({ error: 'enabled must be a boolean' })
  }
  setEnabled(enabled)
  res.json({ enabled: ENABLED })
})

// ── Media browser ──

router.get('/media', async (_req, res) => {
  try {
    const entries = await readdir(PATHS.tmp)
    const media = []
    const now = Date.now()
    const RETENTION_MS = 7 * 24 * 60 * 60 * 1000

    for (const entry of entries) {
      const dirPath = join(PATHS.tmp, entry)
      try {
        const s = await stat(dirPath)
        if (!s.isDirectory()) continue

        const videoPath = join(dirPath, 'video.mp4')
        let videoSize = 0
        let created = s.birthtimeMs || s.mtimeMs
        try {
          const vs = await stat(videoPath)
          videoSize = vs.size
          created = vs.birthtimeMs || vs.mtimeMs
        } catch { /* no video file */ }

        // Count frames
        let frameCount = 0
        let firstFrame = null
        const framesDir = join(dirPath, 'frames')
        try {
          const frames = await readdir(framesDir)
          const jpgs = frames.filter(f => f.endsWith('.jpg') || f.endsWith('.jpeg') || f.endsWith('.png')).sort()
          frameCount = jpgs.length
          if (jpgs.length > 0) firstFrame = jpgs[0]
        } catch { /* no frames dir */ }

        if (videoSize === 0 && frameCount === 0) continue

        const expiresMs = (created + RETENTION_MS) - now
        const expiresD = Math.floor(expiresMs / (24 * 60 * 60 * 1000))
        const expiresH = Math.floor((expiresMs % (24 * 60 * 60 * 1000)) / (60 * 60 * 1000))

        media.push({
          id: entry,
          created: new Date(created).toISOString(),
          videoSize,
          frameCount,
          firstFrame: firstFrame ? `/api/admin/media/${entry}/frames/${firstFrame}` : null,
          expiresIn: expiresMs > 0 ? `${expiresD}d ${expiresH}h` : 'expired',
        })
      } catch { /* skip */ }
    }

    media.sort((a, b) => new Date(b.created) - new Date(a.created))
    res.json(media)
  } catch (err) {
    res.status(500).json({ error: 'Failed to list media' })
  }
})

router.get('/media/:id/:subdir/:file', (req, res) => {
  const { id, subdir, file } = req.params
  // Path traversal protection
  if (id.includes('..') || subdir.includes('..') || file.includes('..')) {
    return res.status(400).json({ error: 'Invalid path' })
  }
  const filePath = resolve(PATHS.tmp, id, subdir, file)
  if (!filePath.startsWith(resolve(PATHS.tmp))) {
    return res.status(400).json({ error: 'Invalid path' })
  }
  res.sendFile(filePath, (err) => {
    if (err) res.status(404).json({ error: 'File not found' })
  })
})

router.get('/media/:id/video', async (req, res) => {
  const { id } = req.params
  if (id.includes('..')) return res.status(400).json({ error: 'Invalid path' })
  const filePath = resolve(PATHS.tmp, id, 'video.mp4')
  if (!filePath.startsWith(resolve(PATHS.tmp))) {
    return res.status(400).json({ error: 'Invalid path' })
  }

  let fileStat
  try {
    fileStat = await stat(filePath)
  } catch {
    return res.status(404).json({ error: 'File not found' })
  }

  const total = fileStat.size
  const range = req.headers.range

  if (range) {
    const parts = range.replace(/bytes=/, '').split('-')
    const start = parseInt(parts[0], 10)
    const end = parts[1] ? parseInt(parts[1], 10) : total - 1
    const chunkSize = end - start + 1

    const { createReadStream } = await import('fs')
    const stream = createReadStream(filePath, { start, end })

    res.writeHead(206, {
      'Content-Range': `bytes ${start}-${end}/${total}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': chunkSize,
      'Content-Type': 'video/mp4',
    })
    stream.pipe(res)
  } else {
    res.writeHead(200, {
      'Content-Length': total,
      'Content-Type': 'video/mp4',
      'Accept-Ranges': 'bytes',
    })
    const { createReadStream } = await import('fs')
    createReadStream(filePath).pipe(res)
  }
})

// ── Bug reports ──

const bugsDir = join(PATHS.data, 'bugs')
const bugUpload = multer({
  dest: bugsDir,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    cb(null, file.mimetype?.startsWith('image/'))
  },
})

let bugWriteQueue = Promise.resolve()

router.post('/bugs', bugUpload.single('screenshot'), async (req, res) => {
  const description = req.body?.description
  if (!description?.trim()) {
    return res.status(400).json({ error: 'Description is required' })
  }

  await mkdir(bugsDir, { recursive: true })

  const desc = description.trim().slice(0, 2000)

  let device = {}
  try { device = JSON.parse(req.body.device || '{}') } catch { /* */ }
  const safeDevice = {
    ua: String(device.ua || '').slice(0, 300),
    screen: String(device.screen || '').slice(0, 20),
    version: String(device.version || '').slice(0, 10),
  }

  let context = {}
  try { context = JSON.parse(req.body.context || '{}') } catch { /* */ }
  const safeContext = {
    screen: String(context.screen || '').slice(0, 30),
    online: Boolean(context.online),
    timestamp: String(context.timestamp || '').slice(0, 30),
    url: String(context.url || '').slice(0, 200),
  }

  const screenshotPath = req.file ? req.file.filename : null

  let writeError = null
  bugWriteQueue = bugWriteQueue.then(async () => {
    let bugs = []
    try {
      const raw = await readFile(bugsPath, 'utf8')
      bugs = JSON.parse(raw)
    } catch { /* empty or missing */ }
    bugs.push({
      id: Date.now(),
      description: desc,
      device: safeDevice,
      context: safeContext,
      screenshot: screenshotPath,
      timestamp: new Date().toISOString(),
    })
    if (bugs.length > 200) bugs = bugs.slice(-200)
    await writeFile(bugsPath, JSON.stringify(bugs, null, 2))
  }).catch(err => {
    console.error('Failed to save bug report:', err.message)
    writeError = err
  })

  await bugWriteQueue
  if (writeError) {
    return res.status(500).json({ error: 'Failed to save bug report' })
  }
  res.json({ ok: true })
})

export default router
