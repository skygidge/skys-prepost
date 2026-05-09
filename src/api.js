const BASE = '/api'

export async function getCampaigns() {
  const res = await fetch(`${BASE}/campaigns`)
  if (!res.ok) throw new Error('Failed to fetch campaigns')
  return res.json()
}

export async function analyze(payload) {
  const res = await fetch(`${BASE}/analyze`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!res.ok) throw new Error('Analysis failed')
  return res.json()
}
