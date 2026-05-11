import { readFile, writeFile } from 'fs/promises'
import { PATHS, API_PRICING, CLAUDE_MODEL } from '../config.js'

let writeQueue = Promise.resolve()

export function calculateCost(usage) {
  if (!usage) return 0
  const inputCost = (usage.input_tokens || 0) / 1_000_000 * API_PRICING.inputPerMTok
  const outputCost = (usage.output_tokens || 0) / 1_000_000 * API_PRICING.outputPerMTok
  return Math.round((inputCost + outputCost) * 1_000_000) / 1_000_000 // avoid floating point noise
}

export function logApiUsage({ type, usage }) {
  if (!usage) return
  const entry = {
    timestamp: new Date().toISOString(),
    type,
    model: CLAUDE_MODEL,
    input_tokens: usage.input_tokens || 0,
    output_tokens: usage.output_tokens || 0,
    cost_usd: calculateCost(usage),
  }

  writeQueue = writeQueue.then(async () => {
    let log = []
    try {
      const raw = await readFile(PATHS.apiUsage, 'utf8')
      log = JSON.parse(raw)
    } catch { /* empty or missing */ }
    log.push(entry)
    // Keep last 1000 entries
    if (log.length > 1000) log = log.slice(-1000)
    await writeFile(PATHS.apiUsage, JSON.stringify(log, null, 2))
  }).catch(err => {
    console.error('Failed to log API usage:', err.message)
  })
}

export async function getUsageStats() {
  let log = []
  try {
    const raw = await readFile(PATHS.apiUsage, 'utf8')
    log = JSON.parse(raw)
  } catch { return emptyStats() }

  const now = Date.now()
  const sevenDaysAgo = now - 7 * 24 * 60 * 60 * 1000

  let totalCalls = log.length
  let totalInputTokens = 0
  let totalOutputTokens = 0
  let totalCostUsd = 0
  let last7d = { calls: 0, costUsd: 0 }

  for (const entry of log) {
    totalInputTokens += entry.input_tokens || 0
    totalOutputTokens += entry.output_tokens || 0
    totalCostUsd += entry.cost_usd || 0

    if (new Date(entry.timestamp).getTime() > sevenDaysAgo) {
      last7d.calls++
      last7d.costUsd += entry.cost_usd || 0
    }
  }

  return {
    totalCalls,
    totalInputTokens,
    totalOutputTokens,
    totalCostUsd: Math.round(totalCostUsd * 100) / 100,
    last7Days: {
      calls: last7d.calls,
      costUsd: Math.round(last7d.costUsd * 100) / 100,
    },
    lastCall: log.length > 0 ? log[log.length - 1].timestamp : null,
  }
}

function emptyStats() {
  return {
    totalCalls: 0,
    totalInputTokens: 0,
    totalOutputTokens: 0,
    totalCostUsd: 0,
    last7Days: { calls: 0, costUsd: 0 },
    lastCall: null,
  }
}
