import React from 'react'

export default function VideoMeta({ meta, setMeta }) {
  return <div className="video-meta">
    <label className="field-label" htmlFor="video-title">TITLE</label>
    <input id="video-title" className="field-input" maxLength={300} placeholder="Video title (optional)"
      value={meta.title} onChange={e => setMeta(m => ({ ...m, title: e.target.value }))} />
    <label className="field-label" htmlFor="video-description">DESCRIPTION</label>
    <textarea id="video-description" className="field-input field-textarea" rows={4} maxLength={5000}
      placeholder="Video description (optional)" value={meta.description}
      onChange={e => setMeta(m => ({ ...m, description: e.target.value }))} />
  </div>
}
