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

export function analyzeSSE(payload, onProgress) {
  let settled = false
  const params = new URLSearchParams({
    url: payload.url,
    campaignId: payload.campaignId,
    stream: '1',
  })

  const es = new EventSource(`${BASE}/analyze/stream?${params}`)

  const promise = new Promise((resolve, reject) => {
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
    settled = true
    es.close()
  }

  return promise
}

export async function analyzeUpload(file, campaignId, onProgress) {
  const formData = new FormData()
  formData.append('video', file)
  formData.append('campaignId', campaignId)

  onProgress({ step: 'Uploading video...', progress: 5 })

  const res = await fetch(`${BASE}/analyze/upload`, {
    method: 'POST',
    body: formData,
  })

  if (!res.ok) {
    const data = await res.json().catch(() => ({}))
    throw new Error(data.error || 'Upload analysis failed')
  }

  onProgress({ step: 'Processing...', progress: 50 })
  const result = await res.json()
  return result
}
