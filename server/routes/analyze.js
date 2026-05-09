import { Router } from 'express'
import { resolve, join } from 'path'
import { readFile, mkdir, rename, writeFile, rm } from 'fs/promises'
import multer from 'multer'
import { PATHS } from '../config.js'
import { downloadVideo, detectSource } from '../lib/download.js'
import { extractFrames } from '../lib/extract.js'
import { transcribe } from '../lib/transcribe.js'
import { analyzeWithClaude } from '../lib/analyze.js'

const router = Router()
const upload = multer({ dest: PATHS.tmp, limits: { fileSize: 500 * 1024 * 1024 } })

let historyWriteQueue = Promise.resolve()

function saveToHistory(entry) {
  historyWriteQueue = historyWriteQueue.then(async () => {
    let history = []
    try {
      const raw = await readFile(PATHS.history, 'utf8')
      history = JSON.parse(raw)
    } catch { /* empty or missing */ }
    history.unshift(entry)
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

    const analysis = await analyzeWithClaude({
      frames: extraction.frames,
      transcript: { ...transcript, duration: extraction.duration },
      campaign,
    })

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
      analysis,
      timestamp: new Date().toISOString(),
    }

    await saveToHistory(result)

    rm(join(workDir, 'frames'), { recursive: true, force: true }).catch(() => {})
    rm(join(workDir, 'audio.wav'), { force: true }).catch(() => {})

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
    const result = await runPipeline({
      url,
      campaignId,
      onProgress: () => {},
    })
    res.json(result)
  } catch (err) {
    console.error('Pipeline failed:', err)
    res.status(500).json({ error: `Pipeline failed: ${err.message}` })
  }
})

router.get('/stream', async (req, res) => {
  const { url, campaignId } = req.query
  if (!url || !campaignId) {
    return res.status(400).json({ error: 'url and campaignId are required' })
  }

  const source = detectSource(url)
  if (!source) {
    return res.status(400).json({ error: 'Invalid or unsupported URL' })
  }

  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive',
    'X-Accel-Buffering': 'no',
  })

  let closed = false
  req.on('close', () => { closed = true })

  try {
    const result = await runPipeline({
      url,
      campaignId,
      onProgress: (data) => {
        if (!closed) sendSSE(res, 'progress', data)
      },
    })
    if (!closed) {
      sendSSE(res, 'result', result)
    }
  } catch (err) {
    console.error('SSE pipeline failed:', err)
    if (!closed) {
      sendSSE(res, 'error', { error: err.message })
    }
  } finally {
    if (!closed) res.end()
  }
})

router.post('/upload', upload.single('video'), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No video file uploaded' })
  }

  const { campaignId } = req.body
  if (!campaignId) {
    return res.status(400).json({ error: 'campaignId is required' })
  }

  try {
    const result = await runPipeline({
      videoPath: req.file.path,
      campaignId,
      onProgress: () => {},
    })
    res.json(result)
  } catch (err) {
    console.error('Upload pipeline failed:', err)
    res.status(500).json({ error: `Pipeline failed: ${err.message}` })
  }
})

export default router
