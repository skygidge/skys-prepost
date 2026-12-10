import { Router } from 'express'
import { createReadStream } from 'fs'
import { stat } from 'fs/promises'
import { resolve } from 'path'
import { PATHS } from '../config.js'

const router = Router()

router.get('/:id', async (req, res) => {
  const filePath = resolve(PATHS.tmp, req.params.id, 'video.mp4')
  if (!filePath.startsWith(resolve(PATHS.tmp))) {
    return res.status(400).json({ error: 'Invalid video ID' })
  }
  try {
    const fileStat = await stat(filePath)
    // Never copy arbitrary request text into a response header.
    const stem = /^[a-zA-Z0-9_-]{1,80}$/.test(req.params.id) ? req.params.id : 'prepost-video'
    const disposition = `inline; filename="${stem}.mp4"`
    const range = req.headers.range
    if (range) {
      const [startStr, endStr] = range.replace(/bytes=/, '').split('-')
      const start = parseInt(startStr, 10)
      if (isNaN(start) || start < 0 || start >= fileStat.size) {
        return res.status(416).set('Content-Range', `bytes */${fileStat.size}`).end()
      }
      const end = endStr ? Math.min(parseInt(endStr, 10), fileStat.size - 1) : fileStat.size - 1
      const chunkSize = end - start + 1
      res.writeHead(206, {
        'Content-Disposition': disposition,
        'Content-Range': `bytes ${start}-${end}/${fileStat.size}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunkSize,
        'Content-Type': 'video/mp4',
      })
      createReadStream(filePath, { start, end }).pipe(res)
    } else {
      res.writeHead(200, {
        'Content-Disposition': disposition,
        'Content-Length': fileStat.size,
        'Accept-Ranges': 'bytes',
        'Content-Type': 'video/mp4',
      })
      createReadStream(filePath).pipe(res)
    }
  } catch {
    res.status(404).json({ error: 'Video not found' })
  }
})

export default router
