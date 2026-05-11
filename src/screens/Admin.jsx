import React, { useState, useEffect } from 'react'
import { Back, Kicker, CornerBrackets } from '../components/ui.jsx'

const BASE = '/api'

function StatCard({ label, value, sub }) {
  return (
    <div className="admin-card">
      <CornerBrackets />
      <div className="admin-card-label">{label}</div>
      <div className="admin-card-value">{value}</div>
      {sub && <div className="admin-card-sub">{sub}</div>}
    </div>
  )
}

export default function AdminScreen({ go, SC }) {
  const [status, setStatus] = useState(null)
  const [loading, setLoading] = useState(true)
  const [toggling, setToggling] = useState(false)

  async function fetchStatus() {
    try {
      const res = await fetch(`${BASE}/admin/status`)
      if (res.ok) setStatus(await res.json())
    } catch { /* */ }
    setLoading(false)
  }

  useEffect(() => { fetchStatus() }, [])

  const [toggleErr, setToggleErr] = useState(null)

  async function toggleKillSwitch() {
    if (!status || toggling) return
    setToggling(true)
    setToggleErr(null)
    try {
      const res = await fetch(`${BASE}/admin/toggle`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled: !status.enabled }),
      })
      if (res.ok) {
        const data = await res.json()
        setStatus(s => ({ ...s, enabled: data.enabled }))
      } else {
        setToggleErr('Toggle failed — server returned ' + res.status)
      }
    } catch (e) {
      setToggleErr('Toggle failed — ' + (e.message || 'network error'))
    }
    setToggling(false)
  }

  if (loading) {
    return (
      <div className="screen">
        <Back onClick={() => go(SC.HOME)} label="HOME" />
        <Kicker>SYS {'·'} ADMIN</Kicker>
        <div className="load-step">Loading...</div>
      </div>
    )
  }

  if (!status) {
    return (
      <div className="screen">
        <Back onClick={() => go(SC.HOME)} label="HOME" />
        <Kicker>SYS {'·'} ADMIN</Kicker>
        <div className="error-box">Failed to load status</div>
      </div>
    )
  }

  return (
    <div className="screen admin-screen">
      <Back onClick={() => go(SC.HOME)} label="HOME" />
      <Kicker>SYS {'·'} ADMIN</Kicker>
      <h2 className="screen-h2">System Status</h2>

      <div className="admin-grid">
        <StatCard
          label="PIPELINE"
          value={`${status.pipeline.active} / ${status.pipeline.max}`}
          sub={status.pipeline.queued > 0 ? `${status.pipeline.queued} queued` : 'idle'}
        />
        <StatCard
          label="DISK (TMP)"
          value={status.disk.mb >= 1024 ? `${(status.disk.mb / 1024).toFixed(1)} GB` : `${status.disk.mb} MB`}
          sub={`${status.disk.files} files`}
        />
        <StatCard
          label="HISTORY"
          value={status.historyCount}
          sub="entries"
        />
        <StatCard
          label="STATUS"
          value={status.enabled ? 'ONLINE' : 'OFFLINE'}
          sub={status.enabled ? 'accepting requests' : 'maintenance mode'}
        />
        <StatCard
          label="BUGS"
          value={status.bugCount || 0}
          sub="reports"
        />
      </div>

      <div className="admin-section">
        <div className="sec-label">
          <span className="sec-index">01</span>
          <span className="sec-title">Kill Switch</span>
          <div className="sec-rule" />
        </div>
        <button
          className={`hud-btn ${status.enabled ? 'hud-danger' : 'hud-primary'}`}
          onClick={toggleKillSwitch}
          disabled={toggling}
        >
          <span className="hud-btn-inner">
            {toggling ? 'UPDATING...' : status.enabled ? 'DISABLE APP' : 'ENABLE APP'}
          </span>
        </button>
        {toggleErr && <div className="error-box" style={{ marginTop: 10 }}>{toggleErr}</div>}
      </div>

      <div className="admin-section">
        <div className="sec-label">
          <span className="sec-index">02</span>
          <span className="sec-title">Dependencies</span>
          <div className="sec-rule" />
        </div>
        <div className="admin-deps">
          {Object.entries(status.deps).map(([name, version]) => (
            <div key={name} className="admin-dep-row">
              <span className="admin-dep-name">{name}</span>
              <span className={`admin-dep-ver ${version === 'not found' ? 'is-missing' : ''}`}>
                {version}
              </span>
            </div>
          ))}
        </div>
      </div>

      <button className="admin-refresh" onClick={fetchStatus}>
        {'↻'} REFRESH
      </button>
    </div>
  )
}
