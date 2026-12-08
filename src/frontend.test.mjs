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
  assert.match(html, /80% CERTAIN/)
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
  for(const url of ['https://youtu.be/jNQXAC9IVRw','https://www.youtube.com/watch?v=jNQXAC9IVRw','https://m.youtube.com/shorts/abc',' https://youtube.com/live/abc '])assert.equal(isYouTubeUrl(url),true,url)
  for(const url of ['', 'javascript:alert(1)','https://youtube.com.evil.example/watch?v=abc','https://example.com/video.mp4','https://youtube.com/','https://youtube.com/watch'])assert.equal(isYouTubeUrl(url),false,url)
})

test('hash upload starts on Requirements instead of the home screen', async () => {
  const original = globalThis.window
  globalThis.window = { location: { hash: '#upload' } }
  try {
    const App = await component('./App.jsx')
    const html = renderToStaticMarkup(React.createElement(App))
    assert.match(html, /<h2 class="screen-h2">Requirements<\/h2>/)
    assert.doesNotMatch(html, /CHECK A VIDEO/)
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
