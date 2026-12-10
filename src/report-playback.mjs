let loadingApi
const timeoutMs = 10_000

export function loadYouTubeApi(win = window, doc = document) {
  if (win.YT?.Player) return Promise.resolve(win.YT)
  if (loadingApi) return loadingApi
  loadingApi = new Promise((resolve, reject) => {
    const script = doc.createElement('script')
    script.src = 'https://www.youtube.com/iframe_api'
    script.async = true
    // The bootstrap script can finish before YT.Player exists. Don't take
    // ownership of the page-wide onYouTubeIframeAPIReady callback.
    const poll = setInterval(() => { if (win.YT?.Player) finish(true) }, 50)
    const timeout = setTimeout(() => finish(false), timeoutMs)
    function finish(ok) {
      clearTimeout(timeout)
      clearInterval(poll)
      script.onerror = null
      if (ok) resolve(win.YT)
      else {
        script.remove()
        reject(new Error('YouTube player API unavailable'))
      }
    }
    script.onerror = () => finish(false)
    doc.head.appendChild(script)
  }).finally(() => { loadingApi = null })
  return loadingApi
}

// One mount/retry owns one session. Ignore late events after a failure or
// teardown, including a script resolution after navigating to another report.
export function startYouTubePlayer({ mount, videoId, initialTime = null, onStatus, loadApi = loadYouTubeApi }) {
  let active = true
  let ready = false
  let player
  let pending = initialTime
  const timeout = setTimeout(blocked, timeoutMs * 2)
  function blocked() {
    if (!active) return
    active = false
    clearTimeout(timeout)
    onStatus('blocked')
  }
  function seek(seconds) {
    if (!active || !Number.isFinite(seconds) || seconds < 0) return
    if (!ready) { pending = seconds; return }
    try {
      player.seekTo(seconds, true)
      player.playVideo()
    } catch { blocked() }
  }
  loadApi().then(YT => {
    if (!active) return
    player = new YT.Player(mount, {
      videoId, width: '100%', height: '100%',
      playerVars: { playsinline: 1, origin: globalThis.location?.origin },
      events: {
        onReady() {
          if (!active) return
          clearTimeout(timeout)
          ready = true
          onStatus('ready')
          if (pending !== null) { seek(pending); pending = null }
        },
        // Autoplay denial leaves the seek intact: keep the iframe available
        // for a manual Play tap. Only an actual embed error needs fallback.
        onError: blocked,
      },
    })
  }).catch(blocked)
  return {
    seek,
    dispose() {
      active = false
      clearTimeout(timeout)
      player?.destroy()
      player = null
    },
  }
}
