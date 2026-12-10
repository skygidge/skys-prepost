import { Router } from 'express'
import { randomUUID, createHash } from 'node:crypto'
import { createReadStream, createWriteStream, constants } from 'node:fs'
import { mkdir, rename, rm, lstat, readdir, copyFile } from 'node:fs/promises'
import { join, resolve, basename } from 'node:path'
import { Transform } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { creditPayload } from './creditError.js'

export const MAX_UPLOAD_BYTES = 3 * 1024 ** 3
export const MAX_CHUNK_BYTES = 50 * 1024 ** 2
export const JOB_TTL_MS = 60 * 60 * 1000
const STALE_MS = 2 * 60 * 60 * 1000
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const OWNED_FILE = /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(?:\.\d{1,3}(?:\.[0-9a-f-]{36})?\.(?:part|chunk)|\.(?:upload|assemble\.part))$/i
function fail(status, message, extra = {}) { throw Object.assign(new Error(message), { status, ...extra }) }
function uuid(id, label = 'upload') { if (typeof id !== 'string' || !UUID.test(id)) fail(400, `Invalid ${label} ID`); return id.toLowerCase() }
function integer(n) { return typeof n === 'number' ? Number.isSafeInteger(n) : typeof n === 'string' && /^(0|[1-9]\d*)$/.test(n) }
function count(n) { if (!integer(n) || Number(n) < 1 || Number(n) > 400) fail(400, 'total must be an integer from 1 to 400'); return Number(n) }
async function fileStat(path) {
  try { const s = await lstat(path); return s.isFile() ? s : null } catch (e) { if (e.code === 'ENOENT') return null; throw e }
}

/**
 * Integration (this module intentionally does not register /stream or /upload):
 *   const uploads = createUploadService({ tmpDir: PATHS.tmp, detectSource,
 *     validateCampaign: async id => { ...return campaign exists... }, pendingUploads })
 *   router.use(uploads.router) // parent router mounted at /api/analyze
 *   uploads.startSweeper()    // once; stopSweeper() on shutdown
 * Register /stream with uploads.streamHandler(run, sendSSE); run enqueues the
 * paid pipeline. The shared attempt (not an individual client) owns the lease.
 * Replace rename(uploadedPath, videoPath) in runPipeline with
 *   await uploads.prepareUploadFile(uploadedPath, workDir)
 * which returns workDir/video.mp4, preserving the original for retries.
 * Keep the existing SSE heartbeat and LAN /upload route. Remove that route's
 * destructive 5-min timer; legacy expiry is managed by this service (60 min).
 * Maps are per-service, in-memory, intentionally not durable across restarts.
 */
