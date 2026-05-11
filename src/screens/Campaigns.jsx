import React, { useState, useEffect, useRef } from 'react'
import { Back, SecLabel, Pill, HudBtn } from '../components/ui.jsx'
import { getCampaigns, archiveCampaign } from '../api.js'

export default function CampaignsScreen({ go, SC, setCam }) {
  const [campaigns, setCampaigns] = useState([])
  const [err, setErr] = useState(null)
  const [loading, setLoading] = useState(true)
  const [archiving, setArchiving] = useState(null)
  const timerRef = useRef(null)

  useEffect(() => {
    getCampaigns()
      .then(setCampaigns)
      .catch(e => setErr(e.message))
      .finally(() => setLoading(false))
    return () => { if (timerRef.current && timerRef.current !== 'fired') clearTimeout(timerRef.current) }
  }, [])

  function startHold(id) {
    timerRef.current = setTimeout(() => { timerRef.current = 'fired'; setArchiving(id) }, 1000)
  }
  function endHold() {
    if (timerRef.current === 'fired') { timerRef.current = null; return true }
    clearTimeout(timerRef.current)
    timerRef.current = null
    return false
  }

  async function confirmArchive(id) {
    try {
      await archiveCampaign(id)
      setCampaigns(prev => prev.filter(c => c.id !== id))
    } catch (e) {
      setErr(e.message || 'Failed to archive campaign')
    }
    setArchiving(null)
  }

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
        <button key={c.id} className="camp-card"
          onClick={() => { if (endHold() || archiving) return; setCam(c); go(SC.SRC); }}
          onTouchStart={() => startHold(c.id)}
          onTouchEnd={() => endHold()}
          onTouchMove={() => { clearTimeout(timerRef.current); timerRef.current = null }}
          onMouseDown={() => startHold(c.id)}
          onMouseUp={() => endHold()}
        >
          {archiving === c.id ? (
            <div className="camp-card-archive">
              <div className="camp-archive-label">ARCHIVE THIS CAMPAIGN?</div>
              <div className="camp-archive-actions">
                <HudBtn kind="ghost" onClick={(e) => { e.stopPropagation(); confirmArchive(c.id) }}>CONFIRM</HudBtn>
                <HudBtn kind="ghost" onClick={(e) => { e.stopPropagation(); setArchiving(null) }}>CANCEL</HudBtn>
              </div>
            </div>
          ) : (
            <>
              <div className="camp-card-top">
                <span className="camp-name">{c.name}</span>
                <Pill kind="ok">ACTIVE</Pill>
              </div>
              <div className="camp-desc">{c.description || c.name}</div>
              <div className="camp-meta">
                <span>{(c.items || c.checklist || []).length} CHECKPOINTS</span>
              </div>
              <span className="camp-arrow">{'↗'}</span>
            </>
          )}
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
