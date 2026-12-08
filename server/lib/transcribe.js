import { execFile } from 'child_process'
import { readFile, writeFile, access } from 'fs/promises'
import { join, dirname } from 'path'
import { WHISPER_MODEL_PATH } from '../config.js'

function exec(cmd, args, opts = {}) {
  return new Promise((resolve, reject) => {
    execFile(cmd, args, { maxBuffer: 10 * 1024 * 1024, ...opts }, (err, stdout, stderr) => {
      if (err) {
        err.stderr = stderr
        return reject(err)
      }
      resolve({ stdout: stdout.trim(), stderr: stderr.trim() })
    })
  })
}

async function commandExists(cmd) {
  try {
    await exec('which', [cmd])
    return true
  } catch {
    return false
  }
}

async function fetchYouTubeCaptions(videoUrl, outputDir) {
  const outTemplate = join(outputDir, 'captions')
  try {
    await exec('yt-dlp', [
      '--write-auto-sub',
      '--write-sub',
      '--sub-lang', 'en',
      '--sub-format', 'vtt/srt/best',
      '--skip-download',
      '-o', outTemplate,
      videoUrl,
    ])

    const candidates = [
      `${outTemplate}.en.vtt`,
      `${outTemplate}.en.srt`,
    ]
    for (const f of candidates) {
      try {
        await access(f)
        const raw = await readFile(f, 'utf8')
        return parseSubtitles(raw)
      } catch { /* try next */ }
    }
  } catch { /* yt-dlp captions failed */ }
  return null
}

function parseSubtitles(raw) {
  const lines = raw.split('\n')
  const segments = []
  let currentTime = null

  for (const line of lines) {
    const timeMatch = line.match(/^(\d{2}:\d{2}:\d{2}[.,]\d{3})\s*-->/)
    if (timeMatch) {
      currentTime = parseTimestamp(timeMatch[1])
      continue
    }
    const text = line.replace(/<[^>]+>/g, '').trim()
    if (text && currentTime !== null && !text.match(/^(WEBVTT|Kind:|Language:|\d+$)/)) {
      if (segments.length === 0 || segments[segments.length - 1].text !== text) {
        segments.push({ time: currentTime, text })
      }
    }
  }

  return segments
}

function parseTimestamp(ts) {
  const parts = ts.replace(',', '.').split(':')
  return parseFloat(parts[0]) * 3600 + parseFloat(parts[1]) * 60 + parseFloat(parts[2])
}

async function whisperTranscribe(videoPath, outputDir) {
  const hasWhisper = await commandExists('whisper')
  const hasWhisperCpp = await commandExists('whisper-cli') || await commandExists('whisper-cpp')

  if (!hasWhisper && !hasWhisperCpp) {
    console.warn('Whisper not installed — skipping local transcription')
    return null
  }

  const audioPath = join(outputDir, 'audio.wav')
  await exec('ffmpeg', [
    '-i', videoPath,
    '-ar', '16000',
    '-ac', '1',
    '-f', 'wav',
    '-y',
    audioPath,
  ])

  const outFile = join(outputDir, 'whisper_out')

  if (hasWhisperCpp) {
    const whisperBin = await commandExists('whisper-cli') ? 'whisper-cli' : 'whisper-cpp'
    await exec(whisperBin, [
      '-m', WHISPER_MODEL_PATH,
      '-f', audioPath,
      '-ovtt',
      '-of', outFile,
    ], { timeout: 900000 })
    try {
      const vtt = await readFile(`${outFile}.vtt`, 'utf8')
      return parseSubtitles(vtt)
    } catch { return null }
  }

  if (hasWhisper) {
    await exec('whisper', [
      audioPath,
      '--model', 'medium.en',
      '--output_format', 'vtt',
      '--output_dir', outputDir,
    ], { timeout: 900000 })
    try {
      const vtt = await readFile(join(outputDir, 'audio.vtt'), 'utf8')
      return parseSubtitles(vtt)
    } catch { return null }
  }

  return null
}

export async function transcribe(videoPath, videoUrl, outputDir) {
  // Try yt-dlp captions first (fast, free)
  if (videoUrl) {
    const captions = await fetchYouTubeCaptions(videoUrl, outputDir)
    if (captions && captions.length > 0) {
      const transcript = captions.map(s => s.text).join(' ')
      const outPath = join(outputDir, 'transcript.json')
      await writeFile(outPath, JSON.stringify({ source: 'captions', segments: captions, full: transcript }, null, 2))
      return { source: 'captions', segments: captions, full: transcript }
    }
  }

  // A valid silent video has nothing for Whisper to transcribe. Probe rather
  // than swallowing ffmpeg errors, so corrupt media still fails explicitly.
  const { stdout: audioStreams } = await exec('ffprobe', [
    '-v', 'error', '-select_streams', 'a', '-show_entries', 'stream=index',
    '-of', 'csv=p=0', videoPath,
  ], { timeout: 30000 })
  if (!audioStreams.trim()) {
    const transcript = { source: 'none', reason: 'no-audio', segments: [], full: '' }
    await writeFile(join(outputDir, 'transcript.json'), JSON.stringify(transcript, null, 2))
    return transcript
  }

  // Fallback to Whisper
  const whisperResult = await whisperTranscribe(videoPath, outputDir)
  if (whisperResult && whisperResult.length > 0) {
    const transcript = whisperResult.map(s => s.text).join(' ')
    const outPath = join(outputDir, 'transcript.json')
    await writeFile(outPath, JSON.stringify({ source: 'whisper', segments: whisperResult, full: transcript }, null, 2))
    return { source: 'whisper', segments: whisperResult, full: transcript }
  }

  return { source: 'none', segments: [], full: '' }
}
