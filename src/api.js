const BASE = '/api'

function apiError(data, fallback) {
  const err = new Error(data?.error || fallback)
  if (data?.code === 'OUT_OF_CREDITS') err.code = data.code
  return err
}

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

export async function createCampaign({ name = '', brief, file, requestId }) {
  const formData = new FormData()
  formData.append('name', name)
  if (requestId) formData.append('requestId', requestId)
  if (brief) formData.append('brief', brief)
  if (file) formData.append('file', file)

  // Browsers normalize multipart text to CRLF. JSON preserves the editor text;
  // existing file/legacy clients retain their multipart format.
  const body = requestId && !file
    ? {headers:{'Content-Type':'application/json'}, body:JSON.stringify({name,brief,requestId})}
    : {body:formData}
  const res = await fetch(`${BASE}/campaigns`, {method:'POST', ...body})
  if (!res.ok) {
    const data = await res.json().catch(() => ({}))
    throw apiError(data, 'Failed to create campaign')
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
  const params = new URLSearchParams(payload.jobId ? { jobId: payload.jobId } : {
    url: payload.url,
    campaignId: payload.campaignId,
    stream: '1',
  })

  const es = new EventSource(`${BASE}/analyze/stream?${params}`)

  let rejectFn
  const promise = new Promise((resolve, reject) => {
    rejectFn = reject

    es.addEventListener('progress', (e) => {
      if (settled) return
      try {
        const data = JSON.parse(e.data)
        onProgress(data)
      } catch {}
    })

    es.addEventListener('result', (e) => {
      if (settled) return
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
          reject(apiError(data, 'Analysis failed'))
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

export function streamJob(jobId, onProgress, { retryToken } = {}) {
  const params = new URLSearchParams({ jobId })
  if (retryToken) params.set('retry', retryToken)
  const source = new EventSource(`${BASE}/analyze/stream?${params}`)
  let cancel, closed = false
  const promise = new Promise((resolve, reject) => {
    const finish = (settle, value) => {
      if (closed) return
      closed = true
      source.close()
      settle(value)
    }
    cancel = () => finish(reject, new Error('Cancelled'))
    source.addEventListener('progress', e => {
      if (!closed) { try { onProgress(JSON.parse(e.data)) } catch {} }
    })
    source.addEventListener('result', e => {
      try { finish(resolve, JSON.parse(e.data)) }
      catch { finish(reject, new Error('Invalid report data')) }
    })
    source.addEventListener('error', e => {
      let data
      try { data = JSON.parse(e.data) } catch {}
      const error = apiError(data, 'Connection to analysis lost')
      if (data?.retryToken) error.retryToken = data.retryToken
      finish(reject, error)
    })
  })
  promise.cancel = cancel
  return promise
}

async function postJSON(path, payload, signal) {
  const res = await fetch(`${BASE}/analyze/${path}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload), signal,
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw apiError(data, `Request failed (${res.status})`)
  return data
}

export async function createJob(payload, { signal } = {}) {
  const data = await postJSON('jobs', payload, signal)
  if (!data.jobId) throw new Error('Server did not return a job ID')
  return data.jobId
}

function abortableDelay(ms, signal) {
  return new Promise((resolve, reject) => {
    signal?.throwIfAborted()
    const onAbort = () => { clearTimeout(timer); reject(signal.reason) }
    const timer = setTimeout(() => { signal?.removeEventListener('abort', onAbort); resolve() }, ms)
    signal?.addEventListener('abort', onAbort, { once: true })
  })
}

export async function uploadInChunks(file, { onProgress = () => {}, signal } = {}) {
  signal?.throwIfAborted()
  if (file.size > 3 * 1024 ** 3) throw new Error('File exceeds 3 GB limit')
  if (!file.size) throw new Error('Video file is empty')
  const chunkSize = 8 * 1024 * 1024
  const uploadId = crypto.randomUUID()
  const total = Math.ceil(file.size / chunkSize)
  onProgress(0)
  for (let index = 0; index < total; index++) {
    const end = Math.min((index + 1) * chunkSize, file.size)
    const body = file.slice(index * chunkSize, end)
    for (let attempt = 0; ; attempt++) {
      signal?.throwIfAborted()
      try {
        const params = new URLSearchParams({ uploadId, index, total })
        const res = await fetch(`${BASE}/analyze/upload-chunk?${params}`, {
          method: 'POST', body, headers: { 'Content-Type': 'application/octet-stream' }, signal,
        })
        if (!res.ok) {
          const data = await res.json().catch(() => ({}))
          throw new Error(data.error || `Chunk upload failed (${res.status})`)
        }
        break
      } catch (error) {
        signal?.throwIfAborted()
        if (error.name === 'AbortError' || attempt >= 3) throw error
        await abortableDelay([1000, 3000, 6000][attempt], signal)
      }
    }
    onProgress(end / file.size)
  }
  await postJSON('upload-complete', { uploadId, total, size: file.size, name: file.name }, signal)
  return uploadId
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
          try { reject(apiError(JSON.parse(e.data), 'Analysis failed')) }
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
