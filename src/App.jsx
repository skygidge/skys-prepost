import React, { useState, useCallback } from 'react'
import { TopBar, GlowLogo, CornerBrackets, Toast } from './components/ui.jsx'
import HomeScreen from './screens/Home.jsx'
import CampaignsScreen from './screens/Campaigns.jsx'
import NewCampaignScreen from './screens/NewCampaign.jsx'
import SourceScreen from './screens/Source.jsx'
import LinkInputScreen from './screens/LinkInput.jsx'
import CameraRollScreen from './screens/CameraRoll.jsx'
import LoadingScreen from './screens/Loading.jsx'
import HistoryScreen from './screens/History.jsx'
import AdminScreen from './screens/Admin.jsx'

const SC = { HOME: 0, CAMP: 1, NEW: 2, SRC: 3, LINK: 4, ROLL: 5, LOAD: 6, RES: 7, HIST: 8, ADMIN: 9 }

const PAGE_LABELS = {
  [SC.HOME]: 'HOME', [SC.CAMP]: 'CAMPAIGNS', [SC.NEW]: 'NEW',
  [SC.SRC]: 'SOURCE', [SC.LINK]: 'LINK', [SC.ROLL]: 'ROLL',
  [SC.LOAD]: 'SCAN', [SC.RES]: 'REPORT', [SC.HIST]: 'HISTORY',
  [SC.ADMIN]: 'ADMIN',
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
          <span className="about-nl-name">The Prompt Response</span>
        </a>
        <div className="about-pwr">POWERED BY CLAUDE {'·'} ANTHROPIC</div>
        <div className="about-foot">TAP ANYWHERE TO CLOSE</div>
      </div>
    </div>
  )
}

export default function App() {
  const [scr, setScr] = useState(SC.HOME)
  const [cam, setCam] = useState(null)
  const [url, setUrl] = useState('')
  const [picked, setPicked] = useState(null)
  const [result, setResult] = useState(null)
  const [about, setAbout] = useState(false)
  const [toast, setToast] = useState(null)
  const [toastError, setToastError] = useState(false)

  const showToast = useCallback((msg, error = false) => {
    setToast(msg)
    setToastError(error)
    if (!error) setTimeout(() => setToast(null), 3000)
  }, [])

  const go = useCallback((s) => {
    if (s === SC.HOME || s === SC.CAMP || s === SC.HIST) {
      setUrl('')
      setPicked(null)
    }
    setScr(s)
  }, [])

  const navItems = [
    { id: SC.HOME, l: 'HOME' },
    { id: SC.CAMP, l: 'BRIEFS' },
    { id: SC.HIST, l: 'HISTORY' },
  ]

  const screens = {
    [SC.HOME]: <HomeScreen go={go} SC={SC} />,
    [SC.CAMP]: <CampaignsScreen go={go} SC={SC} setCam={setCam} />,
    [SC.NEW]:  <NewCampaignScreen go={go} SC={SC} setToast={showToast} />,
    [SC.SRC]:  <SourceScreen go={go} SC={SC} cam={cam} />,
    [SC.LINK]: <LinkInputScreen go={go} SC={SC} url={url} setUrl={setUrl} />,
    [SC.ROLL]: <CameraRollScreen go={go} SC={SC} picked={picked} setPicked={setPicked} />,
    [SC.LOAD]: <LoadingScreen go={go} SC={SC} cam={cam} url={url} picked={picked} setResult={setResult} />,
    [SC.RES]:  <PlaceholderResults go={go} SC={SC} result={result} />,
    [SC.HIST]: <HistoryScreen go={go} SC={SC} setResult={setResult} />,
    [SC.ADMIN]: <AdminScreen go={go} SC={SC} />,
  }

  return (
    <>
      <div className="sys-overlay" />
      <div className="scanline-layer" />

      <div className="app-shell">
        <TopBar onAbout={() => setAbout(true)} onAdmin={() => go(SC.ADMIN)} page={PAGE_LABELS[scr]} />
        <div className="app-body">
          {screens[scr]}
          <Toast message={toast} isError={toastError} onDismiss={() => setToast(null)} />
        </div>

        <nav className="bnav">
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
        </nav>

        {about && <AboutOverlay onClose={() => setAbout(false)} />}
      </div>
    </>
  )
}

function PlaceholderResults({ go, SC, result }) {
  return (
    <div className="screen">
      <button className="back-btn" onClick={() => go(SC.HOME)}>
        <span className="back-arrow" />
        NEW CHECK
      </button>
      <h2 className="screen-h2">Report</h2>
      <p className="screen-sub">Results will be built in Session 6</p>
      {result?.analysis && (
        <div style={{ padding: 16, background: 'var(--panel)', border: '1px solid var(--border)', fontFamily: 'var(--f-mono)', fontSize: 11, color: 'var(--mid)', whiteSpace: 'pre-wrap', maxHeight: 500, overflow: 'auto' }}>
          {JSON.stringify(result.analysis, null, 2)}
        </div>
      )}
    </div>
  )
}
