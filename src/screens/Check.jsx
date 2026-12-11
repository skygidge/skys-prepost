import React, { useEffect, useRef, useState } from 'react'
import { getCampaigns, createCampaign, createJob } from '../api.js'
import { presetText, resolvePreset } from '../checkDraft.mjs'
import CameraRoll from './CameraRoll.jsx'

const CUSTOM = '__custom__'
export default function Check({ onStart, openHistory, outOfCredits, startCustom, ...source }) {
  const [presets,setPresets]=useState([])
  const [selected,setSelected]=useState('')
  const [brief,setBrief]=useState('')
  const [title,setTitle]=useState('')
  const [videoName,setVideoName]=useState('')
  const [error,setError]=useState('')
  const [loadError,setLoadError]=useState('')
  const [loadAttempt,reload]=useState(0)
  const [busy,setBusy]=useState(false)
  const lock=useRef(false), live=useRef(false)
  const saveToken=useRef(null), jobToken=useRef(null)
  useEffect(()=>{
    live.current=true
    let active=true
    setLoadError('')
    getCampaigns().then(rows=>{
      if (!active) return
      const list=rows.filter(p=>!p.archived).sort((a,b)=>Number(b.kind==='deep-integration')-Number(a.kind==='deep-integration') || Number(!!b.pinned)-Number(!!a.pinned) || a.name.localeCompare(b.name))
      setPresets(list)
      const first=startCustom ? null : list[0]
      setSelected(first?.id || CUSTOM); setBrief(presetText(first))
    }).catch(e=>{if(active) setLoadError(e.message)})
    return ()=>{active=false;live.current=false}
  },[loadAttempt,startCustom])
  const preset=presets.find(p=>p.id===selected)
  const edited=!!preset && presetText(preset)!==brief
  function choose(id) {
    setSelected(id); setTitle(''); setError('')
    setBrief(presetText(presets.find(p=>p.id===id)))
    saveToken.current=null; jobToken.current=null
  }
  function token(ref,key) {
    if(ref.current?.key!==key) ref.current={key,id:crypto.randomUUID()}
    return ref.current.id
  }
  async function run() {
    if(lock.current || !brief.trim() || !selected) return
    lock.current=true; setBusy(true); setError('')
    try {
      const resolved=await resolvePreset({preset,brief,title,requestId:token(saveToken,JSON.stringify([selected,brief,title.trim()]))},createCampaign)
      if(!live.current) return
      if(resolved!==preset){
        setPresets(rows=>[...rows.filter(r=>r.id!==resolved.id),resolved])
        setSelected(resolved.id); setBrief(presetText(resolved));setTitle('')
      }
      const input={campaignId:resolved.id,...(source.uploadId?{uploadId:source.uploadId}:{url:source.url.trim()})}
      if(videoName.trim()) input.title=videoName.trim()
      const id=await createJob({...input,requestId:token(jobToken,JSON.stringify(input))})
      if(live.current) onStart(resolved,id)
    } catch(e) {
      if (!live.current) return
      if (e.code==='OUT_OF_CREDITS') outOfCredits()
      else setError(e.message || 'Could not start the check. Please retry.')
    }
    finally {lock.current=false;if(live.current) setBusy(false)}
  }
  return <div className="screen check-screen">
    <h2 className="screen-h2">Check a Video</h2>
    {loadError && <div className="error-box" role="alert">{loadError} <button onClick={()=>reload(n=>n+1)}>Retry loading requirements</button></div>}
    <fieldset disabled={busy} className="check-fields">
      <label className="field-label" htmlFor="requirements">Requirements</label>
      <select id="requirements" className="field-input requirements-select" value={selected} disabled={!selected} onChange={e=>choose(e.target.value)}>
        {!selected && <option value="">{loadError?'Requirements unavailable':'Loading requirements…'}</option>}
        {presets.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
        <option value={CUSTOM}>Add / Custom</option>
      </select>
      {(selected===CUSTOM || edited) && <>
        <label className="field-label" htmlFor="preset-title">{edited?'Title for this copy (optional)':'Title (optional)'}</label>
        <input className="field-input" id="preset-title" value={title} onChange={e=>setTitle(e.target.value)} placeholder="Leave blank to generate a title." />
      </>}
      <label className="field-label" htmlFor="requirements-text">Requirements and questions</label>
      <textarea className="field-input field-textarea" id="requirements-text" rows={24} disabled={!selected}
        value={brief} onChange={e=>setBrief(e.target.value)}
        placeholder="Please enter your requirements. Summarize the project. Specifically state any questions you have about the video." />
      {edited && <p className="form-foot">Your changes will be saved as a copy. The original stays unchanged.</p>}
      <CameraRoll {...source} inline onRun={run} canRun={!!selected && !!brief.trim() && !busy}>
        <label className="field-label" htmlFor="video-name">Name video (optional)</label>
        <input className="field-input" id="video-name" maxLength={300}
          value={videoName} onChange={e=>setVideoName(e.target.value)} />
      </CameraRoll>
    </fieldset>
    {busy && <p role="status">Preparing your check…</p>}
    {error && <div className="error-box" role="alert">{error}</div>}
    <a className="check-history" href="#history" onClick={e=>{e.preventDefault();openHistory()}}>History</a>
  </div>
}
