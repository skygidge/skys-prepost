const videoId = /^[A-Za-z0-9_-]{11}$/

// Accept a video URL, not a bare ID, channel, playlist or look-alike host.
export function getYouTubeId(value) {
  if (typeof value !== 'string') return null
  const input = value.trim()
  if (!/^https?:\/\/[^/\\?#\s]+\//i.test(input) || /[\\\s]/.test(input)) return null
  try {
    const url = new URL(input)
    if (url.username || url.password || url.port) return null
    let id
    if (['youtu.be', 'www.youtu.be'].includes(url.hostname)) {
      id = /^\/([^/]+)\/?$/.exec(url.pathname)?.[1]
    } else if (['youtube.com', 'www.youtube.com', 'm.youtube.com'].includes(url.hostname)) {
      if (url.pathname === '/watch') {
        const ids = url.searchParams.getAll('v')
        if (ids.length === 1) id = ids[0]
      } else {
        id = /^\/(?:shorts|embed|live)\/([^/]+)\/?$/.exec(url.pathname)?.[1]
      }
    }
    return typeof id === 'string' && videoId.test(id) ? id : null
  } catch { return null }
}

export function youtubeTimeLink(id, seconds) {
  const base = 'https://www.youtube.com/watch?v=' + id
  return Number.isFinite(seconds) && seconds >= 0 ? base + '&t=' + Math.floor(seconds) + 's' : base
}
