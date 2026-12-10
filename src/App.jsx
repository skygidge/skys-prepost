import React, { useState, useCallback, useEffect } from 'react'
import { TopBar, GlowLogo, CornerBrackets, Toast } from './components/ui.jsx'
import CheckScreen from './screens/Check.jsx'
import CampaignsScreen from './screens/Campaigns.jsx'
import SourceScreen from './screens/Source.jsx'
import LinkInputScreen from './screens/LinkInput.jsx'
import CameraRollScreen from './screens/CameraRoll.jsx'
import LoadingScreen from './screens/Loading.jsx'
import HistoryScreen from './screens/History.jsx'
import AdminScreen from './screens/Admin.jsx'
import ResultsScreen from './screens/Results.jsx'
import CreditSplash from './screens/CreditSplash.jsx'
import { isUploadEntry } from './routing.mjs'

const SC = { HOME: 0, CAMP: 1, NEW: 2, SRC: 3, LINK: 4, ROLL: 5, LOAD: 6, RES: 7, HIST: 8, ADMIN: 9, CREDITS: 10 }

const PAGE_LABELS = {
  [SC.HOME]: 'CHECK', [SC.CAMP]: 'REQUIREMENTS', [SC.NEW]: 'NEW',
  [SC.SRC]: 'SOURCE', [SC.LINK]: 'LINK', [SC.ROLL]: 'ROLL',
  [SC.LOAD]: 'SCAN', [SC.RES]: 'REPORT', [SC.HIST]: 'HISTORY',
  [SC.ADMIN]: 'ADMIN',
}

// Hash routes — only persist top-level screens (not mid-flow screens like LOAD/SRC)
const HASH_TO_SC = {
  '': SC.HOME, home: SC.HOME, briefs: SC.CAMP, campaigns: SC.CAMP,
  new: SC.HOME, history: SC.HIST, admin: SC.ADMIN, upload: SC.HOME, check: SC.HOME,
}
const SC_TO_HASH = {
  [SC.HOME]: '', [SC.CAMP]: 'briefs', [SC.NEW]: 'new',
  [SC.SRC]: 'briefs', [SC.LINK]: 'briefs', [SC.ROLL]: 'briefs',
  [SC.LOAD]: 'briefs', [SC.RES]: 'briefs',
  [SC.HIST]: 'history', [SC.ADMIN]: 'admin',
}

function readHash() {
  if (isUploadEntry(window.location)) return SC.HOME
  const h = window.location.hash.replace('#', '').toLowerCase()
  return HASH_TO_SC[h] ?? SC.HOME
}

const NAV_MAP = {
  [SC.HOME]: SC.HOME, [SC.CAMP]: SC.CAMP, [SC.NEW]: SC.CAMP, [SC.SRC]: SC.CAMP,
  [SC.LINK]: SC.CAMP, [SC.ROLL]: SC.CAMP, [SC.LOAD]: SC.CAMP, [SC.RES]: SC.CAMP,
  [SC.HIST]: SC.HIST, [SC.ADMIN]: SC.HOME,
}

function AboutOverlay({ onClose }) {
  return (
    <div className="about-overlay" onClick={onClose}>
      <div className="about-card" onClick={e => e.stopPropagation()}>
        <CornerBrackets />
        <div className="kicker" style={{ color: 'var(--mid)', marginBottom: 8 }}>SYS {'·'} PROFILE</div>
        <GlowLogo size="md" />
        <div className="about-rule" />
        <div className="about-built">MADE BY SKY GIDGE FOR INSTA360</div>
        <div className="about-tags">
          <a className="atag" href="https://www.instagram.com/skythomasgidge/" target="_blank" rel="noopener noreferrer">Instagram</a>
          <a className="atag" href="https://www.linkedin.com/in/skygidge/" target="_blank" rel="noopener noreferrer">LinkedIn</a>
        </div>
        <a className="about-newsletter" href="https://arashivision.feishu.cn/wiki/PMxvwUl7miRpi3kkMWJcVhJin9b" target="_blank" rel="noopener noreferrer">
          <span className="about-nl-label">{'⚡'} READ</span>
          <span className="about-nl-name">The Prompt Response AI速写</span>
        </a>
        <form action="/logout" method="post" style={{marginTop:20}}>
          <button type="submit" className="atag">Sign out</button>
        </form>
        <div className="about-foot">TAP ANYWHERE TO CLOSE</div>
      </div>
    </div>
  )
}

