import React, { useState, useEffect, useRef } from 'react'
import { Kicker, ScoreRing, HudBtn } from '../components/ui.jsx'
import { analyzeSSE, analyzeUpload } from '../api.js'

const STEP_LABELS = [
  'Downloading', 'Frames', 'Transcript', 'Disclosure',
  'Checklist', 'Tone', 'Products', 'Report',
]

export default function LoadingScreen({ go, SC, cam, url, picked, setResult }) {
  const [prog, setProg] = useState(0)
  const [step, setStep] = useState('Initializing...')
  const [error, setError] = useState(null)
  const started = useRef(false)
  const cancelRef = useRef(null)

  useEffect(() => {
    if (started.current) return
    started.current = true

    if (picked) {
      runUpload()
    } else if (url) {
      runSSE()
    } else {
      setError('No video source selected')
    }

    return () => {
      if (cancelRef.current) cancelRef.current()
    }
  }, [])

  async function runSSE() {
    try {
      const promise = analyzeSSE(
        { url, campaignId: cam.id },
        (event) => {
          if (event.step) setStep(event.step)
          if (event.progress != null) setProg(event.progress)
        }
      )
      cancelRef.current = promise.cancel
      const result = await promise
      setProg(100)
      setStep('Complete')
      setResult(result)
      setTimeout(() => go(SC.RES), 400)
    } catch (err) {
      if (err.message === 'Cancelled') return
      setError(err.message)
    }
  }

  async function runUpload() {
    try {
      const promise = analyzeUpload(
        picked, cam.id,
        (event) => {
          if (event.step) setStep(event.step)
          if (event.progress != null) setProg(event.progress)
        }
      )
      cancelRef.current = promise.cancel
      const result = await promise
      setProg(100)
      setStep('Complete')
      setResult(result)
      setTimeout(() => go(SC.RES), 400)
    } catch (err) {
      if (err.name === 'AbortError') return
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
          <div style={{ width: '100%', textAlign: 'center' }}>
            <div className="error-box" style={{ width: '100%', marginBottom: 14 }}>
              {error}
            </div>
            <HudBtn kind="ghost" onClick={() => go(SC.HOME)}>BACK TO HOME</HudBtn>
          </div>
        ) : (
          <>
            <div className="load-meta">
              USUALLY 10-30 SECONDS · <span className="load-blink">{'●'}</span> LIVE
            </div>
            <div className="load-note">Results save to History — you can leave this screen</div>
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
      </div>
    </div>
  )
}
