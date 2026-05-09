import { Router } from 'express'
import { resolve, join } from 'path'
import { readFile, mkdir, rename } from 'fs/promises'
import { PATHS } from '../config.js'
import { downloadVideo, detectSource } from '../lib/download.js'
import { extractFrames } from '../lib/extract.js'
import { transcribe } from '../lib/transcribe.js'

const router = Router()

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

  try {
    await readFile(campaignPath, 'utf8')
  } catch {
    return res.status(404).json({ error: 'Campaign not found' })
  }

  try {
    // Step 1: Download
    const download = await downloadVideo(url, PATHS.tmp)
    const workDir = join(PATHS.tmp, download.id)
    await mkdir(workDir, { recursive: true })

    // Move video into workDir so cleanup catches everything
    const videoPath = join(workDir, 'video.mp4')
    await rename(download.path, videoPath)

    // Step 2: Extract frames
    const framesDir = join(workDir, 'frames')
    const extraction = await extractFrames(videoPath, framesDir)

    // Step 3: Transcribe
    const videoUrl = source === 'youtube' ? url : null
    const transcript = await transcribe(videoPath, videoUrl, workDir)

    res.json({
      status: 'extracted',
      id: download.id,
      source: download.source,
      frames: extraction.frames.length,
      duration: extraction.duration,
      interval: extraction.interval,
      transcript: {
        source: transcript.source,
        segments: transcript.segments.length,
        preview: transcript.full.slice(0, 200),
      },
    })
  } catch (err) {
    console.error('Pipeline failed:', err)
    res.status(500).json({ error: `Pipeline failed: ${err.message}` })
  }
})

export default router
