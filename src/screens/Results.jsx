import React, { useState, useRef } from 'react'
import { Back, SecLabel, ScoreRing, TcButton, Pill, HudBtn } from '../components/ui.jsx'
import DeepIntegrationReport from '../components/DeepIntegrationReport.jsx'
import { NativeReportVideo, YouTubeReportVideo } from '../components/ReportVideo.jsx'
import { getYouTubeId } from '../youtube.mjs'
import { checklistSummary } from '../checklistSummary.mjs'

function copyText(text) {
  return navigator.clipboard.writeText(text).catch(() => {})
}

export default function ResultsScreen({ go, SC, result }) {
  const [copied, setCopied] = useState({})
  const videoRef = useRef(null)

  if (!result?.analysis) {
    return (
      <div className="screen">
        <Back onClick={() => go(SC.HOME)} label="New Check" />
        <h2 className="screen-h2">Report</h2>
        <p className="screen-sub">No results to display</p>
      </div>
    )
  }

  const a = result.analysis
  const sp = a.sponsorship_disclosure
  const items = a.checklist || []
  const {score,missing,headline,questionLabel,legacy}=checklistSummary(result)
  const tone = a.tone
  const positives = a.bonus_positives || []
  const negatives = a.negative_mentions || []
  const products = a.products || []
  const combined = a.combined_feedback

  function doCopy(key, text) {
    copyText(text)
    setCopied(p => ({ ...p, [key]: true }))
    setTimeout(() => setCopied(p => ({ ...p, [key]: false })), 2000)
  }

  function seekTo(seconds) {
    if (Number.isFinite(seconds) && seconds >= 0) videoRef.current?.seek(seconds)
  }

  function parseTC(tc) {
    if (tc == null) return null
    if (typeof tc === 'number') return tc
    const parts = String(tc).split(':')
    if (parts.length === 3) return parseInt(parts[0]) * 3600 + parseInt(parts[1]) * 60 + parseFloat(parts[2])
    if (parts.length === 2) return parseInt(parts[0]) * 60 + parseFloat(parts[1])
    if (parts.length === 1) return parseFloat(parts[0])
    return null
  }

  const videoUrl = result.id ? `/api/video/${result.id}` : null
  const youtubeId = !result.source || result.source === 'youtube' ? getYouTubeId(result.url) : null

  return (
    <div className="screen res-screen">
      <div className="res-top">
        <Back onClick={() => go(SC.HOME)} label="New Check" />
        <span className="res-label">REPORT</span>
      </div>
      <Pill kind={result.kind === 'deep-integration' || score == null ? 'ice' : score >= 80 ? 'ok' : 'no'}>{result.campaignName || 'ANALYSIS'}</Pill>

      {youtubeId
        ? <YouTubeReportVideo key={`${result.id}:${youtubeId}`} ref={videoRef} videoId={youtubeId} />
        : videoUrl && <NativeReportVideo key={videoUrl} ref={videoRef} src={videoUrl} />}

      {result.kind === 'deep-integration' ? <DeepIntegrationReport result={result} seekTo={seekTo} parseTC={parseTC} /> : <>
      {sp && (
        <div className={`res-disclosure ${sp.found ? 'is-pass' : 'is-fail'}`}>
          <div className="res-disc-label">
            {sp.found ? '⚖ LEGAL: DISCLOSURE FOUND' : '⚠ LEGAL: NO SPONSORSHIP DISCLOSURE'}
          </div>
          {sp.found ? (
            <div className="res-disc-detail">
              {sp.details}
              {sp.timecode != null && (
                <TcButton tc={parseTC(sp.timecode)} onClick={seekTo} />
              )}
            </div>
          ) : (
            <>
              <p className="res-disc-msg">{sp.details || 'No FTC-required sponsorship disclosure found. This must be added before publishing.'}</p>
              {sp.feedback && (
                <HudBtn kind="ghost" onClick={() => doCopy('sp', sp.feedback)} style={{ width: '100%' }}>
                  {copied.sp ? '✓ COPIED' : 'COPY DISCLOSURE REMINDER'}
                </HudBtn>
              )}
            </>
          )}
        </div>
      )}

      <div className="res-score-row">
        {score != null && <div className="res-ring-wrap">
          <ScoreRing value={score} size={72} />
          <div className="res-ring-val">{score}<span className="res-ring-pct">%</span></div>
        </div>}
        <div className="res-score-info">
          <div className="res-score-main">{headline}</div>
          <div className="res-score-sub">
            {legacy ? 'This report predates separate question and requirement grading. Run a new check for a score.' :
              [score == null ? '' : missing.length ? `${missing.length} requirement(s) need attention.` : 'All scored requirements met.', questionLabel].filter(Boolean).join(' · ')}
          </div>
        </div>
      </div>

      <SecLabel idx="01" title="Checklist" />
      {items.map((item) => {
        const pass = item.status === 'pass'
        const tc = parseTC(item.timecode)
        return (
          <div key={item.id} className="res-check-item">
            <div className="res-check-point">{item.point}</div>
            <div className="res-check-badges">
              <Pill kind={legacy || item.status==='answered' ? 'ice' : pass ? 'ok' : 'no'}>
                {legacy ? 'ARCHIVED EVIDENCE' : item.status==='answered' ? 'ANSWERED' : item.status==='unanswered' ? 'UNANSWERED' : pass ? '✓ PASS' : '✕ MISSING'}
              </Pill>
              {tc != null && <TcButton tc={tc} onClick={seekTo} />}
              {item.confidence && <span className="res-conf">{item.confidence}%</span>}
              {item.required === false && <span className="res-optional">OPTIONAL</span>}
            </div>
            {item.evidence && (
              <div className="res-evidence">{item.evidence}</div>
            )}
            {!pass && item.feedback && (
              <div className="res-fb-box is-fail">
                <p className="res-fb-msg">{item.feedback}</p>
                <HudBtn kind="ghost" onClick={() => doCopy(item.id, item.feedback)} style={{ width: '100%' }}>
                  {copied[item.id] ? '✓ COPIED' : 'COPY FEEDBACK'}
                </HudBtn>
              </div>
            )}
          </div>
        )
      })}

      {tone && (
        <>
          <SecLabel idx="02" title="Tone & Sentiment" />
          <div className="res-tone-card">
            <div className="res-tone-overall">{tone.overall?.toUpperCase()}</div>
            <p className="res-tone-sum">{tone.summary}</p>
            {tone.highlights?.length > 0 && (
              <div className="res-tone-highlights">
                {tone.highlights.map((h, i) => (
                  <div key={i} className="res-tone-hl">{h}</div>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {positives.length > 0 && (
        <>
          <div className="res-sub-label is-ok">+ BONUS POSITIVES</div>
          {positives.map((p, i) => {
            const tc = parseTC(p.timecode)
            return (
              <div key={i} className="res-pos-card">
                <div className="res-pos-text">{p.description}</div>
                {tc != null && <TcButton tc={tc} onClick={seekTo} />}
              </div>
            )
          })}
        </>
      )}

      {negatives.length > 0 && (
        <>
          <div className="res-sub-label is-no">{'⚠'} NEGATIVE PRODUCT MENTIONS</div>
          {negatives.map((n, i) => {
            const tc = parseTC(n.timecode)
            return (
              <div key={i} className="res-neg-card">
                <div className="res-neg-text">{n.description}</div>
                {tc != null && <div style={{ marginBottom: 8 }}><TcButton tc={tc} onClick={seekTo} /></div>}
                {n.severity && <span className={`res-severity res-sev-${n.severity}`}>{String(n.severity).toUpperCase()}</span>}
                {n.feedback && (
                  <HudBtn kind="ghost" onClick={() => doCopy(`neg${i}`, n.feedback)} style={{ width: '100%', marginTop: 8 }}>
                    {copied[`neg${i}`] ? '✓ COPIED' : 'COPY FEEDBACK'}
                  </HudBtn>
                )}
              </div>
            )
          })}
        </>
      )}

      {products.length > 0 && (
        <>
          <SecLabel idx="03" title="Products Mentioned" />
          <div className="res-products">
            {products.map((p, i) => {
              const tc = parseTC(p.timecode)
              return (
                <div key={i} className="res-prod-row">
                  <div className="res-prod-info">
                    <div className="res-prod-name">{p.name}</div>
                    <div className="res-prod-type">{p.type ? p.type.charAt(0).toUpperCase() + p.type.slice(1) : [p.verbal && 'Verbal', p.visual && 'Visual'].filter(Boolean).join(' + ') || '—'}</div>
                  </div>
                  {tc != null && <TcButton tc={tc} onClick={seekTo} />}
                </div>
              )
            })}
          </div>
        </>
      )}

      {combined && (
        <>
          <div className="res-sub-label is-mid">SEND FEEDBACK</div>
          <div className="res-combined">
            <p className="res-combined-msg">{combined}</p>
            <HudBtn kind="primary" onClick={() => doCopy('all', combined)} style={{ width: '100%' }}>
              {copied.all ? '✓ COPIED' : 'COPY ALL FEEDBACK'}
            </HudBtn>
          </div>
        </>
      )}

      {typeof navigator !== 'undefined' && navigator.share && (
        <div className="res-share-wrap">
          <HudBtn kind="ghost" onClick={() => {
            const title = result.campaignName || 'PrePost Report'
            const lines = [`PrePost Report: ${title}`, score == null ? headline : `Score: ${score}% (${headline})`]
            if (questionLabel) lines.push(questionLabel)
            if (missing.length > 0) lines.push(`Missing: ${missing.map(m => m.point).join(', ')}`)
            if (sp && !sp.found) lines.push('⚠ No sponsorship disclosure found')
            if (combined) lines.push('', '--- Feedback ---', combined)
            navigator.share({ title: `PrePost: ${title}`, text: lines.join('\n') }).catch(() => {})
          }} style={{ width: '100%' }}>
            <span className="share-btn-inner">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" style={{ marginRight: 6, verticalAlign: -2 }}>
                <path d="M4 12v8a2 2 0 002 2h12a2 2 0 002-2v-8" />
                <polyline points="16 6 12 2 8 6" />
                <line x1="12" y1="2" x2="12" y2="15" />
              </svg>
              SHARE REPORT
            </span>
          </HudBtn>
        </div>
      )}

      </>}
      <div style={{ height: 30 }} />
    </div>
  )
}
