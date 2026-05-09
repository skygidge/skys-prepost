import { Router } from 'express'
import { resolve, join } from 'path'
import { readFile, mkdir, rename, writeFile, rm } from 'fs/promises'
import { PATHS } from '../config.js'
import { downloadVideo, detectSource } from '../lib/download.js'
import { extractFrames } from '../lib/extract.js'
import { transcribe } from '../lib/transcribe.js'
import { analyzeWithClaude } from '../lib/analyze.js'

const router = Router()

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

router.post('/', async (req, res) => {
  const { url, campaignId } = req.body
  if (!url || !campaignId) {
    return res.status(400).json({ error: 'url and campaignId are required' })
  }

  const source = detectSource(url)
  if (!source) {
    return res.status(400).json({ error: 'Invalid or unsupported URL' })
  }

  const campaignPath = resolve(PATHS.campaigns, `${campaignId}.json`)
  if (!campaignPath.startsWith(resolve(PATHS.campaigns))) {
    return res.status(400).json({ error: 'Invalid campaign ID' })
  }

  let campaign
  try {
    const raw = await readFile(campaignPath, 'utf8')
    campaign = JSON.parse(raw)
  } catch {
    return res.status(404).json({ error: 'Campaign not found' })
  }

  let workDir = null
  try {
    // Step 1: Download
    const download = await downloadVideo(url, PATHS.tmp)
    workDir = join(PATHS.tmp, download.id)
    await mkdir(workDir, { recursive: true })

    const videoPath = join(workDir, 'video.mp4')
    await rename(download.path, videoPath)

    // Step 2: Extract frames
    const framesDir = join(workDir, 'frames')
    const extraction = await extractFrames(videoPath, framesDir)

    // Step 3: Transcribe
    const videoUrl = source === 'youtube' ? url : null
    const transcript = await transcribe(videoPath, videoUrl, workDir)

    // Step 4: Analyze with Claude
    const analysis = await analyzeWithClaude({
      frames: extraction.frames,
      transcript: { ...transcript, duration: extraction.duration },
      campaign,
    })

    const result = {
      id: download.id,
      url,
      campaignId,
      campaignName: campaign.name,
      source: download.source,
      duration: extraction.duration,
      frameCount: extraction.frames.length,
      transcriptSource: transcript.source,
      analysis,
      timestamp: new Date().toISOString(),
    }

    await saveToHistory(result)

    // Clean up frames and audio, keep video for the player
    rm(join(workDir, 'frames'), { recursive: true, force: true }).catch(() => {})
    rm(join(workDir, 'audio.wav'), { force: true }).catch(() => {})

    res.json(result)
  } catch (err) {
    console.error('Pipeline failed:', err)
    if (workDir) {
      await rm(workDir, { recursive: true, force: true }).catch(() => {})
    }
    res.status(500).json({ error: `Pipeline failed: ${err.message}` })
  }
})

export default router
