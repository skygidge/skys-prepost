import React, { useRef, useState, useEffect } from 'react'
import { Back, HudBtn } from '../components/ui.jsx'
import VideoMeta from '../components/VideoMeta.jsx'
import { uploadInChunks } from '../api.js'

const MAX_SIZE = 3 * 1024 ** 3

export function isYouTubeUrl(value) {
  try {
    const u=new URL(value.trim())
    if (!['http:','https:'].includes(u.protocol) || u.username || u.password) return false
    if (['youtu.be','www.youtu.be'].includes(u.hostname)) return u.pathname.split('/').filter(Boolean).length===1
    if (!['youtube.com','www.youtube.com','m.youtube.com'].includes(u.hostname)) return false
    return (u.pathname==='/watch' && !!u.searchParams.get('v')) || /^\/(shorts|live|embed)\/[^/]+\/?$/.test(u.pathname)
  } catch { return false }
}

export default function CameraRollScreen({ go, SC, picked, setPicked, uploadId, setUploadId, uploadState, setUploadState, meta, setMeta, uploadMode, url = '', setUrl }) {
  const fileRef = useRef(null)
  const controller = useRef(null)
  const [dragging, setDragging] = useState(false)
  const [sizeErr, setSizeErr] = useState('')
  useEffect(() => () => {
    controller.current?.abort()
    setUploadState(s => s.status === 'uploading' ? { ...s, status: 'cancelled' } : s)
  }, [])

  async function handleFile(file) {
    if (!file) return
    if (file.size > MAX_SIZE || !file.size) {
      setSizeErr(file.size ? 'File exceeds 3 GB limit. Choose a smaller video.' : 'Video file is empty.')
      return
    }
    controller.current?.abort()
    setUrl?.('')
    const active = new AbortController()
    controller.current = active
    setSizeErr('')
    setPicked(file)
    setUploadId(null)
    setUploadState({ status: 'uploading', progress: 0, error: null })
    try {
      const id = await uploadInChunks(file, { signal: active.signal, onProgress: progress => {
        if (!active.signal.aborted) setUploadState({ status: 'uploading', progress, error: null })
      } })
      if (active.signal.aborted) return
      setUploadId(id)
      setUploadState({ status: 'complete', progress: 1, error: null })
    } catch (error) {
      if (active.signal.aborted) return
      setUploadState(s => ({ ...s, status: 'error', error: error.message }))
    }
  }

  function cancelUpload() {
    controller.current?.abort()
    setUploadId(null)
    setUploadState(s => ({ ...s, status: 'cancelled', error: null }))
  }
  const progress = Math.round(uploadState.progress * 100)
  const uploading = uploadState.status === 'uploading'
  const hasLink = !!url.trim()
  const validLink = isYouTubeUrl(url)
  const ready = hasLink ? validLink : uploadState.status === 'complete' && !!uploadId
  function changeLink(value) {
    controller.current?.abort()
    setPicked(null)
    setUploadId(null)
    setUploadState({status:'idle',progress:0,error:null})
    setSizeErr('')
    setUrl(value)
  }
  return (
    <div className="screen">
      <Back onClick={() => go(uploadMode ? SC.CAMP : SC.SRC)} />
      <h2 className="screen-h2">Upload Video</h2>
      <p className="screen-sub">Choose a video or drag and drop · Up to 3 GB</p>
      <input ref={fileRef} type="file" accept="video/*" style={{ display: 'none' }}
        onChange={e => { handleFile(e.target.files?.[0]); e.target.value = '' }} />
      <button className={`field-drop ${picked ? 'has-file' : ''} ${dragging ? 'is-dragging' : ''}`}
        onClick={() => fileRef.current?.click()}
        onDragOver={e => { e.preventDefault(); setDragging(true) }}
        onDragLeave={() => setDragging(false)}
        onDrop={e => { e.preventDefault(); setDragging(false); handleFile(e.dataTransfer.files?.[0]) }}>
        <span className="drop-main">{picked ? picked.name : 'Tap to select or drop video'}</span>
        <span className="drop-sub">{picked ? 'TAP TO REPLACE' : 'MP4 · MOV · WEBM'}</span>
        {picked && <div className="upload-progress" role="status" aria-live="polite">
          <span>{uploading ? `UPLOADING ${progress}%` : ready ? 'UPLOAD COMPLETE' : uploadState.status === 'cancelled' ? 'UPLOAD CANCELLED' : 'UPLOAD NOT COMPLETE'} · {Math.round(picked.size * uploadState.progress / 1024 ** 2)}/{Math.round(picked.size / 1024 ** 2)} MB</span>
          <div className="upload-track"><div style={{ width: `${progress}%` }} /></div>
          {uploading && progress === 100 && <span>FINALIZING UPLOAD…</span>}
        </div>}
      </button>
      {sizeErr && <div className="error-box" role="alert">{sizeErr}</div>}
      {uploadState.error && <div className="error-box" role="alert">{uploadState.error}</div>}
      <div style={{marginTop:24}}>
        <label className="field-label" htmlFor="upload-youtube-url">Or paste a YouTube link</label>
        <input id="upload-youtube-url" className="field-input" type="url" inputMode="url"
          autoCapitalize="none" autoCorrect="off" spellCheck={false}
          placeholder="https://www.youtube.com/watch?v=..." value={url}
          onChange={e=>changeLink(e.target.value)} aria-invalid={hasLink && !validLink}
          aria-describedby={hasLink && !validLink ? 'upload-youtube-error' : undefined} />
        {hasLink && !validLink && <div id="upload-youtube-error" className="link-error" role="alert">Enter a valid YouTube video or youtu.be link.</div>}
        <p className="form-foot">Use a video file or a YouTube link. Choosing one replaces the other.</p>
      </div>
      {(picked || hasLink) && <>
        {picked && <p className="form-foot">Keep this screen open while uploading</p>}
        <VideoMeta meta={meta} setMeta={setMeta} />
        {picked && uploading && <HudBtn kind="ghost" onClick={cancelUpload}>CANCEL UPLOAD</HudBtn>}
        {picked && ['error', 'cancelled'].includes(uploadState.status) && <HudBtn kind="ghost" onClick={() => handleFile(picked)}>RETRY UPLOAD</HudBtn>}
        <HudBtn disabled={!ready} kind="primary" style={{ marginTop: 16 }} onClick={() => go(SC.LOAD)}>RUN SCAN</HudBtn>
      </>}
    </div>
  )
}
