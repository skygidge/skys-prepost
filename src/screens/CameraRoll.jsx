import React, { useRef, useState } from 'react'
import { Back, HudBtn } from '../components/ui.jsx'

const MAX_SIZE = 3 * 1024 * 1024 * 1024

export default function CameraRollScreen({ go, SC, picked, setPicked }) {
  const fileRef = useRef(null)
  const [sizeErr, setSizeErr] = useState(false)

  const handleFile = (e) => {
    const f = e.target.files?.[0]
    if (!f) return
    if (f.size > MAX_SIZE) {
      setSizeErr(true)
      return
    }
    setSizeErr(false)
    setPicked(f)
  }

  return (
    <div className="screen">
      <Back onClick={() => go(SC.SRC)} />
      <h2 className="screen-h2">Camera Roll</h2>
      <p className="screen-sub">Select a video from your device</p>

      <input ref={fileRef} type="file" accept="video/*" style={{ display: 'none' }}
        onChange={handleFile} />

      <button
        className={`field-drop ${picked ? 'has-file' : ''}`}
        onClick={() => fileRef.current?.click()}
        style={{ marginBottom: 16 }}
      >
        {picked ? (
          <>
            <span className="drop-tick">{'✓'} {picked.name}</span>
            <span className="drop-sub">
              {(picked.size / (1024 * 1024)).toFixed(1)}MB · TAP TO REPLACE
            </span>
          </>
        ) : (
          <>
            <span className="drop-icon">&#9654;</span>
            <span className="drop-main">Tap to select video</span>
            <span className="drop-sub">MP4 · MOV · WEBM</span>
          </>
        )}
      </button>

      {sizeErr && (
        <div className="error-box" style={{ marginTop: 12 }}>
          File exceeds 3 GB limit. Choose a smaller video.
        </div>
      )}

      {picked && (
        <HudBtn kind="primary" style={{ marginTop: 16 }} onClick={() => go(SC.LOAD)}>
          <span className="scan-btn-content">
            <span className="scan-btn-label">RUN SCAN</span>
            <span className="scan-btn-file">"{picked.name.length > 30 ? picked.name.slice(0, 28) + '…' : picked.name}"</span>
          </span>
        </HudBtn>
      )}
    </div>
  )
}
