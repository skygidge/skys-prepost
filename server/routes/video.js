import { Router } from 'express'
import { createReadStream, statSync } from 'fs'
import { join } from 'path'
import { PATHS } from '../config.js'

const router = Router()

// GET /api/video/:id — streams the video file for the HTML5 player
router.get('/:id', (req, res) => {
  const filePath = join(PATHS.tmp, `${req.params.id}.mp4`)
  try {
    const stat = statSync(filePath)
    const range = req.headers.range
    if (range) {
      const [startStr, endStr] = range.replace(/bytes=/, '').split('-')
      const start = parseInt(startStr, 10)
      const end = endStr ? parseInt(endStr, 10) : stat.size - 1
      const chunkSize = end - start + 1
      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${stat.size}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunkSize,
        'Content-Type': 'video/mp4',
      })
      createReadStream(filePath, { start, end }).pipe(res)
    } else {
      res.writeHead(200, {
        'Content-Length': stat.size,
        'Content-Type': 'video/mp4',
      })
      createReadStream(filePath).pipe(res)
    }
  } catch {
    res.status(404).json({ error: 'Video not found' })
  }
})

export default router
