import React, { useState } from 'react'
import { GlowLogo, CornerBrackets, SecLabel, HudBtn } from '../components/ui.jsx'
import { submitBugReport } from '../api.js'

function BugIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M8 2l1.88 1.88M14.12 3.88L16 2M9 7.13v-1a3.003 3.003 0 116 0v1" />
      <path d="M12 20c-3.3 0-6-2.7-6-6v-3a6 6 0 0112 0v3c0 3.3-2.7 6-6 6z" />
      <path d="M12 20v-9M6.53 9C4.6 8.8 3 7.1 3 5M6 13H2M6 17l-4 1M17.47 9c1.93-.2 3.53-1.9 3.53-4M18 13h4M18 17l4 1" />
    </svg>
  )
}

function BugModal({ onClose }) {
  const [desc, setDesc] = useState('')
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)

  async function handleSubmit() {
    if (!desc.trim() || sending) return
    setSending(true)
    const device = {
      ua: navigator.userAgent,
      screen: `${window.innerWidth}x${window.innerHeight}`,
      version: 'v1.0',
    }
    try {
      await submitBugReport({ description: desc.trim(), device })
      setSent(true)
      const body = `${desc.trim()}\n\n---\nDevice: ${device.ua}\nScreen: ${device.screen}\nVersion: ${device.version}`
      window.location.href = `mailto:sgidge@gmail.com?subject=${encodeURIComponent('PrePost Bug Report')}&body=${encodeURIComponent(body)}`
      setTimeout(onClose, 1500)
    } catch {
      setSending(false)
    }
  }

  return (
    <div className="bug-overlay" onClick={onClose}>
      <div className="bug-card" onClick={e => e.stopPropagation()}>
        <CornerBrackets />
        <div className="kicker" style={{ color: 'var(--mid)', marginBottom: 8 }}>SYS {'·'} BUG REPORT</div>
        {sent ? (
          <div className="bug-sent">REPORT SENT {'✓'}</div>
        ) : (
          <>
            <textarea
              className="bug-textarea"
              placeholder="Describe the issue..."
              value={desc}
              onChange={e => setDesc(e.target.value)}
              rows={4}
            />
            <div className="bug-actions">
              <HudBtn kind="primary" onClick={handleSubmit} disabled={!desc.trim() || sending}>
                {sending ? 'SENDING...' : 'SUBMIT'}
              </HudBtn>
              <HudBtn kind="ghost" onClick={onClose}>CANCEL</HudBtn>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

export default function HomeScreen({ go, SC }) {
  const [bugOpen, setBugOpen] = useState(false)

  const steps = [
    { n: '01', t: 'PICK CAMPAIGN',  d: 'Select brief or create new' },
    { n: '02', t: 'SELECT VIDEO',   d: 'Link or camera roll' },
    { n: '03', t: 'AI SCANS',       d: 'Disclosure · checklist · tone · products' },
    { n: '04', t: 'GET REPORT',     d: 'Pass/fail + copy-paste feedback' },
  ]

  return (
    <div className="screen home-screen">
      <div className="home-frame">
        <CornerBrackets />
        <div className="home-sys-line">LAT_34.0522 / LNG_118.2437 · INSTA360 LA</div>
        <GlowLogo size="lg" />
        <div className="home-title-block">
          <span className="home-role">Video Review System</span>
          <span className="home-version">v1.0</span>
        </div>
        <p className="home-bio">
          Verify sponsored content hits every required marketing point — <strong>before it goes live.</strong>
        </p>

        <div className="home-cta">
          <HudBtn onClick={() => go(SC.CAMP)} kind="primary">CHECK A VIDEO</HudBtn>
          <HudBtn onClick={() => go(SC.HIST)} kind="ghost">HISTORY</HudBtn>
        </div>
      </div>

      <div className="home-flow">
        <SecLabel idx="01" title="Process" />
        {steps.map((s, i) => (
          <div key={i} className="flow-row">
            <span className="flow-num">{s.n}</span>
            <div className="flow-info">
              <div className="flow-title">{s.t}</div>
              <div className="flow-desc">{s.d}</div>
            </div>
            <span className="flow-arrow">{'↗'}</span>
          </div>
        ))}
      </div>

      <button className="bug-btn" onClick={() => setBugOpen(true)} aria-label="Report bug">
        <BugIcon />
      </button>

      {bugOpen && <BugModal onClose={() => setBugOpen(false)} />}
    </div>
  )
}
