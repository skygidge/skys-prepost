const BASE = '/api'

export async function getCampaigns() {
  const res = await fetch(`${BASE}/campaigns`)
  if (!res.ok) throw new Error('Failed to fetch campaigns')
  return res.json()
}

export async function getHistory() {
  const res = await fetch(`${BASE}/history`)
  if (!res.ok) throw new Error('Failed to fetch history')
  return res.json()
}

export async function createCampaign({ name, brief, file }) {
  const formData = new FormData()
  formData.append('name', name)
  if (brief) formData.append('brief', brief)
  if (file) formData.append('file', file)

  const res = await fetch(`${BASE}/campaigns`, {
    method: 'POST',
    body: formData,
  })
  if (!res.ok) {
    const data = await res.json().catch(() => ({}))
    throw new Error(data.error || 'Failed to create campaign')
  }
  return res.json()
}

export async function archiveCampaign(id) {
  const res = await fetch(`${BASE}/campaigns/${encodeURIComponent(id)}/archive`, { method: 'POST' })
  if (!res.ok) throw new Error('Failed to archive campaign')
  return res.json()
}

export async function submitBugReport(report, screenshot) {
  const formData = new FormData()
  formData.append('description', report.description)
  formData.append('device', JSON.stringify(report.device))
  if (report.context) formData.append('context', JSON.stringify(report.context))
  if (screenshot) formData.append('screenshot', screenshot)

  const res = await fetch(`${BASE}/admin/bugs`, {
    method: 'POST',
    body: formData,
  })
  if (!res.ok) throw new Error('Failed to submit bug report')
  return res.json()
}

export function analyzeSSE(payload, onProgress) {
  let settled = false
  const params = new URLSearchParams({
    url: payload.url,
    campaignId: payload.campaignId,
    stream: '1',
  })

  const es = new EventSource(`${BASE}/analyze/stream?${params}`)

  let rejectFn
  const promise = new Promise((resolve, reject) => {
    rejectFn = reject

    es.addEventListener('progress', (e) => {
      try {
        const data = JSON.parse(e.data)
        onProgress(data)
      } catch {}
    })

    es.addEventListener('result', (e) => {
      settled = true
      es.close()
      try {
        resolve(JSON.parse(e.data))
      } catch {
        reject(new Error('Invalid result data'))
      }
    })

    es.addEventListener('error', (e) => {
      if (settled) return
      settled = true
      es.close()
      if (e.data) {
        try {
          const data = JSON.parse(e.data)
          reject(new Error(data.error || 'Analysis failed'))
        } catch {
          reject(new Error('Analysis failed'))
        }
      } else {
        reject(new Error('Connection lost'))
      }
    })

    es.onerror = () => {
      if (settled) return
      settled = true
      es.close()
      reject(new Error('Connection to server lost'))
    }
  })

  promise.cancel = () => {
    if (settled) return
    settled = true
    es.close()
    rejectFn(new Error('Cancelled'))
  }

  return promise
}

export function analyzeUpload(file, campaignId, onProgress) {
  let settled = false
  let es = null
  let innerReject = null
  const controller = new AbortController()

  const promise = (async () => {
    onProgress({ step: 'Uploading video...', progress: 5 })

    const formData = new FormData()
    formData.append('video', file)
    formData.append('campaignId', campaignId)

    const res = await fetch(`${BASE}/analyze/upload`, {
      method: 'POST',
      body: formData,
      signal: controller.signal,
    })

    if (!res.ok) {
      const data = await res.json().catch(() => ({}))
      throw new Error(data.error || 'Upload failed')
    }

    const { jobId } = await res.json()
    onProgress({ step: 'Processing...', progress: 12 })

    return new Promise((resolve, reject) => {
      innerReject = reject
      if (settled) { reject(new Error('Cancelled')); return }

      const params = new URLSearchParams({ jobId, campaignId })
      es = new EventSource(`${BASE}/analyze/stream?${params}`)

      es.addEventListener('progress', (e) => {
        try { onProgress(JSON.parse(e.data)) } catch {}
      })

      es.addEventListener('result', (e) => {
        settled = true
        es.close()
        try { resolve(JSON.parse(e.data)) }
        catch { reject(new Error('Invalid result data')) }
      })

      es.addEventListener('error', (e) => {
        if (settled) return
        settled = true
        es.close()
        if (e.data) {
          try { reject(new Error(JSON.parse(e.data).error || 'Analysis failed')) }
          catch { reject(new Error('Analysis failed')) }
        } else {
          reject(new Error('Connection lost'))
        }
      })

      es.onerror = () => {
        if (settled) return
        settled = true
        es.close()
        reject(new Error('Connection to server lost'))
      }
    })
  })()

  promise.cancel = () => {
    if (settled) return
    settled = true
    controller.abort()
    if (es) es.close()
    if (innerReject) innerReject(new Error('Cancelled'))
  }

  return promise
}
