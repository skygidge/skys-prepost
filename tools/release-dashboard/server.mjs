import http from 'node:http';
import { readFile, lstat } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { resolve, dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
export function parseReviews(markdown) {
  const start = /^### Review log[^\n]*$/m.exec(markdown);
  if (!start) return [];
  const section = markdown.slice(start.index + start[0].length).split(/^---\s*$/m)[0];
  const entries = [...section.matchAll(/^#### CP([1-5]) review:([^\n]*)\n?([\s\S]*?)(?=^#### |$(?![\s\S]))/gm)];
  return entries.map(m => {
    const firstVerdict = /\b(NO-GO|FIX NEEDED|PASS|GO)\b/.exec(m[2]);
    const verdict = ['NO-GO', 'FIX NEEDED', 'PASS', 'GO'].find(value => new RegExp(`\\b${value}\\b`).test(m[2]));
    return { checkpoint: Number(m[1]), checkedAt: m[2].slice(0, firstVerdict?.index ?? m[2].length).trim().replace(/:\s*$/, ''), verdict: verdict ?? 'UNKNOWN', text: m[0].trimEnd() };
  });
}

export async function downloadMetrics(root, now = Date.now()) {
  const files = await Promise.all(Array.from({ length: 8 }, async (_, n) => {
    try { const stat = await lstat(join(root, 'models', `range-${n}.bin`)); return stat.isFile() ? stat : null; } catch { return null; }
  }));
  const present = files.filter(Boolean);
  const bytes = present.reduce((sum, file) => sum + file.size, 0);
  const expectedBytes = 1533774781;
  const births = present.map(f => f.birthtimeMs).filter(t => t > 0 && t < now);
  const startedAt = births.length ? Math.min(...births) : null;
  const seconds = startedAt ? (now - startedAt) / 1000 : 0;
  const bytesPerSecond = seconds > 0 ? bytes / seconds : null;
  return { bytes, expectedBytes, partsPresent: present.length, estimated: true, startedAt: startedAt ? new Date(startedAt).toISOString() : null, bytesPerSecond, etaMinutes: bytes >= expectedBytes ? 0 : bytesPerSecond ? (expectedBytes - bytes) / bytesPerSecond / 60 : null };
}

async function readStatus(root) {
  let state = {}, feedError = null, reviewError = null, reviews = [];
  try { state = JSON.parse(await readFile(join(root, 'data/release-status.json'), 'utf8')); if (!state || Array.isArray(state) || typeof state !== 'object') throw new Error(); } catch { state = {}; feedError = 'Status feed unavailable; waiting for a valid update.'; }
  try { reviews = parseReviews(await readFile(join(root, 'HANDOFF.md'), 'utf8')); } catch { reviewError = 'Review log unavailable.'; }
  const checkpoints = Array.from({ length: 5 }, (_, i) => {
    const checkpoint = i + 1;
    const review = reviews.filter(r => r.checkpoint === checkpoint).at(-1);
    return { checkpoint, status: review?.verdict ?? 'NOT REVIEWED', checkedAt: review?.checkedAt ?? null };
  });
  return { ...state, feedError, reviewError, reviews, checkpoints, download: await downloadMetrics(root), checkedAt: new Date().toISOString() };
}

function localHost(value) { return /^(localhost|127\.0\.0\.1)(?::\d{1,5})?$/i.test(value ?? ''); }
export function createDashboardServer({ root = resolve(here, '../..') } = {}) {
  return http.createServer(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Content-Security-Policy', "default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'");
    const send = (code, body, type = 'text/plain; charset=utf-8') => { res.writeHead(code, { 'Content-Type': type }); res.end(body); };
    if (!localHost(req.headers.host)) return send(403, 'Localhost only');
    if (req.headers.origin) {
      try { const origin = new URL(req.headers.origin); if (origin.protocol !== 'http:' || origin.host !== req.headers.host) return send(403, 'Origin denied'); } catch { return send(403, 'Origin denied'); }
    }
    if (req.headers['sec-fetch-site'] === 'cross-site') return send(403, 'Cross-site request denied');
    if (req.method !== 'GET') { res.setHeader('Allow', 'GET'); return send(405, 'GET only'); }
    try {
      if (req.url === '/') return send(200, await readFile(join(here, 'index.html'), 'utf8'), 'text/html; charset=utf-8');
      if (req.url === '/presentation.mjs') return send(200, await readFile(join(here, 'presentation.mjs'), 'utf8'), 'text/javascript; charset=utf-8');
      if (req.url === '/api/status') return send(200, JSON.stringify(await readStatus(root)), 'application/json; charset=utf-8');
      return send(404, 'Not found');
    } catch { return send(503, 'Dashboard temporarily unavailable'); }
  });
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const server = createDashboardServer();
  server.on('error', error => { console.error(error.message); process.exitCode = 1; });
  server.listen(3003, '127.0.0.1', () => console.log('Release dashboard: http://localhost:3003 (local only)'));
}
