import React from 'react'
import { Back, Kicker } from '../components/ui.jsx'

export default function SourceScreen({ go, SC, cam }) {
  return (
    <div className="screen">
      <Back onClick={() => go(SC.CAMP)} />
      <Kicker color="var(--ice)">{cam?.name}</Kicker>
      <h2 className="screen-h2">Select Source</h2>
      <p className="screen-sub">Where is the cut?</p>

      <button className="source-card" onClick={() => go(SC.LINK)}>
        <div className="source-icon">{'⌁'}</div>
        <div className="source-body">
          <div className="source-title">PASTE LINK</div>
          <div className="source-desc">YouTube · Drive · Dropbox · direct URL</div>
        </div>
        <span className="source-arrow">{'↗'}</span>
      </button>

      <button className="source-card" onClick={() => go(SC.ROLL)}>
        <div className="source-icon">&#9638;</div>
        <div className="source-body">
          <div className="source-title">CAMERA ROLL</div>
          <div className="source-desc">Upload from device</div>
        </div>
        <span className="source-arrow">{'↗'}</span>
      </button>
    </div>
  )
}
