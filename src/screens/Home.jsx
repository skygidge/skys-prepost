import React, { useState, useEffect } from 'react'
import { GlowLogo, CornerBrackets, SecLabel, HudBtn } from '../components/ui.jsx'
import { submitBugReport } from '../api.js'

function InstallBanner() {
  const [show, setShow] = useState(false)

  useEffect(() => {
    const isStandalone = window.navigator.standalone === true
      || window.matchMedia('(display-mode: standalone)').matches
    const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent)
    const dismissed = localStorage.getItem('pwa-banner-dismissed')
    if (!isStandalone && isIOS && !dismissed) setShow(true)
  }, [])

  if (!show) return null

  function dismiss(e) {
    e.stopPropagation()
    localStorage.setItem('pwa-banner-dismissed', '1')
    setShow(false)
  }

  return (
    <div className="install-banner">
      <div className="install-banner-content">
        <div className="install-banner-title">ADD TO HOME SCREEN</div>
        <div className="install-banner-desc">
          Tap <strong>Share</strong> then <strong>"Add to Home Screen"</strong> for the full experience
        </div>
      </div>
      <button className="install-banner-close" onClick={dismiss} aria-label="Dismiss">
        {'✕'}
      </button>
    </div>
  )
}

function BugIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      {/* antennae — sharp angled */}
      <path d="M8 2l2 2M16 2l-2 2" strokeLinecap="square" />
      {/* head */}
      <rect x="9" y="4" width="6" height="3" rx="1" />
      {/* body — hexagonal/angular shell */}
      <path d="M7 9h10l1 4v3l-1 3H7l-1-3v-3l1-4z" strokeLinejoin="miter" />
      {/* center line — circuit trace */}
      <line x1="12" y1="9" x2="12" y2="19" strokeDasharray="2 1.5" />
      {/* cross traces */}
      <line x1="7" y1="13" x2="17" y2="13" strokeDasharray="2 1.5" opacity="0.6" />
      {/* legs — straight, digital */}
      <path d="M6 10H3M6 14H2M6 17H3M18 10h3M18 14h4M18 17h3" strokeLinecap="square" strokeWidth="1.5" />
    </svg>
  )
}

function BugModal({ onClose, currentScreen }) {
  const [desc, setDesc] = useState('')
  const [screenshot, setScreenshot] = useState(null)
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
    const context = {
      screen: currentScreen || 'HOME',
      online: navigator.onLine,
      timestamp: new Date().toISOString(),
      url: window.location.href,
    }
    try {
      await submitBugReport({ description: desc.trim(), device, context }, screenshot)
      setSent(true)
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
            <label className="bug-attach">
              <input
                type="file"
                accept="image/*"
                className="bug-file-input"
                onChange={e => setScreenshot(e.target.files?.[0] || null)}
              />
              <span className="bug-attach-label">
                {screenshot ? `${'✓'} ${screenshot.name}` : '+ ATTACH SCREENSHOT'}
              </span>
            </label>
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
          <span className="home-version">v1.0 · BETA</span>
        </div>
        <p className="home-bio">
          Verify sponsored content hits every required marketing point — <strong>before it goes live.</strong>
        </p>

        <InstallBanner />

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
        <span className="bug-label">REPORT BUG</span>
      </button>

      {bugOpen && <BugModal onClose={() => setBugOpen(false)} currentScreen="HOME" />}
    </div>
  )
}
