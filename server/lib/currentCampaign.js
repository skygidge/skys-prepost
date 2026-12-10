import { basename, join } from 'node:path'

export function campaignPath(dir,id) {
  return typeof id === 'string' && id && id === basename(id) ? join(dir,id+'.json') : null
}

// The seed is authoritative only for this built-in, not for names or copies.
export async function currentCampaign(stored) {
  if (stored.id !== 'deep-integration-xinkai' || stored.kind === 'custom') return stored
  const { default: canonical } = await import('../../seed/campaigns/deep-integration-xinkai.json', {with:{type:'json'}})
  return {...stored,...canonical}
}

// Used when building a new report, never when reading saved history.
export function campaignResultFields(kind, {analysis, answers}) {
  if (kind === 'deep-integration') return {kind, rulesVersion:3, analysis, answers}
  if (kind === 'custom') return {kind, analysis}
  return {analysis}
}
