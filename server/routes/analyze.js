import { Router } from 'express'
import { resolve, join } from 'path'
import { readFile, mkdir, rename, writeFile, rm } from 'fs/promises'
import multer from 'multer'
import { PATHS } from '../config.js'
import { downloadVideo, detectSource } from '../lib/download.js'
import { extractFrames } from '../lib/extract.js'
import { transcribe } from '../lib/transcribe.js'
import { analyzeWithClaude } from '../lib/analyze.js'
import { logApiUsage } from '../lib/usage.js'

const router = Router()

const VIDEO_EXTS = new Set(['.mp4', '.mov', '.avi', '.mkv', '.webm', '.m4v', '.wmv', '.flv'])
const VIDEO_MIMES = new Set(['video/mp4', 'video/quicktime', 'video/x-msvideo', 'video/x-matroska', 'video/webm', 'video/x-m4v', 'video/x-ms-wmv', 'video/x-flv'])

const upload = multer({
  dest: PATHS.tmp,
  limits: { fileSize: 3 * 1024 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = (file.originalname || '').toLowerCase().match(/\.[^.]+$/)?.[0]
    if (VIDEO_MIMES.has(file.mimetype) || (ext && VIDEO_EXTS.has(ext))) {
      cb(null, true)
    } else {
      cb(new Error('Only video files are accepted'))
    }
  },
})

const pendingUploads = new Map()

const MAX_PIPELINES = 2
let activePipelines = 0
const pipelineQueue = []

function enqueuePipeline(fn) {
  return new Promise((resolve, reject) => {
    const run = () => {
      activePipelines++
      fn().then(resolve, reject).finally(() => {
        activePipelines--
        const next = pipelineQueue.shift()
        if (next) next()
      })
    }
    if (activePipelines < MAX_PIPELINES) {
      run()
    } else {
      pipelineQueue.push(run)
    }
  })
}

const HISTORY_MAX = 200
let historyWriteQueue = Promise.resolve()

function saveToHistory(entry) {
  historyWriteQueue = historyWriteQueue.then(async () => {
    let history = []
    try {
      const raw = await readFile(PATHS.history, 'utf8')
      history = JSON.parse(raw)
    } catch { /* empty or missing */ }
    history.unshift(entry)
    if (history.length > HISTORY_MAX) history = history.slice(0, HISTORY_MAX)
    await writeFile(PATHS.history, JSON.stringify(history, null, 2))
  }).catch(err => {
    console.error('Failed to save history:', err.message)
  })
  return historyWriteQueue
}

function sendSSE(res, event, data) {
  res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
}

async function runPipeline({ url, videoPath: uploadedPath, campaignId, onProgress }) {
  const source = url ? detectSource(url) : 'upload'

  const campaignPath = resolve(PATHS.campaigns, `${campaignId}.json`)
  if (!campaignPath.startsWith(resolve(PATHS.campaigns))) {
    throw new Error('Invalid campaign ID')
  }

  let campaign
  try {
    const raw = await readFile(campaignPath, 'utf8')
    campaign = JSON.parse(raw)
  } catch {
    throw new Error('Campaign not found')
  }

  let workDir = null
  try {
    let videoPath
    let downloadId

    if (uploadedPath) {
      const { randomUUID } = await import('crypto')
      downloadId = randomUUID()
      workDir = join(PATHS.tmp, downloadId)
      await mkdir(workDir, { recursive: true })
      videoPath = join(workDir, 'video.mp4')
      await rename(uploadedPath, videoPath)
      onProgress({ step: 'Processing uploaded video...', progress: 15 })
    } else {
      onProgress({ step: 'Downloading video...', progress: 10 })
      const download = await downloadVideo(url, PATHS.tmp)
      downloadId = download.id
      workDir = join(PATHS.tmp, downloadId)
      await mkdir(workDir, { recursive: true })
      videoPath = join(workDir, 'video.mp4')
      await rename(download.path, videoPath)
    }

    onProgress({ step: 'Extracting frames...', progress: 28 })
    const framesDir = join(workDir, 'frames')
    const extraction = await extractFrames(videoPath, framesDir)

    onProgress({ step: 'Transcribing audio...', progress: 46 })
    const videoUrl = source === 'youtube' ? url : null
    const transcript = await transcribe(videoPath, videoUrl, workDir)

    onProgress({ step: 'Checking sponsorship disclosure...', progress: 58 })
    onProgress({ step: `Matching ${campaign.name} checklist...`, progress: 65 })
    onProgress({ step: 'Analyzing tone & sentiment...', progress: 75 })
    onProgress({ step: 'Inventorying products...', progress: 85 })

    const claudeResult = await analyzeWithClaude({
      frames: extraction.frames,
      transcript: { ...transcript, duration: extraction.duration },
      campaign,
    })

    logApiUsage({ type: 'analysis', usage: claudeResult.usage })

    onProgress({ step: 'Building report...', progress: 95 })

    const result = {
      id: downloadId,
      url: url || null,
      campaignId,
      campaignName: campaign.name,
      source: source,
      duration: extraction.duration,
      frameCount: extraction.frames.length,
      transcriptSource: transcript.source,
      analysis: claudeResult.analysis,
      timestamp: new Date().toISOString(),
    }

    await saveToHistory(result)

    rm(join(workDir, 'frames'), { recursive: true, force: true }).catch(() => {})
    rm(join(workDir, 'audio.wav'), { force: true }).catch(() => {})
    rm(join(workDir, 'captions.vtt'), { force: true }).catch(() => {})

    return result
  } catch (err) {
    if (workDir) {
      await rm(workDir, { recursive: true, force: true }).catch(() => {})
    }
    throw err
  }
}

