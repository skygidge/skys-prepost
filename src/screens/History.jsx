import React, { useState, useEffect } from 'react'
import { Back, SecLabel } from '../components/ui.jsx'
import { getHistory } from '../api.js'

export default function HistoryScreen({ go, SC, setResult }) {
  const [history, setHistory] = useState([])
  const [loadErr, setLoadErr] = useState(null)

  useEffect(() => {
    getHistory()
      .then(setHistory)
      .catch(e => setLoadErr(e.message || 'Failed to load history'))
  }, [])

  return (
    <div className="screen">
      <Back onClick={() => go(SC.HOME)} />
      <h2 className="screen-h2">History</h2>
      <p className="screen-sub">Past video checks</p>

      <SecLabel idx="01" title="Recent" />
      {loadErr && <div className="error-box">{loadErr}</div>}
      {!loadErr && history.length === 0 && (
        <div style={{ fontFamily: 'var(--f-mono)', fontSize: 10, letterSpacing: '2px', color: 'var(--muted)', textTransform: 'uppercase', padding: '20px 0' }}>
          No checks yet
        </div>
      )}
      {history.map((h, i) => {
        const cl = h.analysis?.checklist || []
        const passed = cl.filter(c => c.status === 'pass').length
        const score = cl.length ? Math.round((passed / cl.length) * 100) : 0
        const issues = cl.filter(c => c.status !== 'pass').length
        const col = score >= 80 ? 'var(--ok)' : score >= 50 ? 'var(--ice)' : 'var(--no)'
        const date = h.timestamp ? new Date(h.timestamp).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : ''
        return (
          <div key={h.id || i} className="hist-row" onClick={() => { setResult(h); go(SC.RES); }}>
            <div className="hist-num">{String(i + 1).padStart(2, '0')}</div>
            <div className="hist-info">
              <div className="hist-title">{h.url || 'Uploaded video'}</div>
              <div className="hist-meta">
                <span className="hist-camp">{h.campaignName || '—'}</span>
                <span className="meta-sep">{'·'}</span>
                <span>{date}</span>
                <span className="meta-sep">{'·'}</span>
                {issues > 0
                  ? <span style={{ color: 'var(--no)' }}>{issues} ISSUE{issues > 1 ? 'S' : ''}</span>
                  : <span style={{ color: 'var(--ok)' }}>ALL CLEAR</span>}
              </div>
            </div>
            <div className="hist-score" style={{ color: col, textShadow: `0 0 8px ${col}` }}>{score}</div>
          </div>
        )
      })}
    </div>
  )
}
