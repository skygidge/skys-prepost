import React, { useState, useEffect, useRef } from 'react'
import { Kicker, ScoreRing, HudBtn } from '../components/ui.jsx'
import { createJob, streamJob } from '../api.js'

const STEP_LABELS = [
  ['Video', 10], ['Frames', 28], ['Transcript', 46], ['Requirements', 58], ['Report', 95],
]

// Retain the creation key across lost POST responses and StrictMode effect replays.
// Once acknowledged, retries only subscribe to the existing job.
export function loadingJob(jobId) {
  let requestId
  return async (payload, signal) => {
    if (!jobId) {
      requestId ??= crypto.randomUUID()
      jobId = await createJob({ ...payload, requestId }, { signal })
    }
    return jobId
  }
}

export default function LoadingScreen({ go, SC, cam, url, uploadId, meta, jobId, setResult }) {
  const [prog, setProg] = useState(0)
  const [step, setStep] = useState('Initializing...')
  const [error, setError] = useState(null)
  const [getJob] = useState(() => loadingJob(jobId))
  const cancelRef = useRef(null)
  const runRef = useRef(0)
  const timerRef = useRef(null)

  function startAnalysis(retryToken) {
    // Cancel any existing analysis before retrying
    if (cancelRef.current) cancelRef.current()
    cancelRef.current = null
    setError(null)
    setProg(0)
    setStep('Initializing...')
    if (jobId || (cam?.id && (uploadId || url))) {
      runJob(retryToken)
    } else {
      setError(new Error('No video source selected'))
    }
  }

  useEffect(() => {
    startAnalysis()

    return () => {
      if (cancelRef.current) cancelRef.current()
      clearTimeout(timerRef.current)
    }
  }, [])

  async function runJob(retryToken) {
    const run = ++runRef.current
    const controller = new AbortController()
    let stream
    cancelRef.current = () => {
      controller.abort()
      stream?.cancel()
      if (runRef.current === run) runRef.current++
    }
    try {
      const id = await getJob(jobId ? null : { campaignId: cam.id, ...(uploadId ? { uploadId } : { url: url.trim() }), ...meta }, controller.signal)
      if (controller.signal.aborted || runRef.current !== run) return
      stream = streamJob(
        id,
        (event) => {
          if (event.step) setStep(event.step)
          if (event.progress != null) setProg(event.progress)
        }, { retryToken }
      )
      const result = await stream
      if (controller.signal.aborted || runRef.current !== run) return
      setProg(100)
      setStep('Complete')
      setResult(result)
      timerRef.current = setTimeout(() => go(SC.RES), 400)
    } catch (err) {
      if (controller.signal.aborted || runRef.current !== run || err.message === 'Cancelled') return
      if (err.code==='OUT_OF_CREDITS') go(SC.CREDITS)
      else setError(err)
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
            <div className="load-error-title">{error.retryToken ? 'ANALYSIS FAILED' : 'UNABLE TO CONNECT'}</div>
            <p className="load-error-msg">{error.message}</p>
            <div className="load-error-actions">
              <HudBtn kind="primary" onClick={() => startAnalysis(error.retryToken)}>
                {error.retryToken ? 'RETRY ANALYSIS' : 'RECONNECT'}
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
            <a className="load-newsletter" href="https://arashivision.feishu.cn/wiki/PMxvwUl7miRpi3kkMWJcVhJin9b" target="_blank" rel="noopener noreferrer">
              <span className="load-nl-name" lang="en">READ SKY'S NEWSLETTER</span>
              <span className="load-nl-zh" lang="zh-Hans">阅读 Sky 的通讯</span>
            </a>
          </>
        )}

        <div className="load-rail">
          {STEP_LABELS.map(([label, threshold], i) => {
            const active = prog >= threshold
            return (
              <div key={i} className={`rail-step ${active ? 'is-on' : ''}`}>
                <span className="rail-dot" />
                <span className="rail-label">{String(i + 1).padStart(2, '0')} {label}</span>
              </div>
            )
          })}
        </div>
        {!error && <HudBtn kind="ghost" onClick={() => { cancelRef.current?.(); clearTimeout(timerRef.current); go(jobId ? SC.HOME : uploadId ? SC.ROLL : SC.LINK) }}>CANCEL SCAN</HudBtn>}
      </div>
    </div>
  )
}
