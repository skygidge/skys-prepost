import React, { useState, useEffect } from 'react'
import { GlowLogo, CornerBrackets, SecLabel, HudBtn } from '../components/ui.jsx'
import { getHistory } from '../api.js'

export default function HomeScreen({ go, SC }) {
  const [stats, setStats] = useState({ count: 0, avg: '—' })

  useEffect(() => {
    getHistory().then(h => {
      if (!h.length) return
      const scores = h.map(r => r.analysis?.score ?? 0)
      const avg = Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)
      setStats({ count: h.length, avg: `${avg}%` })
    }).catch(() => {})
  }, [])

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

        <div className="home-stats">
          <div className="stat">
            <span className="stat-n">04</span>
            <span className="stat-l">Layers</span>
          </div>
          <div className="stat">
            <span className="stat-n">{stats.avg}</span>
            <span className="stat-l">Avg Score</span>
          </div>
          <div className="stat">
            <span className="stat-n">{stats.count || '—'}</span>
            <span className="stat-l">Reviews</span>
          </div>
        </div>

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
    </div>
  )
}
