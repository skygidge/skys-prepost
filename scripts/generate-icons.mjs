import { createCanvas, registerFont } from 'canvas'
import { writeFileSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const publicDir = join(__dirname, '../public')

// Register Chakra Petch Bold (heaviest available weight)
registerFont(join(__dirname, 'fonts/ChakraPetch-Bold.ttf'), {
  family: 'Chakra Petch',
  weight: 'bold',
})

const ICE = [120, 200, 255]
const SIZE_SCALE = 1.08

// iOS squircle approximation — draws a superellipse path
function drawSquircle(ctx, x, y, w, h, r) {
  const right = x + w, bottom = y + h
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.lineTo(right - r, y)
  ctx.quadraticCurveTo(right, y, right, y + r)
  ctx.lineTo(right, bottom - r)
  ctx.quadraticCurveTo(right, bottom, right - r, bottom)
  ctx.lineTo(x + r, bottom)
  ctx.quadraticCurveTo(x, bottom, x, bottom - r)
  ctx.lineTo(x, y + r)
  ctx.quadraticCurveTo(x, y, x + r, y)
  ctx.closePath()
}

function generateIcon(size) {
  const canvas = createCanvas(size, size)
  const ctx = canvas.getContext('2d')

  // Squircle radius (22.37% of size)
  const r = size * 0.2237
  const pad = Math.round(size * 0.02) // small padding for glow room

  // ── Background fill (dark) ──
  ctx.fillStyle = '#03040a'
  ctx.fillRect(0, 0, size, size)

  // ── Outer glow ──
  const cx = size / 2, cy = size / 2
  const glowGrad = ctx.createRadialGradient(cx, cy, size * 0.3, cx, cy, size * 0.55)
  glowGrad.addColorStop(0, `rgba(${ICE.join(',')}, 0.12)`)
  glowGrad.addColorStop(1, `rgba(${ICE.join(',')}, 0)`)
  ctx.fillStyle = glowGrad
  ctx.fillRect(0, 0, size, size)

  // ── Main squircle ──
  const sq = { x: pad, y: pad, w: size - pad * 2, h: size - pad * 2 }

  // Dark gradient background
  drawSquircle(ctx, sq.x, sq.y, sq.w, sq.h, r)
  const bg = ctx.createLinearGradient(0, 0, size * 0.8, size)
  bg.addColorStop(0, '#0a0d18')
  bg.addColorStop(0.55, '#060812')
  bg.addColorStop(1, '#03040a')
  ctx.fillStyle = bg
  ctx.fill()

  // Top radial ice glow
  ctx.save()
  drawSquircle(ctx, sq.x, sq.y, sq.w, sq.h, r)
  ctx.clip()
  const topGlow = ctx.createRadialGradient(cx, -size * 0.1, 0, cx, size * 0.3, size * 0.6)
  topGlow.addColorStop(0, `rgba(${ICE.join(',')}, 0.18)`)
  topGlow.addColorStop(1, 'transparent')
  ctx.fillStyle = topGlow
  ctx.fillRect(0, 0, size, size)

  // ── Scanlines ──
  const scanlineSpacing = Math.max(3, Math.round(size / 200) * 3)
  ctx.fillStyle = `rgba(${ICE.join(',')}, 0.06)`
  for (let y = 0; y < size; y += scanlineSpacing + 2) {
    ctx.fillRect(0, y, size, 1)
  }

  ctx.restore()

  // ── Border ring ──
  drawSquircle(ctx, sq.x, sq.y, sq.w, sq.h, r)
  ctx.strokeStyle = `rgba(${ICE.join(',')}, 0.18)`
  ctx.lineWidth = Math.max(1, size * 0.002)
  ctx.stroke()

  // Inner border
  const inPad = pad + Math.max(1, size * 0.002)
  drawSquircle(ctx, inPad, inPad, size - inPad * 2, size - inPad * 2, r * 0.97)
  ctx.strokeStyle = `rgba(${ICE.join(',')}, 0.08)`
  ctx.lineWidth = Math.max(1, size * 0.002)
  ctx.stroke()

  // ── Corner brackets ──
  const bracketInset = size * 0.09
  const bracketLen = size * 0.1
  const bracketWidth = Math.max(1.5, size * 0.003)
  ctx.strokeStyle = '#78c8ff'
  ctx.lineWidth = bracketWidth
  ctx.shadowColor = `rgba(${ICE.join(',')}, 0.6)`
  ctx.shadowBlur = size * 0.008

  // Top-left
  ctx.beginPath()
  ctx.moveTo(sq.x + bracketInset, sq.y + bracketInset + bracketLen)
  ctx.lineTo(sq.x + bracketInset, sq.y + bracketInset)
  ctx.lineTo(sq.x + bracketInset + bracketLen, sq.y + bracketInset)
  ctx.stroke()

  // Top-right
  ctx.beginPath()
  ctx.moveTo(sq.x + sq.w - bracketInset - bracketLen, sq.y + bracketInset)
  ctx.lineTo(sq.x + sq.w - bracketInset, sq.y + bracketInset)
  ctx.lineTo(sq.x + sq.w - bracketInset, sq.y + bracketInset + bracketLen)
  ctx.stroke()

  // Bottom-left
  ctx.beginPath()
  ctx.moveTo(sq.x + bracketInset, sq.y + sq.h - bracketInset - bracketLen)
  ctx.lineTo(sq.x + bracketInset, sq.y + sq.h - bracketInset)
  ctx.lineTo(sq.x + bracketInset + bracketLen, sq.y + sq.h - bracketInset)
  ctx.stroke()

  // Bottom-right
  ctx.beginPath()
  ctx.moveTo(sq.x + sq.w - bracketInset - bracketLen, sq.y + sq.h - bracketInset)
  ctx.lineTo(sq.x + sq.w - bracketInset, sq.y + sq.h - bracketInset)
  ctx.lineTo(sq.x + sq.w - bracketInset, sq.y + sq.h - bracketInset - bracketLen)
  ctx.stroke()

  ctx.shadowColor = 'transparent'
  ctx.shadowBlur = 0

  // ── Text: PRE / POST ──
  const fontSize = Math.round(size * 0.28 * SIZE_SCALE)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = `bold ${fontSize}px "Chakra Petch", sans-serif`

  // Multi-layer glow (matching design handoff exactly)
  const glowLayers = [
    { blur: size * 0.14, color: `rgba(${ICE.join(',')}, 0.35)` },
    { blur: size * 0.074, color: `rgba(${ICE.join(',')}, 0.6)` },
    { blur: size * 0.035, color: 'rgba(168, 216, 255, 0.85)' },
    { blur: size * 0.012, color: 'rgba(255, 255, 255, 0.95)' },
  ]

  const lineHeight = fontSize * 0.92
  const preY = cy - lineHeight * 0.48
  const postY = cy + lineHeight * 0.52

  // Draw each glow layer then the final white text
  for (const layer of glowLayers) {
    ctx.save()
    drawSquircle(ctx, sq.x, sq.y, sq.w, sq.h, r)
    ctx.clip()
    ctx.shadowColor = layer.color
    ctx.shadowBlur = layer.blur
    ctx.fillStyle = 'rgba(255,255,255,0.01)' // nearly invisible, just carries the shadow
    ctx.fillText('PRE', cx, preY)
    ctx.fillText('POST', cx, postY)
    ctx.restore()
  }

  // Final crisp white text on top
  ctx.save()
  drawSquircle(ctx, sq.x, sq.y, sq.w, sq.h, r)
  ctx.clip()
  ctx.fillStyle = '#ffffff'
  ctx.fillText('PRE', cx, preY)
  ctx.fillText('POST', cx, postY)

  // ── Divider line ──
  const ruleW = size * 0.3
  const ruleY = cy
  const ruleH = Math.max(1.5, size * 0.004)
  const ruleGrad = ctx.createLinearGradient(cx - ruleW, ruleY, cx + ruleW, ruleY)
  ruleGrad.addColorStop(0, 'transparent')
  ruleGrad.addColorStop(0.3, '#78c8ff')
  ruleGrad.addColorStop(0.7, '#78c8ff')
  ruleGrad.addColorStop(1, 'transparent')
  ctx.fillStyle = ruleGrad
  ctx.fillRect(cx - ruleW, ruleY - ruleH / 2, ruleW * 2, ruleH)

  // Rule glow
  ctx.shadowColor = `rgba(${ICE.join(',')}, 0.8)`
  ctx.shadowBlur = size * 0.012
  ctx.fillStyle = ruleGrad
  ctx.fillRect(cx - ruleW, ruleY - ruleH / 2, ruleW * 2, ruleH)
  ctx.shadowColor = 'transparent'
  ctx.shadowBlur = 0

  ctx.restore()

  return canvas.toBuffer('image/png')
}

// Generate both PWA sizes
const icon192 = generateIcon(192)
const icon512 = generateIcon(512)

writeFileSync(join(publicDir, 'icon-192.png'), icon192)
writeFileSync(join(publicDir, 'icon-512.png'), icon512)

console.log('Generated icon-192.png and icon-512.png in public/')
