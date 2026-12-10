import React, { useState } from 'react'
import { SecLabel, TcButton, Pill, HudBtn, CornerBrackets } from './ui.jsx'

export default function DeepIntegrationReport({ result, seekTo, parseTC = value => Number(value) }) {
  const [copied, setCopied] = useState(false)
  const [copyError, setCopyError] = useState(false)
  const analysis = result.analysis || {}
  const disclosure = analysis.sponsorship_disclosure
  const feedback = analysis.summary_feedback || analysis.combined_feedback
  const disclosureTime = parseTC(disclosure?.timecode_seconds ?? disclosure?.timecode)

  async function copyFeedback() {
    try {
      await navigator.clipboard.writeText(feedback)
      setCopied(true)
      setCopyError(false)
      setTimeout(() => setCopied(false), 2000)
    } catch { setCopyError(true) }
  }

  return <div className="deep-report">
    <SecLabel idx="01" title="Deep Integration · 8 Answers" />
    {(result.answers || []).map(row => {
      const certainty = Math.max(0, Math.min(100, Math.round(Number(row.certainty) || 0)))
      const yesNo = row.status === 'yes' || row.status === 'no'
      return <section className="deep-answer" key={row.n} aria-label={`Answer ${row.n}`}>
        <CornerBrackets />
        <div className="deep-question"><span className="deep-number">{String(row.n).padStart(2, '0')}</span>{row.question}</div>
        <div className="deep-answer-value">{row.answer}</div>
        <div className="res-check-badges">
          <Pill kind={row.status === 'yes' ? 'ok' : row.status === 'no' || row.status === 'missing' ? 'no' : 'ice'}>
            {row.status === 'manual' ? 'Visual estimate — verify manually' : yesNo ? row.status.toUpperCase() : '—'}
          </Pill>
          {(row.timecodes || []).map((value, i) => {
            const seconds = parseTC(value)
            return Number.isFinite(seconds) && seconds >= 0 ? <TcButton key={i} tc={seconds} onClick={seekTo} /> : null
          })}
        </div>
        {row.quote && <blockquote className="deep-quote">“{row.quote}”</blockquote>}
        {row.n === 8 && <div className="deep-meta-label">DESCRIPTION</div>}
        {row.detail && <div className="deep-detail">{row.detail}</div>}
        {row.n === 7 && row.certainty != null && <div className="deep-certainty">
          <div className="deep-certainty-label">MODEL CONFIDENCE {certainty}%</div>
          <div className="upload-track" role="progressbar" aria-label="Model confidence in A1 visual estimate"
            aria-valuemin={0} aria-valuemax={100} aria-valuenow={certainty}>
            <div style={{ width: `${certainty}%` }} />
          </div>
        </div>}
      </section>
    })}
    {disclosure && <>
      <SecLabel idx="02" title="Sponsorship Disclosure" />
      <div className={`res-disclosure ${disclosure.found ? 'is-pass' : 'is-fail'}`}>
        <div className="res-disc-label">{disclosure.found ? 'LEGAL: DISCLOSURE FOUND' : 'LEGAL: NO SPONSORSHIP DISCLOSURE'}</div>
        <div className="res-disc-detail">{disclosure.details || 'No FTC-required disclosure found. Add one before publishing.'}</div>
        {disclosure.found && Number.isFinite(disclosureTime) && disclosureTime >= 0 && <TcButton tc={disclosureTime} onClick={seekTo} />}
      </div>
    </>}
    {feedback && <>
      <SecLabel idx="03" title="Creator Feedback" />
      <div className="res-combined">
        <p className="res-combined-msg">{feedback}</p>
        <HudBtn kind="primary" onClick={copyFeedback} style={{ width: '100%' }}>{copied ? 'COPIED' : 'COPY ALL FEEDBACK'}</HudBtn>
        {copyError && <p role="alert" className="deep-detail">Could not copy. Select the feedback text and copy it manually.</p>}
      </div>
    </>}
  </div>
}
