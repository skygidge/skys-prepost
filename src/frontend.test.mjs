import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { build } from 'esbuild'
const require = createRequire(import.meta.url)
const React = require('react')
const { renderToStaticMarkup } = require('react-dom/server')
async function loadModule(path) {
  const result = await build({ entryPoints: [new URL(path, import.meta.url).pathname], bundle: true, write: false, platform: 'node', format: 'cjs', packages: 'external' })
  const module = { exports: {} }
  new Function('require', 'module', 'exports', result.outputFiles[0].text)(require, module, module.exports)
  return module.exports
}
async function component(path) { return (await loadModule(path)).default }

test('custom questions never create a passing requirement or an ALL CLEAR in History', async () => {
  const Results = await component('./screens/Results.jsx')
  const { summarizeHistory } = await loadModule('./screens/History.jsx')
  const report = {kind:'custom',analysis:{gradingVersion:2,checklist:[
    {id:1,point:'Does it appear before 5s?',status:'answered',evidence:'No. At 10s.',timecode:10},
    {id:2,point:'What is spoken?',status:'unanswered',evidence:'No audio.'}
  ]}}
  const render = () => renderToStaticMarkup(React.createElement(Results,{go(){},SC:{},result:report}))
  assert.match(render(),/ANSWERED/); assert.match(render(),/UNANSWERED/)
  assert.match(render(),/No\. At 10s\./); assert.doesNotMatch(render(),/Passed|ALL CLEAR|res-ring-pct/)
  assert.equal(summarizeHistory(report).score,null); assert.match(summarizeHistory(report).label,/1\/2.*ANSWERED/)
  report.analysis.checklist.push({id:3,point:'Title must appear before 5s',status:'missing'})
  assert.match(render(),/0\/1 Passed/); assert.equal(summarizeHistory(report).score,0)
  report.analysis.checklist[2].status='pass'
  assert.match(render(),/1\/1 Passed/); assert.equal(summarizeHistory(report).score,100)
  assert.doesNotMatch(summarizeHistory(report).label,/ALL CLEAR/)
  delete report.analysis.gradingVersion
  report.analysis.checklist=[{id:1,point:'Does it appear before 5s?',status:'pass',evidence:'No. At 10s.'}]
  assert.equal(summarizeHistory(report).score,null); assert.doesNotMatch(render(),/✓ PASS|1\/1 Passed/)
  assert.match(render(),/No\. At 10s\./)
})

test('Deep Integration renders eight answers, CTA quote, zero-second chips and certainty', async () => {
  const Report = await component('./components/DeepIntegrationReport.jsx')
  const answers = Array.from({ length: 8 }, (_, i) => ({ n: i + 1, question: `Question ${i + 1}`, answer: `Answer ${i + 1}`, status: 'info', timecodes: i === 0 ? [0, 200] : [], detail: 'Evidence' }))
  answers[0].quote = 'Click the link'
  answers[6].certainty = 80
  const html = renderToStaticMarkup(React.createElement(Report, { result: { answers, analysis: { summary_feedback: 'Creator feedback' } }, seekTo() {} }))
  assert.equal((html.match(/class="deep-answer"/g) || []).length, 8)
  assert.match(html, /Click the link/)
  assert.match(html, /0:00/)
  assert.match(html, /3:20/)
  assert.match(html, /MODEL CONFIDENCE 80%/)
  assert.match(html, /aria-label="Model confidence in A1 visual estimate"/)
  assert.match(html, /Creator feedback/)
})

test('upload screen shows metadata and progress while scan remains disabled', async () => {
  const Upload = await component('./screens/CameraRoll.jsx')
  const html = renderToStaticMarkup(React.createElement(Upload, { go() {}, SC: {}, picked: { name: 'clip.mp4', size: 104857600 }, uploadState: { status: 'uploading', progress: 0.5 }, meta: { title: '', description: '' }, setMeta() {} }))
  assert.match(html, /UPLOADING 50%/)
  assert.match(html, /TITLE/)
  assert.match(html, /DESCRIPTION/)
  assert.match(html, /disabled=""/)
})

test('legacy renderer still displays checklist rows', async () => {
  const Results = await component('./screens/Results.jsx')
  const html = renderToStaticMarkup(React.createElement(Results, { go() {}, SC: {}, result: { analysis: { checklist: [{ id: 1, point: 'Legacy requirement', status: 'pass' }] } } }))
  assert.match(html, /Legacy requirement/)
  assert.match(html, /1\/1 Passed/)
})

test('upload screen offers an inline YouTube alternative and enables a valid link', async () => {
  const Upload = await component('./screens/CameraRoll.jsx')
  const props={go(){},SC:{},picked:null,uploadState:{status:'idle',progress:0},meta:{title:'Link title',description:'Description'},setMeta(){},setUrl(){}}
  const empty=renderToStaticMarkup(React.createElement(Upload,{...props,url:''}))
  assert.match(empty,/Or paste a YouTube link/i)
  const valid=renderToStaticMarkup(React.createElement(Upload,{...props,url:'https://youtu.be/jNQXAC9IVRw'}))
  assert.match(valid,/Link title/)
  assert.match(valid,/RUN SCAN/)
  assert.doesNotMatch(valid,/disabled=""/)
  const bad=renderToStaticMarkup(React.createElement(Upload,{...props,url:'https://youtube.com.evil.example/watch?v=abc'}))
  assert.match(bad,/Enter a valid YouTube/)
  assert.match(bad,/disabled=""/)
})

