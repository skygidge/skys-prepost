import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { build } from 'esbuild'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

const id = 'a_B-23cdEF0'
const url = 'https://youtu.be/a_B-23cdEF0?si=example'
const require = createRequire(import.meta.url)
const bundle = await build({ entryPoints: [new URL('./screens/Results.jsx', import.meta.url).pathname],
  bundle: true, write: false, platform: 'node', format: 'cjs', packages: 'external' })
const mod = { exports: {} }
new Function('require', 'module', 'exports', bundle.outputFiles[0].text)(require, mod, mod.exports)
function render(fields) {
  return renderToStaticMarkup(React.createElement(mod.exports.default, {
    go() {}, SC: {}, result: { id: 'example', analysis: {}, ...fields },
  }))
}

test('YouTube report has an external fallback without waiting for scripts (including legacy URL-only records)', () => {
  for (const fields of [{ source: 'youtube', url }, { url }]) {
    const html = render(fields)
    assert.match(html, /href="https:\/\/www\.youtube\.com\/watch\?v=a_B-23cdEF0/)
    assert.doesNotMatch(html, /<video/)
  }
})

test('uploads, non-YouTube sources and incomplete old reports retain native inline controls', () => {
  for (const fields of [{}, { source: 'upload', url }, { source: 'drive', url },
    { source: 'youtube' }, { source: 'youtube', url: 'https://evil.example/watch?v=a_B-23cdEF0' }]) {
    const html = render(fields)
    assert.match(html, /<video[^>]*src="\/api\/video\/example"[^>]*controls=""[^>]*playsInline=""[^>]*preload="metadata"/i)
    assert.doesNotMatch(html, /evil\.example/)
  }
})

test('getYouTubeId accepts only supported video URL forms and a complete 11-character ID', async () => {
  const { getYouTubeId } = await import('./youtube.mjs')
  for (const good of [url, ' https://www.youtube.com/watch?list=abc&v=' + id + ' ',
    'http://m.youtube.com/shorts/' + id + '/', 'https://youtube.com/live/' + id,
    'https://www.youtube.com/embed/' + id, 'https://www.youtu.be/' + id]) {
    assert.equal(getYouTubeId(good), id, good)
  }
  for (const bad of [null, {}, id, '//youtu.be/' + id, 'ftp://youtu.be/' + id,
    'https://youtube.com.evil.example/watch?v=' + id, 'https://youtube.com@evil.example/watch?v=' + id,
    'https://user@youtu.be/' + id, 'https://youtu.be:8443/' + id, 'https://youtube.com/playlist?list=' + id,
    'https://youtu.be/abc', 'https://youtu.be/' + id + '1', 'https://youtu.be/' + id + '/extra',
    'https://youtube.com/watch?v=a!B-23cdEF0', 'https://youtube.com/watch?v=' + id + '&v=anotherID00']) {
    assert.equal(getYouTubeId(bad), null, String(bad))
  }
})

async function attempt(t, options = {}) {
  const { startYouTubePlayer } = await import('./report-playback.mjs')
  const log = [], status = [], players = []
  class Player {
    constructor(_, { events, videoId, playerVars }) {
      Object.assign(this, { events, videoId, playerVars })
      players.push(this)
    }
    seekTo(...args) { log.push(['seek', ...args]) }
    playVideo() { log.push(['play']) }
    destroy() { log.push(['destroy']) }
  }
  const session = startYouTubePlayer({ mount: {}, videoId: id, loadApi: async () => ({ Player }),
    onStatus: s => status.push(s), ...options })
  t.after(() => session.dispose())
  await Promise.resolve()
  return { session, player: players[0], log, status }
}

test('only latest pre-ready tap plays, including zero; ready seeks play immediately', async t => {
  const { session, player, log } = await attempt(t)
  assert.equal(player.videoId, id)
  assert.equal(player.playerVars.playsinline, 1)
  session.seek(18)
  session.seek(0)
  assert.deepEqual(log, [])
  player.events.onReady({ target: player })
  session.seek(42.75)
  assert.deepEqual(log, [['seek', 0, true], ['play'], ['seek', 42.75, true], ['play']])
})

test('blocked playback and late ready events cannot play stale timestamps after retry', async t => {
  const first = await attempt(t)
  first.session.seek(9)
  first.player.events.onError({ data: 101 })
  assert.equal(first.status.at(-1), 'blocked')
  first.session.dispose()
  const second = await attempt(t, { initialTime: 9 })
  second.session.seek(21)
  first.player.events.onReady({ target: first.player })
  second.player.events.onReady({ target: second.player })
  assert.deepEqual(first.log, [['destroy']])
  assert.deepEqual(second.log, [['seek', 21, true], ['play']])
})

test('autoplay denial leaves the ready player at the selected time for manual playback', async t => {
  const { session, player, log, status } = await attempt(t)
  session.seek(37)
  player.events.onReady({ target: player })
  player.events.onAutoplayBlocked?.({ target: player })
  assert.equal(status.at(-1), 'ready')
  assert.deepEqual(log, [['seek', 37, true], ['play']])
  session.seek(52)
  assert.deepEqual(log, [['seek', 37, true], ['play'], ['seek', 52, true], ['play']])
})

test('script rejection and a never-ready iframe both surface a retry', async t => {
  const reject = await attempt(t, { loadApi: async () => { throw Error('blocked') } })
  assert.equal(reject.status.at(-1), 'blocked')
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const hung = await attempt(t)
  t.mock.timers.tick(30_000)
  assert.equal(hung.status.at(-1), 'blocked')
})

test('external timestamp link preserves zero and rounds fractional evidence down', async () => {
  const { youtubeTimeLink } = await import('./youtube.mjs')
  assert.equal(youtubeTimeLink(id, 0), 'https://www.youtube.com/watch?v=a_B-23cdEF0&t=0s')
  assert.equal(youtubeTimeLink(id, 92.8), 'https://www.youtube.com/watch?v=a_B-23cdEF0&t=92s')
})

test('failed API script is discarded; a simultaneous mount shares the next load', async t => {
  const { loadYouTubeApi } = await import('./report-playback.mjs')
  const scripts = []
  const win = {}
  const doc = { createElement: () => ({ remove() { this.removed = true } }),
    head: { appendChild: script => scripts.push(script) } }
  t.mock.timers.enable({ apis: ['setInterval', 'setTimeout'] })
  const first = loadYouTubeApi(win, doc)
  scripts[0].onerror()
  await assert.rejects(first)
  assert.ok(scripts[0].removed)
  const second = loadYouTubeApi(win, doc)
  const concurrent = loadYouTubeApi(win, doc)
  assert.equal(scripts.length, 2)
  win.YT = { Player: class {} }
  t.mock.timers.tick(500)
  assert.equal(await second, win.YT)
  assert.equal(await concurrent, win.YT)
})
