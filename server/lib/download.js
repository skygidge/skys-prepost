import { execFile } from 'child_process'
import { createWriteStream } from 'fs'
import { stat, unlink } from 'fs/promises'
import { join } from 'path'
import { randomUUID } from 'crypto'
import { pipeline } from 'stream/promises'

const MAX_DOWNLOAD_SIZE = 3 * 1024 * 1024 * 1024
const MAX_CONCURRENT = 2
let activeDownloads = 0

export function detectSource(url) {
  try {
    const u = new URL(url)
    if (u.hostname.match(/^(www\.)?(youtube\.com|youtu\.be|m\.youtube\.com)$/)) return 'youtube'
    if (u.hostname.match(/^(drive|docs)\.google\.com$/)) return 'drive'
    if (u.hostname.match(/^(www\.)?dropbox\.com$/)) return 'dropbox'
    return 'raw'
  } catch {
    return null
  }
}

function assertSafeUrl(url) {
  const u = new URL(url)
  if (u.protocol === 'file:') throw new Error('file:// URLs are not allowed')
  const hostname = u.hostname.toLowerCase()
  if (
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname === '[::1]' ||
    hostname === '0.0.0.0' ||
    hostname.startsWith('10.') ||
    hostname.startsWith('192.168.') ||
    hostname.startsWith('169.254.') ||
    hostname.match(/^172\.(1[6-9]|2\d|3[01])\./)
  ) {
    throw new Error('Downloads from private/internal networks are not allowed')
  }
}

function exec(cmd, args, opts = {}) {
  return new Promise((resolve, reject) => {
    execFile(cmd, args, { maxBuffer: 10 * 1024 * 1024, timeout: 300000, ...opts }, (err, stdout, stderr) => {
      if (err) {
        err.stderr = stderr
        return reject(err)
      }
      resolve({ stdout: stdout.trim(), stderr: stderr.trim() })
    })
  })
}

async function safeFetch(url, maxRedirects = 5) {
  let currentUrl = url
  for (let i = 0; i < maxRedirects; i++) {
    assertSafeUrl(currentUrl)
    const res = await fetch(currentUrl, { redirect: 'manual' })
    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get('location')
      if (!location) throw new Error('Redirect with no location header')
      currentUrl = new URL(location, currentUrl).toString()
      continue
    }
    return res
  }
  throw new Error('Too many redirects')
}

export async function downloadYouTube(url, destDir, meta = {}, run = exec) {
  const id = randomUUID()
  const outPath = join(destDir, `${id}.mp4`)
  const baseArgs = [
    '-f', 'bestvideo[ext=mp4]+bestaudio[ext=m4a]/best[ext=mp4]/best',
    '--merge-output-format', 'mp4',
    '-o', outPath,
    '--no-playlist',
    '--no-simulate', '--print', 'after_move:%(.{title,description})j',
    '--max-filesize', '3g',
    url,
  ]

  let output
  try {
    output = await run('yt-dlp', baseArgs)
  } catch (firstErr) {
    try {
      output = await run('yt-dlp', ['--cookies-from-browser', 'chrome', ...baseArgs])
    } catch {
      throw new Error(`YouTube download failed: ${firstErr.message}`)
    }
  }

  await stat(outPath)
  // Metadata is optional. A successful video download must survive missing fields.
  let info
  try { info = JSON.parse(output.stdout) } catch { /* retain supplied values */ }
  const clean = (value, limit) => typeof value === 'string' ? value.trim().slice(0, limit) : ''
  return { id, path: outPath, meta: {
    title: clean(meta.title, 300) || clean(info?.title, 300),
    description: clean(meta.description, 5000) || clean(info?.description, 5000),
  } }
}

async function downloadDrive(url, destDir) {
  const match = url.match(/\/d\/([a-zA-Z0-9_-]+)/) || url.match(/[?&]id=([a-zA-Z0-9_-]+)/)
  if (!match) throw new Error('Could not extract Google Drive file ID from URL')
  const fileId = match[1]

  const id = randomUUID()
  const outPath = join(destDir, `${id}.mp4`)

  // Try yt-dlp first — it handles Drive's confirmation pages properly
  try {
    await exec('yt-dlp', [
      '-o', outPath,
      `https://drive.google.com/uc?export=download&id=${fileId}`,
    ])
    await stat(outPath)
    return { id, path: outPath }
  } catch {
    // Fall back to direct download for small files
    const directUrl = `https://drive.google.com/uc?export=download&id=${fileId}&confirm=t`
    const res = await safeFetch(directUrl)
    if (!res.ok) throw new Error(`Drive download failed: ${res.status}`)
    const contentType = res.headers.get('content-type') || ''
    if (contentType.includes('text/html')) {
      throw new Error('Google Drive returned a confirmation page — file may be too large for direct download')
    }
    checkContentLength(res)
    await pipeline(res.body, createWriteStream(outPath))
    await stat(outPath)
    return { id, path: outPath }
  }
}

async function downloadDropbox(url, destDir) {
  const u = new URL(url)
  u.searchParams.set('dl', '1')
  return downloadFetch(u.toString(), destDir)
}

function checkContentLength(res) {
  const contentLength = parseInt(res.headers.get('content-length'), 10)
  if (contentLength && contentLength > MAX_DOWNLOAD_SIZE) {
    throw new Error(`File too large: ${Math.round(contentLength / 1024 / 1024)}MB exceeds 3GB limit`)
  }
}

async function downloadFetch(url, destDir) {
  const id = randomUUID()
  const outPath = join(destDir, `${id}.mp4`)
  const res = await safeFetch(url)
  if (!res.ok) throw new Error(`Download failed: ${res.status} ${res.statusText}`)
  checkContentLength(res)
  await pipeline(res.body, createWriteStream(outPath))
  const fileStat = await stat(outPath)
  if (fileStat.size > MAX_DOWNLOAD_SIZE) {
    await unlink(outPath)
    throw new Error('Downloaded file exceeds 3GB limit')
  }
  return { id, path: outPath }
}

const downloaders = {
  youtube: downloadYouTube,
  drive: downloadDrive,
  dropbox: downloadDropbox,
  raw: downloadFetch,
}

export async function downloadVideo(url, destDir, meta = {}) {
  if (activeDownloads >= MAX_CONCURRENT) {
    throw new Error('Too many downloads in progress — try again shortly')
  }
  const source = detectSource(url)
  if (!source) throw new Error('Invalid URL')
  activeDownloads++
  try {
    const downloader = downloaders[source]
    const result = await downloader(url, destDir, meta)
    return { ...result, source }
  } finally {
    activeDownloads--
  }
}
