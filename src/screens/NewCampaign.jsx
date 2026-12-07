import React, { useState, useRef } from 'react'
import { Back, HudBtn } from '../components/ui.jsx'
import { createCampaign } from '../api.js'

export default function NewCampaignScreen({ go, SC, setToast, setCam }) {
  const [name, setName] = useState('')
  const [brief, setBrief] = useState('')
  const [file, setFile] = useState(null)
  const [loading, setLoading] = useState(false)
  const fileRef = useRef(null)

  const ready = name.trim() && (brief.trim() || file) && !loading

  const handleSubmit = async () => {
    setLoading(true)
    try {
      const created = await createCampaign({ name: name.trim(), brief: brief.trim(), file })
      setCam(created)
      setToast('CAMPAIGN CREATED')
      go(SC.CAMP)
    } catch (err) {
      setToast(`ERROR: ${err.message}`)
      setTimeout(() => setToast(null), 3000)
    } finally {
      setLoading(false)
    }
  }

  const handleFile = (e) => {
    const f = e.target.files?.[0]
    if (!f) return
    if (f.size > 500 * 1024 * 1024) {
      setToast('ERROR: File exceeds 500 MB limit')
      setTimeout(() => setToast(null), 3000)
      return
    }
    setFile(f)
  }

  return (
    <div className="screen">
      <Back onClick={() => go(SC.CAMP)} />
      <h2 className="screen-h2">Upload Other Requirements</h2>
      <p className="screen-sub">Upload a brief or type your own requirements</p>

      <label className="field-label">CAMPAIGN NAME</label>
      <input className="field-input" type="text" placeholder="e.g. Flow Pro Winter Launch"
        value={name} onChange={e => setName(e.target.value)} />

      <label className="field-label">UPLOAD BRIEF — OPTIONAL</label>
      <input ref={fileRef} type="file" accept=".txt,.md" style={{ display: 'none' }}
        onChange={handleFile} />
      <button
        className={`field-drop ${file ? 'has-file' : ''}`}
        onClick={() => fileRef.current?.click()}
      >
        {file ? (
          <>
            <span className="drop-tick">{'✓'} {file.name}</span>
            <span className="drop-sub">TAP TO REPLACE</span>
          </>
        ) : (
          <>
            <span className="drop-icon">{'⊕'}</span>
            <span className="drop-main">Tap to upload TXT · MD</span>
          </>
        )}
      </button>

      <label className="field-label">OR PASTE / TYPE REQUIREMENTS</label>
      <textarea className="field-input field-textarea" rows={5}
        placeholder={'Paste the full marketing brief here, or type rules.\n\nE.g.\n- Camera in snow\n- Says "waterproof" once\n- Discount code WINTER25 on screen'}
        value={brief} onChange={e => setBrief(e.target.value)} />

      <HudBtn disabled={!ready} kind="primary" style={{ marginTop: 18 }}
        onClick={handleSubmit}>
        {loading ? 'CREATING...' : 'CREATE CAMPAIGN'}
      </HudBtn>
      <p className="form-foot">Claude parses your brief into a checklist you can review and edit.</p>
    </div>
  )
}
