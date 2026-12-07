import React, { useMemo } from 'react'
import { Back, HudBtn, Kicker } from '../components/ui.jsx'
import VideoMeta from '../components/VideoMeta.jsx'

function isValidUrl(str) {
  if (!str.trim()) return false
  try {
    const u = new URL(str)
    return u.protocol === 'http:' || u.protocol === 'https:'
  } catch {
    return false
  }
}

export default function LinkInputScreen({ go, SC, url, setUrl, meta, setMeta }) {
  const valid = useMemo(() => isValidUrl(url), [url])
  const showError = url.trim().length > 0 && !valid

  return (
    <div className="screen">
      <Back onClick={() => go(SC.SRC)} />
      <h2 className="screen-h2">Paste Link</h2>
      <p className="screen-sub">Direct URL or share link</p>

      <div className="link-field">
        <span className="link-prefix">URL {'⌁'}</span>
        <input className="link-input" type="url" placeholder="https://..."
          value={url} onChange={e => setUrl(e.target.value)} />
      </div>
      {showError && <div className="link-error">Enter a valid URL starting with http:// or https://</div>}
      <VideoMeta meta={meta} setMeta={setMeta} />

      <HudBtn disabled={!valid} kind="primary" style={{ marginTop: 18 }}
        onClick={() => go(SC.LOAD)}>ANALYZE</HudBtn>

      <div className="link-hints">
        <Kicker color="var(--muted)" mb={10}>SUPPORTED</Kicker>
        <div className="hint-grid">
          {['YouTube', 'Google Drive', 'Dropbox', 'Direct .mp4', 'Direct .mov', 'Any URL'].map(h => (
            <div key={h} className="hint-chip">{h}</div>
          ))}
        </div>
      </div>
    </div>
  )
}
