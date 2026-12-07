import React, { useState, useEffect } from 'react'
import { Back, SecLabel, Pill, HudBtn, Kicker, CornerBrackets } from '../components/ui.jsx'
import { getCampaigns } from '../api.js'

function CampaignPreviewOverlay({ campaign, onClose }) {
  const items = campaign.items || campaign.checklist || []
  const required = items.filter(i => i.required)
  const optional = items.filter(i => !i.required)

  return (
    <div className="camp-preview-overlay" onClick={onClose}>
      <div className="camp-preview-card" onClick={e => e.stopPropagation()}>
        <CornerBrackets />
        <Kicker color="var(--mid)">SYS {'·'} BRIEF PREVIEW</Kicker>
        <div className="camp-preview-name">{campaign.name}</div>
        {campaign.description && (
          <div className="camp-preview-desc">{campaign.description}</div>
        )}
        <div className="camp-preview-summary">
          {required.length} REQUIRED {'·'} {optional.length} OPTIONAL
        </div>
        <SecLabel idx="01" title="Checklist" />
        <div className="camp-preview-list">
          {items.length === 0 ? (
            <div className="camp-preview-empty">No checklist items</div>
          ) : items.map((item, idx) => (
            <div key={item.id || idx} className="camp-preview-item">
              <div className="camp-preview-item-top">
                <span className="camp-preview-point">{item.point}</span>
                <Pill kind={item.required ? 'no' : 'ok'}>
                  {item.required ? 'REQUIRED' : 'OPTIONAL'}
                </Pill>
              </div>
              {item.suggested_placement && (
                <div className="camp-preview-placement">
                  {'⏱'} {item.suggested_placement}
                </div>
              )}
            </div>
          ))}
        </div>
        <div className="camp-preview-foot">TAP ANYWHERE TO CLOSE</div>
      </div>
    </div>
  )
}

export default function CampaignsScreen({ go, SC, cam, setCam, uploadMode }) {
  const [campaigns, setCampaigns] = useState([])
  const [selectedId, setSelectedId] = useState(cam?.id || '')
  const [err, setErr] = useState(null)
  const [loading, setLoading] = useState(true)
  const [preview, setPreview] = useState(null)

  useEffect(() => {
    let active = true
    getCampaigns().then(items => {
      if (!active) return
      const list = items.filter(c => !c.archived).sort((a, b) =>
        Number(b.kind === 'deep-integration') - Number(a.kind === 'deep-integration') ||
        Number(!!b.pinned) - Number(!!a.pinned) || a.name.localeCompare(b.name))
      setCampaigns(list)
      setSelectedId(id => list.some(c => c.id === id) ? id : list[0]?.id || '')
    }).catch(e => { if (active) setErr(e.message) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  const selected = campaigns.find(c => c.id === selectedId)
  return (
    <div className="screen">
      <Back onClick={() => go(SC.HOME)} />
      <h2 className="screen-h2">Requirements</h2>
      <p className="screen-sub">Choose the requirements for your video check</p>
      {err && <div className="error-box" role="alert">{err}</div>}
      {loading ? <p className="screen-sub">Loading requirements…</p> : <>
        <label className="field-label" htmlFor="requirements">REQUIREMENTS</label>
        <select id="requirements" className="field-input requirements-select" value={selectedId}
          onChange={e => {
            if (e.target.value === '__upload_other__') { go(SC.NEW); return }
            setSelectedId(e.target.value)
          }}>
          {!campaigns.length && <option value="">No requirements yet</option>}
          {campaigns.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          <option value="__upload_other__">＋ Upload other requirements…</option>
        </select>
        {selected && <div className="requirements-preview">
          <div className="camp-desc">{selected.description || selected.name}</div>
          <button className="camp-preview-btn" onClick={() => setPreview(selected)} aria-label="Preview requirements">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
              <circle cx="12" cy="12" r="3" />
            </svg>
          </button>
        </div>}
        <HudBtn kind="primary" disabled={!selected} style={{ marginTop: 24 }}
          onClick={() => { setCam(selected); go(uploadMode ? SC.ROLL : SC.SRC) }}>CONTINUE</HudBtn>
      </>}
      {preview && <CampaignPreviewOverlay campaign={preview} onClose={() => setPreview(null)} />}
    </div>
  )
}
