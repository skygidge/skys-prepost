import React, { useState, useEffect, useRef } from 'react'
import { Kicker, ScoreRing, HudBtn } from '../components/ui.jsx'
import { createJob, streamJob } from '../api.js'

const STEP_LABELS = [
  'Downloading', 'Frames', 'Transcript', 'Disclosure',
  'Checklist', 'Tone', 'Products', 'Report',
]

export default function LoadingScreen({ go, SC, cam, url, uploadId, meta, setResult }) {
  const [prog, setProg] = useState(0)
  const [step, setStep] = useState('Initializing...')
  const [error, setError] = useState(null)
  const [retrying, setRetrying] = useState(false)
  const cancelRef = useRef(null)
  const runRef = useRef(0)
  const timerRef = useRef(null)

  function startAnalysis() {
    // Cancel any existing analysis before retrying
    if (cancelRef.current) cancelRef.current()
    cancelRef.current = null
    setError(null)
    setProg(0)
    setStep('Initializing...')
    if (cam?.id && (uploadId || url)) {
      runJob()
    } else {
      setError('No video source selected')
    }
  }

  useEffect(() => {
    startAnalysis()

    return () => {
      if (cancelRef.current) cancelRef.current()
      clearTimeout(timerRef.current)
    }
  }, [])

  async function runJob() {
    const run = ++runRef.current
    const controller = new AbortController()
    let stream
    cancelRef.current = () => {
      controller.abort()
      stream?.cancel()
      if (runRef.current === run) runRef.current++
    }
    try {
      const jobId = await createJob({ campaignId: cam.id, ...(uploadId ? { uploadId } : { url: url.trim() }), ...meta }, { signal: controller.signal })
      if (controller.signal.aborted || runRef.current !== run) return
      stream = streamJob(
        jobId,
        (event) => {
          if (event.step) setStep(event.step)
          if (event.progress != null) setProg(event.progress)
        }
      )
      const result = await stream
      if (controller.signal.aborted || runRef.current !== run) return
      setProg(100)
      setStep('Complete')
      setResult(result)
      timerRef.current = setTimeout(() => go(SC.RES), 400)
    } catch (err) {
      if (controller.signal.aborted || runRef.current !== run || err.message === 'Cancelled') return
      setError(err.message)
    }
  }

  return (
    <div className="screen load-screen">
      <div className="load-stack">
        <Kicker color="var(--mid)">SYS · ANALYSIS</Kicker>
        <div className="load-ring">
          <ScoreRing value={prog} size={140} />
          <div className="load-pct">{prog}<span className="load-pct-sm">%</span></div>
        </div>
        <div className="load-step">{step}</div>

        {error ? (
          <div className="load-error">
            <div className="load-error-icon">{'!'}</div>
            <div className="load-error-title">ANALYSIS FAILED</div>
            <p className="load-error-msg">{error}</p>
            <div className="load-error-actions">
              <HudBtn kind="primary" onClick={() => { setRetrying(true); startAnalysis(); setTimeout(() => setRetrying(false), 500) }}>
                {retrying ? 'RETRYING...' : 'TRY AGAIN'}
              </HudBtn>
              <HudBtn kind="ghost" onClick={() => go(SC.HOME)}>BACK TO HOME</HudBtn>
            </div>
          </div>
        ) : (
          <>
            <div className="load-meta">
              ANALYSIS MAY TAKE SEVERAL MINUTES · <span className="load-blink">{'●'}</span> LIVE
            </div>
            <div className="load-note">You can leave this app while scanning — results save to History automatically.</div>
            <div className="load-read-prompt">Bored? Read this while you wait</div>
            <a className="load-newsletter" href="https://arashivision.feishu.cn/wiki/PMxvwUl7miRpi3kkMWJcVhJin9b" target="_blank" rel="noopener noreferrer">
              <span className="load-nl-name">The Prompt Response</span>
              <span className="load-nl-zh">AI速写</span>
            </a>
          </>
        )}

        <div className="load-rail">
          {STEP_LABELS.map((label, i) => {
            const threshold = (i + 1) * 12
            const active = prog >= threshold
            return (
              <div key={i} className={`rail-step ${active ? 'is-on' : ''}`}>
                <span className="rail-dot" />
                <span className="rail-label">{String(i + 1).padStart(2, '0')} {label}</span>
              </div>
            )
          })}
        </div>
        {!error && <HudBtn kind="ghost" onClick={() => { cancelRef.current?.(); go(uploadId ? SC.ROLL : SC.LINK) }}>CANCEL SCAN</HudBtn>}
      </div>
    </div>
  )
}
