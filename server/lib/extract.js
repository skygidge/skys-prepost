import { execFile } from 'child_process'
import { mkdir, readdir } from 'fs/promises'
import { join } from 'path'

function exec(cmd, args, opts = {}) {
  return new Promise((resolve, reject) => {
    execFile(cmd, args, { maxBuffer: 10 * 1024 * 1024, timeout: 120000, ...opts }, (err, stdout, stderr) => {
      if (err) {
        err.stderr = stderr
        return reject(err)
      }
      resolve({ stdout: stdout.trim(), stderr: stderr.trim() })
    })
  })
}

async function getVideoDuration(videoPath) {
  const { stdout } = await exec('ffprobe', [
    '-v', 'quiet',
    '-show_entries', 'format=duration',
    '-of', 'csv=p=0',
    videoPath,
  ])
  const duration = parseFloat(stdout)
  if (!duration || duration <= 0) throw new Error('Could not determine video duration')
  return duration
}

function computeInterval(duration) {
  if (duration <= 15) return 2
  if (duration <= 30) return 3
  if (duration <= 60) return 5
  if (duration <= 180) return 10
  if (duration <= 600) return 15
  return 30
}

export async function extractFrames(videoPath, outputDir, options = {}) {
  await mkdir(outputDir, { recursive: true })

  const duration = await getVideoDuration(videoPath)
  const interval = options.maxFrames ? Math.max(2, Math.ceil(duration / options.maxFrames)) : computeInterval(duration)

  await exec('ffmpeg', [
    '-i', videoPath,
    '-vf', `fps=1/${interval}${options.width ? `,scale=${options.width}:-2` : ''}`,
    '-q:v', options.width ? '5' : '2',
    '-f', 'image2',
    join(outputDir, 'frame_%04d.jpg'),
  ])

  const files = await readdir(outputDir)
  const frames = files
    .filter(f => f.startsWith('frame_') && f.endsWith('.jpg'))
    .sort()
    .map((f, i) => ({
      path: join(outputDir, f),
      filename: f,
      timecode: i * interval,
    }))

  return { frames: options.maxFrames ? frames.slice(0, options.maxFrames) : frames, duration, interval }
}
