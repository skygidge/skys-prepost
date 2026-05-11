import React from 'react'

export const fmt = (s) => { const t = Math.round(s); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}` }

export function GlowLogo({ size = 'lg', subtitle }) {
  const rows = [
    ['S', 'K', 'Y', '’', 'S'],
    ['P', 'R', 'E', 'P', 'O', 'S', 'T'],
  ]
  const sizes = {
    lg: { fz: 'clamp(46px, 13vw, 64px)', lh: 0.92 },
    md: { fz: '34px', lh: 0.92 },
    sm: { fz: '22px', lh: 0.95 },
  }
  const cfg = sizes[size]
  let i = 0
  return (
    <div className="glow-logo">
      {rows.map((row, ri) => (
        <span key={ri} className="glow-line" style={{ fontSize: cfg.fz, lineHeight: cfg.lh }}>
          {row.map((ch, ci) => {
            const delay = (i++ * 0.16).toFixed(2)
            return (
              <span key={ci} className="glow-ch" style={{ animationDelay: `${delay}s` }}>
                {ch}
              </span>
            )
          })}
        </span>
      ))}
      {subtitle && <div className="glow-rule" />}
      {subtitle && <div className="glow-sub">{subtitle}</div>}
    </div>
  )
}

export function CornerBrackets() {
  return (
    <>
      <span className="cnr cnr-tl" />
      <span className="cnr cnr-tr" />
      <span className="cnr cnr-bl" />
      <span className="cnr cnr-br" />
    </>
  )
}

export function TopBar({ onAbout, onAdmin, page }) {
  const timerRef = React.useRef(null)
  const [clock, setClock] = React.useState(() => {
    const d = new Date()
    return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`
  })
  React.useEffect(() => {
    const tick = () => {
      const d = new Date()
      setClock(`${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`)
    }
    const id = setInterval(tick, 10000)
    return () => clearInterval(id)
  }, [])
  React.useEffect(() => () => { if (timerRef.current && timerRef.current !== 'fired') clearTimeout(timerRef.current) }, [])
  return (
    <div className="topbar">
      <span className="tb-time">{clock}</span>
      <span className="tb-id">{page || 'PREPOST'} // v1.0 · BETA</span>
      <button className="tb-about"
        onClick={() => { if (timerRef.current === 'fired') return; onAbout() }}
        onTouchStart={() => { timerRef.current = setTimeout(() => { timerRef.current = 'fired'; onAdmin?.() }, 5000) }}
        onTouchEnd={() => { if (timerRef.current === 'fired') return; clearTimeout(timerRef.current); timerRef.current = null }}
        onMouseDown={() => { timerRef.current = setTimeout(() => { timerRef.current = 'fired'; onAdmin?.() }, 5000) }}
        onMouseUp={() => { if (timerRef.current === 'fired') return; clearTimeout(timerRef.current); timerRef.current = null }}
        aria-label="About">
        <span className="ping-dot" />
      </button>
    </div>
  )
}

export function Back({ onClick, label }) {
  return (
    <button className="back-btn" onClick={onClick}>
      <span className="back-arrow" />
      {label || 'Back'}
    </button>
  )
}

export function SecLabel({ idx, title }) {
  return (
    <div className="sec-label">
      <span className="sec-index">{idx}</span>
      <span className="sec-title">{title}</span>
      <div className="sec-rule" />
    </div>
  )
}

export function TcButton({ tc, onClick }) {
  return (
    <button className="tc-btn" onClick={() => onClick(tc)}>
      &#9654; {fmt(tc)}
    </button>
  )
}

export function ScoreRing({ value, size = 72 }) {
  const r = (size - 6) / 2
  const circ = 2 * Math.PI * r
  const col = value >= 80 ? 'var(--ok)' : value >= 50 ? 'var(--ice)' : 'var(--no)'
  const off = circ - (value / 100) * circ
  return (
    <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none"
        stroke="rgba(120,200,255,0.07)" strokeWidth="3" />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none"
        stroke={col} strokeWidth="3"
        strokeDasharray={circ} strokeDashoffset={off}
        strokeLinecap="butt"
        style={{
          transition: 'stroke-dashoffset 1.4s cubic-bezier(.22,1,.36,1)',
          filter: `drop-shadow(0 0 4px ${col})`,
        }} />
      {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map(a => (
        <line key={a}
          x1={size / 2 + (r - 1) * Math.cos(a * Math.PI / 180)}
          y1={size / 2 + (r - 1) * Math.sin(a * Math.PI / 180)}
          x2={size / 2 + (r + 3) * Math.cos(a * Math.PI / 180)}
          y2={size / 2 + (r + 3) * Math.sin(a * Math.PI / 180)}
          stroke="rgba(120,200,255,0.18)" strokeWidth="0.5" />
      ))}
    </svg>
  )
}

export function Kicker({ children, color, mb }) {
  return (
    <div className="kicker" style={{ color: color || 'var(--ice)', marginBottom: mb ?? 8 }}>
      {children}
    </div>
  )
}

export function Pill({ kind, children }) {
  return <span className={`pill pill-${kind}`}>{children}</span>
}

export function HudBtn({ onClick, children, disabled, kind = 'primary', style }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`hud-btn hud-${kind}${disabled ? ' is-disabled' : ''}`}
      style={style}
    >
      <span className="hud-btn-inner">{children}</span>
    </button>
  )
}

export function Toast({ message, isError, onDismiss }) {
  if (!message) return null
  return (
    <div className={`toast${isError ? ' toast-error' : ''}`} onClick={isError ? onDismiss : undefined}>
      {message}
      {isError && <span className="toast-dismiss">{'✕'}</span>}
    </div>
  )
}
