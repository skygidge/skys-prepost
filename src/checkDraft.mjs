export function presetText(preset) {
  if (!preset) return ''
  if (typeof preset.brief === 'string') return preset.brief
  return (preset.checklist || preset.items || []).map(row => {
    if (typeof row === 'string') return row
    const placement = row.suggested_placement ? ' — '+row.suggested_placement : ''
    return (row.required ? 'Required: ' : 'Optional: ')+(row.point || row.item || '')+placement
  }).join('\n')
}

export async function resolvePreset({preset, brief, title = '', requestId}, save) {
  if (!brief?.trim()) throw new Error('Enter your requirements first.')
  if (preset && brief === presetText(preset)) return preset
  return save({name:title.trim(), brief, requestId})
}
