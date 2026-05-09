import React from 'react'
import { Back, HudBtn, Kicker } from '../components/ui.jsx'

export default function LinkInputScreen({ go, SC, url, setUrl }) {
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

      <HudBtn disabled={!url.trim()} kind="primary" style={{ marginTop: 18 }}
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
