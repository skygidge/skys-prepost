import React, { useState, useEffect } from 'react'
import { Back, Kicker, CornerBrackets } from '../components/ui.jsx'

const BASE = '/api'

function StatCard({ label, value, sub, accent }) {
  return (
    <div className={`admin-card${accent ? ` accent-${accent}` : ''}`}>
      <CornerBrackets />
      <div className="admin-card-label">{label}</div>
      <div className="admin-card-value">{value}</div>
      {sub && <div className="admin-card-sub">{sub}</div>}
    </div>
  )
}

function formatBytes(bytes) {
  if (bytes >= 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`
  if (bytes >= 1024 * 1024) return `${Math.round(bytes / (1024 * 1024))} MB`
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`
  return `${bytes} B`
}

function formatTokens(n) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`
  return String(n)
}

function timeAgo(iso) {
  const ms = Date.now() - new Date(iso).getTime()
  const mins = Math.floor(ms / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  const days = Math.floor(hrs / 24)
  return `${days}d ago`
}

export default function AdminScreen({ go, SC }) {
  const [status, setStatus] = useState(null)
  const [media, setMedia] = useState([])
  const [loading, setLoading] = useState(true)
  const [toggling, setToggling] = useState(false)
  const [expandedMedia, setExpandedMedia] = useState(null)
  const [mediaFrames, setMediaFrames] = useState({})

  async function fetchStatus() {
    try {
      const res = await fetch(`${BASE}/admin/status`)
      if (res.ok) setStatus(await res.json())
    } catch { /* */ }
    setLoading(false)
  }

  async function fetchMedia() {
    try {
      const res = await fetch(`${BASE}/admin/media`)
      if (res.ok) setMedia(await res.json())
    } catch { /* */ }
  }

  useEffect(() => {
    fetchStatus()
    fetchMedia()
  }, [])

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

  function handleRefresh() {
    fetchStatus()
    fetchMedia()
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

  const usage = status.apiUsage || {}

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

      {/* Kill Switch */}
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

      {/* Dependencies */}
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

      {/* API Usage */}
      <div className="admin-section">
        <div className="sec-label">
          <span className="sec-index">03</span>
          <span className="sec-title">API Usage</span>
          <div className="sec-rule" />
        </div>
        <div className="admin-grid">
          <StatCard
            label="TOTAL COST"
            value={`$${(usage.totalCostUsd || 0).toFixed(2)}`}
            sub={`${usage.totalCalls || 0} calls`}
            accent="gold"
          />
          <StatCard
            label="LAST 7 DAYS"
            value={`$${(usage.last7Days?.costUsd || 0).toFixed(2)}`}
            sub={`${usage.last7Days?.calls || 0} calls`}
          />
          <StatCard
            label="INPUT TOKENS"
            value={formatTokens(usage.totalInputTokens || 0)}
            sub="total"
          />
          <StatCard
            label="OUTPUT TOKENS"
            value={formatTokens(usage.totalOutputTokens || 0)}
            sub="total"
          />
        </div>
        {usage.lastCall && (
          <div className="admin-usage-meta">
            Last API call: {timeAgo(usage.lastCall)}
          </div>
        )}
      </div>

      {/* Media Browser */}
      <div className="admin-section">
        <div className="sec-label">
          <span className="sec-index">04</span>
          <span className="sec-title">Recent Uploads</span>
          <div className="sec-rule" />
        </div>
        {media.length === 0 ? (
          <div className="admin-empty">No uploads in the last 7 days</div>
        ) : (
          <div className="media-list">
            {media.map(item => (
              <div key={item.id} className="media-item">
                <button
                  className={`media-row${expandedMedia === item.id ? ' is-expanded' : ''}`}
                  onClick={() => setExpandedMedia(expandedMedia === item.id ? null : item.id)}
                >
                  <div className="media-thumb">
                    {item.firstFrame ? (
                      <img src={item.firstFrame} alt="" className="media-thumb-img" />
                    ) : (
                      <div className="media-thumb-empty">{'▶'}</div>
                    )}
                  </div>
                  <div className="media-info">
                    <div className="media-id">{item.id.slice(0, 8)}</div>
                    <div className="media-meta">
                      {item.videoSize > 0 && <span>{formatBytes(item.videoSize)}</span>}
                      {item.frameCount > 0 && <span>{item.frameCount} frames</span>}
                      <span>{timeAgo(item.created)}</span>
                    </div>
                  </div>
                  <div className={`media-expiry${item.expiresIn === 'expired' ? ' is-expired' : ''}`}>
                    {item.expiresIn}
                  </div>
                </button>
                {expandedMedia === item.id && (
                  <div className="media-expanded">
                    {item.videoSize > 0 && (
                      <video
                        className="media-video"
                        src={`${BASE}/admin/media/${item.id}/video`}
                        controls
                        preload="metadata"
                      />
                    )}
                    {item.frameCount > 0 && (
                      <div className="media-frames-label">
                        {item.frameCount} extracted frames
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <button className="admin-refresh" onClick={handleRefresh}>
        {'↻'} REFRESH
      </button>
    </div>
  )
}
