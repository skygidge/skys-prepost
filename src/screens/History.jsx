import React, { useState, useEffect } from 'react'
import { Back, SecLabel } from '../components/ui.jsx'
import { getHistory } from '../api.js'
import { checklistSummary } from '../checklistSummary.mjs'

export function summarizeHistory(result) {
  if (result.kind === 'deep-integration') {
    if (result.rulesVersion === 2 || result.rulesVersion === 3) {
      const manualA1=result.rulesVersion===3
      const rows=new Map((result.answers || []).map(a=>[a.n,a]))
      const checks=[
        [1,2].every(n=>rows.get(n)?.status==='info' && rows.get(n)?.timecodes?.length),
        ...(manualA1?[5,6]:[5,6,7]).map(n=>rows.get(n)?.status==='yes'),
        result.analysis?.sponsorship_disclosure?.found===true,
      ]
      const passed=checks.filter(Boolean).length, issues=checks.length-passed
      if(manualA1) return {score:Math.round(100*passed/checks.length),issues,label:`${passed}/${checks.length} AUTO PASSED · A1 MANUAL REVIEW`}
      return {score:Math.round(100*passed/checks.length),issues,label:issues?issues+' NEED ATTENTION':'NO FLAGGED ISSUES'}
    }
    const verdicts = (result.answers || []).filter(a => ['yes', 'no', 'missing'].includes(a.status))
    const passed = verdicts.filter(a => a.status === 'yes').length
    const issues = verdicts.length - passed
    return {
      score: verdicts.length ? Math.round(passed / verdicts.length * 100) : null,
      issues,
      label: issues ? `${issues} NEED ATTENTION` : verdicts.length ? 'NO FLAGGED ISSUES' : 'NO VERDICTS',
    }
  }
  const {score, issues, historyLabel:label}=checklistSummary(result)
  return {score,issues,label}
}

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
        const { score, issues, label } = summarizeHistory(h)
        const col = score == null ? 'var(--mid)' : score >= 80 ? 'var(--ok)' : score >= 50 ? 'var(--ice)' : 'var(--no)'
        const date = h.timestamp ? new Date(h.timestamp).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : ''
        return (
          <div key={h.id || i} className="hist-row" onClick={() => { setResult(h); go(SC.RES); }}>
            <div className="hist-num">{String(i + 1).padStart(2, '0')}</div>
            <div className="hist-info">
              <div className="hist-title">{h.meta?.title || h.url || 'Uploaded video'}</div>
              <div className="hist-meta">
                <span className="hist-camp">{h.campaignName || '—'}</span>
                <span className="meta-sep">{'·'}</span>
                <span>{date}</span>
                <span className="meta-sep">{'·'}</span>
                <span style={{ color: issues ? 'var(--no)' : score == null ? 'var(--mid)' : 'var(--ok)' }}>{label}</span>
              </div>
            </div>
            <div className="hist-score" style={{ color: col, textShadow: `0 0 8px ${col}` }}>{score ?? '—'}</div>
          </div>
        )
      })}
    </div>
  )
}