test('inline YouTube validation accepts video links but not other hosts or scripts', async () => {
  const {isYouTubeUrl}=await loadModule('./screens/CameraRoll.jsx')
  assert.equal(typeof isYouTubeUrl,'function')
  for(const url of ['https://youtu.be/jNQXAC9IVRw','https://www.youtube.com/watch?v=jNQXAC9IVRw','https://m.youtube.com/shorts/jNQXAC9IVRw',' https://youtube.com/live/jNQXAC9IVRw '])assert.equal(isYouTubeUrl(url),true,url)
  assert.equal(isYouTubeUrl('https://youtu.be/not-an-id'),false)
  for(const url of ['', 'javascript:alert(1)','https://youtube.com.evil.example/watch?v=abc','https://example.com/video.mp4','https://youtube.com/','https://youtube.com/watch'])assert.equal(isYouTubeUrl(url),false,url)
})

test('hash upload opens the complete check form with a History link', async () => {
  const original = globalThis.window
  globalThis.window = { location: { hash: '#upload' } }
  try {
    const App = await component('./App.jsx')
    const html = renderToStaticMarkup(React.createElement(App))
    assert.match(html, /<h2 class="screen-h2">Check a Video<\/h2>/)
    for (const control of ['requirements-text','upload-youtube-url','Run Check','href="#history"']) assert.ok(html.includes(control))
    assert.doesNotMatch(html,/id="video-(title|description)"/)
  } finally { globalThis.window = original }
})

test('Results selects the Deep Integration branch rather than a zero-score checklist', async () => {
  const Results = await component('./screens/Results.jsx')
  const html = renderToStaticMarkup(React.createElement(Results, { go() {}, SC: {}, result: {
    kind: 'deep-integration', analysis: {}, answers: [{ n: 1, question: 'CTA?', answer: '3:20', status: 'info', timecodes: [200], quote: 'Visit the link' }],
  } }))
  assert.match(html, /Visit the link/)
  assert.doesNotMatch(html, /0\/0 Passed/)
})

test('Deep Integration History counts no and missing answers rather than declaring all clear', async () => {
  const { summarizeHistory } = await loadModule('./screens/History.jsx')
  assert.equal(typeof summarizeHistory, 'function')
  const summary = summarizeHistory({ kind: 'deep-integration', answers: [
    { status: 'info' }, { status: 'missing' }, { status: 'yes' }, { status: 'no' },
  ], analysis: { checklist: [] } })
  assert.deepEqual(summary, { score: 33, issues: 2, label: '2 NEED ATTENTION' })
})

test('Deep Integration History without verdicts does not imply a passing result', async () => {
  const { summarizeHistory } = await loadModule('./screens/History.jsx')
  assert.equal(typeof summarizeHistory, 'function')
  assert.deepEqual(summarizeHistory({ kind: 'deep-integration', answers: [{ status: 'info' }] }),
    { score: null, issues: 0, label: 'NO VERDICTS' })
  assert.deepEqual(summarizeHistory({ kind: 'deep-integration', answers: [{ status: 'yes' }, { status: 'info' }] }),
    { score: 100, issues: 0, label: 'NO FLAGGED ISSUES' })
})

test('version 2 A1 History counts disclosure and two CTAs among exactly five rules', async () => {
  const {summarizeHistory}=await loadModule('./screens/History.jsx')
  const r={kind:'deep-integration',rulesVersion:2,analysis:{sponsorship_disclosure:{found:false}},
    answers:[1,2,3,4,5,6,7,8].map(n=>({n,status:[5,6,7].includes(n)?'yes':'info',timecodes:[0]}))}
  assert.deepEqual(summarizeHistory(r),{score:80,issues:1,label:'1 NEED ATTENTION'})
  r.answers[1].status='missing'
  assert.equal(summarizeHistory(r).score,60)
  r.answers[1].status='info';r.analysis.sponsorship_disclosure.found=true
  assert.equal(summarizeHistory(r).score,100)
})

test('new reports and History separate the A1 estimate from the four automatic rules', async () => {
  const Report=await component('./components/DeepIntegrationReport.jsx')
  const {summarizeHistory}=await loadModule('./screens/History.jsx')
  const r={kind:'deep-integration',rulesVersion:3,analysis:{sponsorship_disclosure:{found:true}},
    answers:[1,2,5,6,7].map(n=>({n,status:n===7?'manual':n<=2?'info':'yes',timecodes:[0],answer:n===7?'≈49% A1 drone footage':''}))}
  assert.match(renderToStaticMarkup(React.createElement(Report,{result:r})),/Visual estimate — verify manually/)
  assert.deepEqual(summarizeHistory(r),{score:100,issues:0,label:'4/4 AUTO PASSED · A1 MANUAL REVIEW'})
  r.analysis.sponsorship_disclosure.found=false
  assert.deepEqual(summarizeHistory(r),{score:75,issues:1,label:'3/4 AUTO PASSED · A1 MANUAL REVIEW'})
})