export default function App() {
  const [scr, setScr] = useState(() => readHash())
  const [cam, setCam] = useState(null)
  const [jobId,setJobId] = useState(null)
  const [url, setUrl] = useState('')
  const [picked, setPicked] = useState(null)
  const [uploadId, setUploadId] = useState(null)
  const [uploadState, setUploadState] = useState({ progress: 0, status: 'idle', error: null })
  const [meta, setMeta] = useState({ title: '', description: '' })
  const [uploadMode, setUploadMode] = useState(() => isUploadEntry(window.location))
  const [result, setResult] = useState(null)
  const [about, setAbout] = useState(false)
  const [toast, setToast] = useState(null)
  const [toastError, setToastError] = useState(false)

  const showToast = useCallback((msg, error = false) => {
    setToast(msg)
    setToastError(error)
    setTimeout(() => setToast(null), error ? 8000 : 3000)
  }, [])

  const go = useCallback((requested) => {
    const s = requested === SC.NEW ? SC.HOME : requested
    if (s === SC.HOME || s === SC.CAMP || s === SC.HIST) {
      setJobId(null)
      setUrl('')
      setPicked(null)
      setUploadId(null)
      setUploadState({ progress: 0, status: 'idle', error: null })
      setMeta({ title: '', description: '' })
    }
    if (s === SC.HOME || s === SC.HIST) {
      setUploadMode(false)
      setCam(null)
    }
    setScr(s)
    const hash = requested === SC.NEW ? 'new' : SC_TO_HASH[s] ?? ''
    const dest = hash ? '/#'+hash : '/'
    if (s===SC.HOME || s===SC.HIST || s===SC.ADMIN || s===SC.CAMP) {
      if (window.location.pathname+window.location.hash!==dest) window.history.pushState(null,'',dest)
    } else window.history.replaceState(null,'',dest)
  }, [uploadMode])

  // Listen for browser back/forward
  useEffect(() => {
    const onHash = () => {
      setUploadMode(isUploadEntry(window.location))
      setCam(null)
      setJobId(null)
      setScr(readHash())
      setUrl('')
      setPicked(null)
      setUploadId(null)
      setUploadState({ progress: 0, status: 'idle', error: null })
      setMeta({ title: '', description: '' })
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const navItems = [
    { id: SC.HOME, l: 'CHECK' },
    { id: SC.HIST, l: 'HISTORY' },
  ]

  if (scr===SC.CREDITS) return <CreditSplash openHistory={()=>go(SC.HIST)} />

  const screens = {
    [SC.HOME]: <CheckScreen startCustom={window.location.hash==='#new'} openHistory={()=>go(SC.HIST)}
      outOfCredits={()=>go(SC.CREDITS)}
      onStart={(preset,id)=>{setCam(preset);setJobId(id);go(SC.LOAD)}}
      picked={picked} setPicked={setPicked} uploadId={uploadId} setUploadId={setUploadId}
      uploadState={uploadState} setUploadState={setUploadState} meta={meta} setMeta={setMeta} url={url} setUrl={setUrl} />,
    [SC.CAMP]: <CampaignsScreen go={go} SC={SC} cam={cam} setCam={setCam} uploadMode={uploadMode} />,
    [SC.SRC]:  <SourceScreen go={go} SC={SC} cam={cam} />,
    [SC.LINK]: <LinkInputScreen go={go} SC={SC} url={url} setUrl={setUrl} meta={meta} setMeta={setMeta} />,
    [SC.ROLL]: <CameraRollScreen go={go} SC={SC} picked={picked} setPicked={setPicked} uploadId={uploadId} setUploadId={setUploadId} uploadState={uploadState} setUploadState={setUploadState} meta={meta} setMeta={setMeta} uploadMode={uploadMode} url={url} setUrl={setUrl} />,
    [SC.LOAD]: <LoadingScreen go={go} SC={SC} cam={cam} jobId={jobId} url={url} uploadId={uploadId} meta={meta} setResult={setResult} />,
    [SC.RES]:  <ResultsScreen go={go} SC={SC} result={result} />,
    [SC.HIST]: <HistoryScreen go={go} SC={SC} setResult={setResult} />,
    [SC.ADMIN]: <AdminScreen go={go} SC={SC} />,
  }

  return (
    <>
      <div className="sys-overlay" />
      <div className="scanline-layer" />
      <div className="scan-distortion" />

      <div className="app-shell">
        <TopBar onAbout={() => setAbout(true)} onAdmin={() => go(SC.ADMIN)} page={PAGE_LABELS[scr]} />
        <div className="app-body">
          {screens[scr]}
          <Toast message={toast} isError={toastError} onDismiss={() => setToast(null)} />
        </div>

        {scr!==SC.HOME && <nav className="bnav">
          {navItems.map(n => {
            const active = NAV_MAP[scr] === n.id
            return (
              <button key={n.id}
                className={`bnav-item ${active ? 'is-active' : ''}`}
                onClick={() => go(n.id)}>
                <span className="bnav-rule" />
                <span className="bnav-label">{n.l}</span>
              </button>
            )
          })}
        </nav>}

        {about && <AboutOverlay onClose={() => setAbout(false)} />}
      </div>
    </>
  )
}
