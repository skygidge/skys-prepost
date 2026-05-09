import React, { useState, useEffect } from 'react'
import { Back, SecLabel, Pill } from '../components/ui.jsx'
import { getCampaigns } from '../api.js'

export default function CampaignsScreen({ go, SC, setCam }) {
  const [campaigns, setCampaigns] = useState([])
  const [err, setErr] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    getCampaigns()
      .then(setCampaigns)
      .catch(e => setErr(e.message))
      .finally(() => setLoading(false))
  }, [])

  return (
    <div className="screen">
      <Back onClick={() => go(SC.HOME)} />
      <div className="screen-head">
        <h2 className="screen-h2">Campaigns</h2>
        <button className="add-btn" onClick={() => go(SC.NEW)} aria-label="Create new">+</button>
      </div>
      <p className="screen-sub">Select a brief or create new</p>

      {err && <div className="error-box">{err}</div>}

      <SecLabel idx="01" title="Active Briefs" />
      {campaigns.map(c => (
        <button key={c.id} className="camp-card" onClick={() => { setCam(c); go(SC.SRC); }}>
          <div className="camp-card-top">
            <span className="camp-name">{c.name}</span>
            <Pill kind="ok">ACTIVE</Pill>
          </div>
          <div className="camp-desc">{c.description || c.name}</div>
          <div className="camp-meta">
            <span>{(c.items || c.checklist || []).length} CHECKPOINTS</span>
          </div>
          <span className="camp-arrow">{'↗'}</span>
        </button>
      ))}

      {!err && loading && (
        <div className="error-box" style={{ borderColor: 'var(--border)', color: 'var(--mid)', background: 'var(--panel)' }}>
          Loading campaigns...
        </div>
      )}
      {!err && !loading && campaigns.length === 0 && (
        <div className="error-box" style={{ borderColor: 'var(--border)', color: 'var(--mid)', background: 'var(--panel)' }}>
          No campaigns yet
        </div>
      )}
    </div>
  )
}
