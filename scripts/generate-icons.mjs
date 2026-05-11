import { createCanvas } from 'canvas'
import { writeFileSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const publicDir = join(__dirname, '../public')

function generateIcon(size) {
  const canvas = createCanvas(size, size)
  const ctx = canvas.getContext('2d')
  const cx = size / 2
  const cy = size / 2
  const radius = size * 0.44

  // Dark background fill
  ctx.fillStyle = '#03040a'
  ctx.fillRect(0, 0, size, size)

  // Outer glow ring
  const glowRadius = radius + size * 0.03
  const glow = ctx.createRadialGradient(cx, cy, radius, cx, cy, glowRadius + size * 0.04)
  glow.addColorStop(0, 'rgba(120, 200, 255, 0.4)')
  glow.addColorStop(0.5, 'rgba(120, 200, 255, 0.15)')
  glow.addColorStop(1, 'rgba(120, 200, 255, 0)')
  ctx.beginPath()
  ctx.arc(cx, cy, glowRadius + size * 0.04, 0, Math.PI * 2)
  ctx.fillStyle = glow
  ctx.fill()

  // Main circle — ice blue radial gradient
  const grad = ctx.createRadialGradient(cx, cy * 0.85, 0, cx, cy, radius)
  grad.addColorStop(0, '#a0d8ff')
  grad.addColorStop(0.6, '#6ab8e8')
  grad.addColorStop(1, '#3a8cc0')
  ctx.beginPath()
  ctx.arc(cx, cy, radius, 0, Math.PI * 2)
  ctx.fillStyle = grad
  ctx.fill()

  // Subtle inner highlight arc (top)
  const highlight = ctx.createRadialGradient(cx, cy * 0.65, 0, cx, cy, radius)
  highlight.addColorStop(0, 'rgba(255, 255, 255, 0.2)')
  highlight.addColorStop(0.4, 'rgba(255, 255, 255, 0.05)')
  highlight.addColorStop(1, 'rgba(255, 255, 255, 0)')
  ctx.beginPath()
  ctx.arc(cx, cy, radius, 0, Math.PI * 2)
  ctx.fillStyle = highlight
  ctx.fill()

  // Border ring
  ctx.beginPath()
  ctx.arc(cx, cy, radius, 0, Math.PI * 2)
  ctx.strokeStyle = 'rgba(120, 200, 255, 0.5)'
  ctx.lineWidth = size * 0.008
  ctx.stroke()

  // Text setup
  const fontSize = size * 0.22
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  // Text shadow for depth
  ctx.shadowColor = 'rgba(0, 40, 80, 0.4)'
  ctx.shadowBlur = size * 0.02
  ctx.shadowOffsetY = size * 0.01

  // "PRE" — white, bold
  ctx.font = `800 ${fontSize}px "Helvetica Neue", "Arial Black", Helvetica, Arial, sans-serif`
  ctx.fillStyle = '#ffffff'
  ctx.letterSpacing = `${size * 0.02}px`
  ctx.fillText('PRE', cx, cy - fontSize * 0.52)

  // "POST" — white, bold
  ctx.fillText('POST', cx, cy + fontSize * 0.58)

  // Reset shadow
  ctx.shadowColor = 'transparent'
  ctx.shadowBlur = 0
  ctx.shadowOffsetY = 0

  // Thin divider line between PRE and POST
  const lineY = cy + fontSize * 0.03
  const lineW = size * 0.28
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)'
  ctx.lineWidth = size * 0.006
  ctx.beginPath()
  ctx.moveTo(cx - lineW, lineY)
  ctx.lineTo(cx + lineW, lineY)
  ctx.stroke()

  return canvas.toBuffer('image/png')
}

// Generate both sizes
const icon192 = generateIcon(192)
const icon512 = generateIcon(512)

writeFileSync(join(publicDir, 'icon-192.png'), icon192)
writeFileSync(join(publicDir, 'icon-512.png'), icon512)

console.log('Generated icon-192.png and icon-512.png in public/')