export function createUploadService({ tmpDir, detectSource, validateCampaign, pendingUploads = new Map(), now = Date.now,
  maxChunkBytes = MAX_CHUNK_BYTES } = {}) {
  if (!tmpDir || typeof detectSource !== 'function' || typeof validateCampaign !== 'function') {
    throw new TypeError('tmpDir, detectSource and validateCampaign are required')
  }
  if (!Number.isSafeInteger(maxChunkBytes) || maxChunkBytes < 1 || maxChunkBytes > MAX_CHUNK_BYTES) throw new TypeError('Invalid chunk limit')
  tmpDir = resolve(tmpDir)
  const router = Router(), completedUploads = new Map(), jobs = new Map()
  const sessions = new Map(), locks = new Map(), activePaths = new Map(), requests = new Map()
  let timer, sweeping
  const pathFor = (id, suffix) => join(tmpDir, `${id}.${suffix}`)
  async function locked(id, fn) {
    const previous = locks.get(id) || Promise.resolve()
    const task = previous.catch(() => {}).then(fn)
    locks.set(id, task)
    try { return await task } finally { if (locks.get(id) === task) locks.delete(id) }
  }
  function live(entry) { return entry && (entry.attempt?.running || now() - entry.created < JOB_TTL_MS) }
  function touch(id, total) {
    const s = sessions.get(id)
    if (s && s.total !== total) fail(409, 'Chunk total conflicts with existing upload')
    if (!s) sessions.set(id, { total, created: now() })
    else s.created = now()
  }
  async function receiveChunk(req) {
    const id = uuid(req.query.uploadId), total = count(req.query.total)
    if (!integer(req.query.index) || Number(req.query.index) < 0 || Number(req.query.index) >= total) fail(400, 'Invalid chunk index')
    const index = Number(req.query.index)
    if (!req.is('application/octet-stream')) fail(415, 'Expected application/octet-stream')
    if (Number(req.headers['content-length']) > maxChunkBytes) { req.resume(); fail(413, 'Chunk exceeds size limit') }
    return locked(id, async () => {
      touch(id, total)
      await mkdir(tmpDir, { recursive: true })
      const part = pathFor(id, `${index}.${randomUUID()}.part`), target = pathFor(id, `${index}.chunk`)
      let size = 0
      const hash = createHash('sha256')
      const limiter = new Transform({ transform(data, _encoding, cb) {
        size += data.length
        if (size > maxChunkBytes) return cb(Object.assign(new Error('Chunk exceeds size limit'), { status: 413 }))
        hash.update(data); cb(null, data)
      } })
      const abort = () => limiter.destroy(Object.assign(new Error('Upload interrupted'), { status: 400 }))
      req.once('aborted', abort); req.once('error', abort)
      try {
        const writing = pipeline(limiter, createWriteStream(part, { flags: 'wx' }))
        if (req.aborted || req.destroyed) abort()
        else req.pipe(limiter)
        await writing
        if (!size) fail(400, 'Empty chunk')
        const digest = hash.digest('hex'), done = completedUploads.get(id)
        if (done) {
          if (done.total !== total || done.chunks[index]?.size !== size || done.chunks[index]?.digest !== digest) fail(409, 'Completed upload is immutable')
        } else {
          let bytes = size
          for (let i = 0; i < total; i++) if (i !== index) bytes += (await fileStat(pathFor(id, `${i}.chunk`)))?.size || 0
          if (bytes > MAX_UPLOAD_BYTES) fail(413, 'File exceeds 3GB limit')
          await rename(part, target)
        }
        return { ok: true, index }
      } finally {
        req.unpipe(limiter); req.removeListener('aborted', abort); req.removeListener('error', abort)
        if (!req.readableEnded) req.resume()
        await rm(part, { force: true })
      }
    })
  }
  async function completeUpload(body = {}) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) fail(400, 'Expected upload metadata')
    const id = uuid(body.uploadId), total = count(body.total), size = body.size
    if (!Number.isSafeInteger(size) || size <= 0) fail(400, 'Invalid upload size')
    if (size > MAX_UPLOAD_BYTES) fail(413, 'File exceeds 3GB limit')
    if (typeof body.name !== 'string' || !body.name.trim() || body.name.length > 1024) fail(400, 'Invalid file name')
    const name = basename(body.name)
    return locked(id, async () => {
      const done = completedUploads.get(id)
      if (done) {
        if (done.total !== total || done.size !== size || done.name !== name) fail(409, 'Completion metadata conflicts')
        return { uploadId: id, size }
      }
      touch(id, total)
      const missing = [], chunks = []
      let actual = 0
      for (let i = 0; i < total; i++) {
        const stat = await fileStat(pathFor(id, `${i}.chunk`))
        if (!stat) missing.push(i)
        else { if (stat.size > maxChunkBytes) fail(413, 'Chunk exceeds size limit'); actual += stat.size }
      }
      if (missing.length || actual !== size) fail(409, 'Missing chunks or size mismatch', { missing })
      const part = pathFor(id, 'assemble.part'), path = pathFor(id, 'upload')
      async function* bytes() {
        for (let i = 0; i < total; i++) {
          let chunkSize = 0
          const hash = createHash('sha256')
          for await (const data of createReadStream(pathFor(id, `${i}.chunk`))) { chunkSize += data.length; hash.update(data); yield data }
          chunks.push({ size: chunkSize, digest: hash.digest('hex') })
        }
      }
      try {
        await pipeline(bytes(), createWriteStream(part, { flags: 'wx' }))
        if ((await fileStat(part))?.size !== size) fail(409, 'Assembled size mismatch', { missing: [] })
        await rename(part, path)
        completedUploads.set(id, { path, name, size, created: now(), total, chunks })
        await Promise.all(Array.from({ length: total }, (_, i) => rm(pathFor(id, `${i}.chunk`), { force: true }).catch(() => {})))
        return { uploadId: id, size }
      } finally { await rm(part, { force: true }) }
    })
  }
  function normalizeInput(body = {}) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) fail(400, 'Expected job metadata')
    if (typeof body.campaignId !== 'string' || !/^[a-zA-Z0-9_-]{1,200}$/.test(body.campaignId)) fail(400, 'Invalid campaign ID')
    if ((body.url !== undefined) === (body.uploadId !== undefined)) fail(400, 'Exactly one of url or uploadId is required')
    for (const field of ['title', 'description']) if (body[field] !== undefined && typeof body[field] !== 'string') fail(400, `Invalid ${field}`)
    const result = { campaignId: body.campaignId, meta: { title: (body.title || '').slice(0, 300), description: (body.description || '').slice(0, 5000) } }
    if (body.url !== undefined) {
      if (typeof body.url !== 'string' || body.url.length > 8192 || !detectSource(body.url)) fail(400, 'Invalid or unsupported URL')
      result.url = body.url
    } else {
      result.uploadId = uuid(body.uploadId)
    }
    return result
  }
  async function validateSource(result) {
    if (!await validateCampaign(result.campaignId)) fail(404, 'Campaign not found')
    if (result.uploadId) {
      const upload = completedUploads.get(result.uploadId)
      if (!live(upload) || !await fileStat(upload.path)) fail(404, 'Upload not found or expired')
      result.videoPath = upload.path
    }
    return result
  }
  async function createJob(body) {
    const input = normalizeInput(body)
    const key = body.requestId === undefined ? null : uuid(body.requestId, 'request')
    const fingerprint = key && createHash('sha256').update(JSON.stringify([input.campaignId,
      input.url, input.uploadId, body.title ?? '', body.description ?? ''])).digest('hex')
    async function bind() {
      const previous = requests.get(key), job = jobs.get(previous)
      if (live(job)) {
        if (job.fingerprint !== fingerprint) fail(409, 'Request ID already used for different job inputs')
        return { jobId: previous }
      }
      await validateSource(input)
      const jobId = randomUUID()
      jobs.set(jobId, { ...input, key, fingerprint, created: now() })
      if (key) requests.set(key, jobId)
      return { jobId }
    }
    return key ? locked('job:' + key, bind) : bind()
  }
  async function resolveStream(query = {}) {
    let input
    if (query.jobId !== undefined) {
      if (typeof query.jobId !== 'string' || !UUID.test(query.jobId)) fail(400, 'Invalid job ID')
      const job = jobs.get(query.jobId)
      if (live(job)) {
        const { url, uploadId, videoPath, campaignId, meta } = job
        input = { url, uploadId, videoPath, campaignId, meta }
      }
      else {
        const legacy = pendingUploads.get(query.jobId)
        if (!live(legacy)) fail(404, 'Job not found or expired')
        const campaignId = legacy.campaignId || query.campaignId
        if (typeof campaignId !== 'string' || !/^[a-zA-Z0-9_-]{1,200}$/.test(campaignId) || !await validateCampaign(campaignId)) fail(400, 'Invalid campaign ID')
        input = { videoPath: legacy.path, campaignId, meta: { title: '', description: '' } }
      }
    } else input = await validateSource(normalizeInput(query))
    if (input.videoPath && !await fileStat(input.videoPath)) fail(404, 'Upload not found or expired')
    const path = input.videoPath
    if (path) activePaths.set(path, (activePaths.get(path) || 0) + 1)
    let released = false
    return { ...input, release() {
      if (released) return
      released = true
      if (path) { const n = activePaths.get(path) - 1; if (n) activePaths.set(path, n); else activePaths.delete(path) }
    } }
  }
  // One attempt owns the input lease, even if every subscriber disconnects.
  // Keep just the latest event for late subscribers, never an unbounded log.
  function startAttempt(owner, input, run) {
    const attempt = { running: true, listeners: new Set(), last: null }
    owner.attempt = attempt
    function emit(event, data) {
      attempt.last = { event, data }
      for (const send of attempt.listeners) send(event, data)
    }
    function finish(event, data) {
      attempt.running = false
      owner.created = now()
      input.release()
      emit(event, data)
      attempt.listeners.clear()
    }
    Promise.resolve().then(() => run({ ...input, onProgress: data => emit('progress', data) }))
      .then(result => finish('result', result),
        err => finish('error', creditPayload(err) ?? { error: err.message, retryToken: randomUUID() }))
    return attempt
  }
  function streamHandler(run, sendSSE) {
    return async (req, res) => {
      const query = req.query
      const owner = jobs.get(query.jobId) || pendingUploads.get(query.jobId) || {}
      const reusable = () => live(owner) && owner.attempt &&
        !(query.retry && owner.attempt.last?.event === 'error' && owner.attempt.last.data.retryToken === query.retry)
      let attempt
      try {
        if (!reusable()) {
          const input = await resolveStream(query)
          // Another subscriber can win the race while the file is being checked.
          if (res.destroyed) { input.release(); return }
          if (query.jobId && !live(owner)) { input.release(); fail(404, 'Job not found or expired') }
          if (reusable()) input.release()
          else startAttempt(owner, input, run)
        }
        attempt = owner.attempt
      } catch (err) { return res.status(err.status || 500).json({ error: err.message }) }

      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache',
        'Connection': 'keep-alive', 'X-Accel-Buffering': 'no' })
      res.flushHeaders()
      const hb = setInterval(() => {
        try { if (!res.destroyed) res.write(': hb\n\n') } catch { drop() }
      }, 15000)
      const detach = () => { clearInterval(hb); attempt.listeners.delete(send) }
      const drop = () => { detach(); res.destroy() }
      const send = (event, data) => {
        if (res.destroyed || res.writableEnded) return detach()
        try {
          sendSSE(res, event, data)
          if (event !== 'progress') { detach(); res.end() }
        } catch { drop() } // A failed connection is not a failed pipeline.
      }
      res.once('close', detach)
      res.once('error', drop)
      if (attempt.running) attempt.listeners.add(send)
      if (attempt.last) send(attempt.last.event, attempt.last.data)
    }
  }
  async function prepareUploadFile(source, workDir) {
    await mkdir(workDir, { recursive: true })
    const destination = join(workDir, 'video.mp4')
    await copyFile(source, destination, constants.COPYFILE_FICLONE)
    return destination
  }
  async function sweepOnce() {
    const protectedPaths = new Set(activePaths.keys())
    for (const [id, job] of jobs) {
      if (!live(job)) {
        jobs.delete(id)
        if (requests.get(job.key) === id) requests.delete(job.key)
      }
      else if (job.videoPath) protectedPaths.add(job.videoPath)
    }
    for (const [id, entry] of pendingUploads) {
      if (!live(entry)) delete entry.attempt
      if (!live(entry) && now() - entry.created >= STALE_MS && !protectedPaths.has(entry.path)) {
        // Legacy Multer names have no extension and are not matched by OWNED_FILE.
        // Only unlink a registered regular file directly inside our temp root.
        if (resolve(entry.path) === join(tmpDir, basename(entry.path)) && await fileStat(entry.path)) {
          await rm(entry.path, { force: true })
        }
        pendingUploads.delete(id)
      } else protectedPaths.add(entry.path)
    }
    for (const [id, entry] of completedUploads) {
      if (live(entry)) protectedPaths.add(entry.path)
      else if (!locks.has(id)) completedUploads.delete(id)
    }
    for (const [id, entry] of sessions) if (!live(entry) && !locks.has(id)) sessions.delete(id)
    let names
    try { names = await readdir(tmpDir) } catch (e) { if (e.code === 'ENOENT') return; throw e }
    for (const name of names) {
      const match = OWNED_FILE.exec(name)
      if (!match) continue
      const id = match[1].toLowerCase(), path = join(tmpDir, name)
      if (locks.has(id) || protectedPaths.has(path)) continue
      // Re-check references after asynchronous stat, before unlinking. Never recurse
      // or follow symlinks, and never touch pipeline directories/report media.
      const stat = await fileStat(path)
      if (!stat || now() - stat.mtimeMs < STALE_MS || locks.has(id) || activePaths.has(path)) continue
      if ([...jobs.values()].some(j => live(j) && j.videoPath === path) || [...completedUploads.values()].some(u => live(u) && u.path === path)) continue
      await rm(path, { force: true })
    }
  }
  function sweep() {
    if (!sweeping) sweeping = sweepOnce().finally(() => { sweeping = null })
    return sweeping
  }
  function startSweeper() {
    if (!timer) { timer = setInterval(() => { sweep().catch(() => {}) }, 10 * 60 * 1000); timer.unref() }
  }
  function stopSweeper() { clearInterval(timer); timer = null }
  const route = fn => async (req, res) => {
    try { res.json(await fn(req)) }
    catch (err) {
      if (!req.readableEnded) req.resume()
      if (!res.headersSent && !res.destroyed) res.status(err.status || 500).json({ error: err.status ? err.message : 'Upload operation failed', ...(err.missing ? { missing: err.missing } : {}) })
    }
  }
  router.post('/upload-chunk', route(receiveChunk))
  router.post('/upload-complete', route(req => completeUpload(req.body)))
  router.post('/jobs', route(req => createJob(req.body)))
  return { router, completedUploads, jobs, streamHandler, resolveStream, prepareUploadFile, createJob, completeUpload, sweep, startSweeper, stopSweeper }
}
