import React, { useImperativeHandle, useLayoutEffect, useRef, useState } from 'react'
import { fmt, HudBtn } from './ui.jsx'
import { youtubeTimeLink } from '../youtube.mjs'
import { startYouTubePlayer } from '../report-playback.mjs'

const scrollOptions = { behavior: 'smooth', block: 'center' }

export function NativeReportVideo({ ref, src }) {
  const video = useRef(null)
  const [failed, setFailed] = useState(false)
  useImperativeHandle(ref, () => ({
    seek(seconds) {
      if (!video.current) return
      video.current.scrollIntoView(scrollOptions)
      video.current.currentTime = seconds
      video.current.play().catch(() => {})
    },
  }), [])
  if (failed) return null
  return <div className="res-video-wrap">
    <video ref={video} className="res-video" src={src} controls playsInline preload="metadata"
      onError={() => setFailed(true)} />
  </div>
}

export function YouTubeReportVideo({ ref, videoId }) {
  const wrap = useRef(null)
  const host = useRef(null)
  const session = useRef(null)
  const latest = useRef(null)
  const [seconds, setSeconds] = useState(null)
  const [status, setStatus] = useState('loading')
  const [attempt, setAttempt] = useState(0)

  useLayoutEffect(() => {
    // YT replaces its target with an iframe; React owns the stable parent.
    const parent = host.current
    const mount = document.createElement('div')
    parent.replaceChildren(mount)
    setStatus('loading')
    session.current = startYouTubePlayer({ mount, videoId, initialTime: latest.current, onStatus: setStatus })
    return () => {
      session.current.dispose()
      session.current = null
      parent.replaceChildren()
    }
  }, [videoId, attempt])

  useImperativeHandle(ref, () => ({
    seek(value) {
      latest.current = value
      setSeconds(value)
      wrap.current.scrollIntoView(scrollOptions)
      session.current?.seek(value)
    },
  }), [])

  return <section ref={wrap} className="res-video-wrap" aria-label="YouTube video">
    <div ref={host} hidden={status === 'blocked'} style={{ aspectRatio: '16 / 9' }} />
    <div style={{ padding: 12 }}>
      <span role="status">
        {status === 'blocked' ? 'Inline playback unavailable. ' : status === 'loading' ? 'Loading player… ' : ''}
      </span>
      <a style={{ color: 'var(--ice)' }} href={youtubeTimeLink(videoId, seconds)}
        target="_blank" rel="noopener noreferrer">
        Open on YouTube{seconds !== null && ' at ' + fmt(Math.floor(seconds))}
      </a>
      {status === 'blocked' && <HudBtn kind="ghost" onClick={() => setAttempt(n => n + 1)}>Retry player</HudBtn>}
    </div>
  </section>
}