router.post('/', async (req, res) => {
  const { url, campaignId } = req.body
  if (!url || !campaignId) {
    return res.status(400).json({ error: 'url and campaignId are required' })
  }

  const source = detectSource(url)
  if (!source) {
    return res.status(400).json({ error: 'Invalid or unsupported URL' })
  }

  try {
    const result = await enqueuePipeline(() => runPipeline({
      url,
      campaignId,
      onProgress: () => {},
    }))
    res.json(result)
  } catch (err) {
    console.error('Pipeline failed:', err)
    res.status(500).json({ error: `Pipeline failed: ${err.message}` })
  }
})

router.get('/stream', async (req, res) => {
  const { url, campaignId, jobId } = req.query

  let videoPath = null
  if (jobId) {
    const upload = pendingUploads.get(jobId)
    if (!upload) {
      return res.status(404).json({ error: 'Upload not found or expired' })
    }
    videoPath = upload.path
    pendingUploads.delete(jobId)
    if (!campaignId) {
      return res.status(400).json({ error: 'campaignId is required' })
    }
  } else {
    if (!url || !campaignId) {
      return res.status(400).json({ error: 'url and campaignId are required' })
    }
    const source = detectSource(url)
    if (!source) {
      return res.status(400).json({ error: 'Invalid or unsupported URL' })
    }
  }

  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive',
    'X-Accel-Buffering': 'no',
  })

  let closed = false
  const hb = setInterval(() => { if (!closed) res.write(': hb\n\n') }, 15000)
  req.on('close', () => { closed = true; clearInterval(hb) })

  try {
    const pipelineArgs = { campaignId, onProgress: (data) => { if (!closed) sendSSE(res, 'progress', data) } }
    if (videoPath) {
      pipelineArgs.videoPath = videoPath
    } else {
      pipelineArgs.url = url
    }

    const result = await enqueuePipeline(() => runPipeline(pipelineArgs))
    if (!closed) {
      sendSSE(res, 'result', result)
    }
  } catch (err) {
    console.error('SSE pipeline failed:', err)
    if (!closed) {
      sendSSE(res, 'error', { error: err.message })
    }
  } finally {
    clearInterval(hb)
    if (!closed) res.end()
  }
})

router.post('/upload', (req, res, next) => {
  upload.single('video')(req, res, (err) => {
    if (err) {
      if (err.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ error: 'File exceeds 3GB limit' })
      return res.status(400).json({ error: err.message })
    }
    next()
  })
}, async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No video file uploaded' })
  }

  const { campaignId } = req.body
  if (!campaignId) {
    rm(req.file.path, { force: true }).catch(() => {})
    return res.status(400).json({ error: 'campaignId is required' })
  }

  const { randomUUID } = await import('crypto')
  const jobId = randomUUID()

  pendingUploads.set(jobId, { path: req.file.path, campaignId, created: Date.now() })

  setTimeout(() => {
    const entry = pendingUploads.get(jobId)
    if (entry) {
      pendingUploads.delete(jobId)
      rm(entry.path, { force: true }).catch(() => {})
    }
  }, 5 * 60 * 1000)

  res.json({ jobId })
})

export function getPipelineStats() {
  return { active: activePipelines, queued: pipelineQueue.length, max: MAX_PIPELINES }
}

export default router
