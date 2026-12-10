// Old custom reports used "pass" for both a satisfied rule and a supported answer.
// Don't guess which it was from prose, or rewrite historical evidence.
export function checklistSummary(result) {
  const items=result.analysis?.checklist || []
  const legacy=result.kind==='custom' && result.analysis?.gradingVersion!==2
  const questions=items.filter(item=>['answered','unanswered'].includes(item.status))
  const answered=questions.filter(item=>item.status==='answered').length
  const rules=legacy ? [] : items.filter(item=>!questions.includes(item))
  const missing=rules.filter(item=>item.status!=='pass')
  const passed=rules.length-missing.length
  const score=rules.length ? Math.round(100*passed/rules.length) : null
  const issues=legacy ? 0 : missing.length+questions.length-answered
  const questionLabel=questions.length ? answered+'/'+questions.length+' questions answered' : ''
  const headline=legacy ? 'Legacy report · not scored' : rules.length ? passed+'/'+rules.length+' Passed' : 'No scored requirements'
  const historyLabel=legacy ? 'LEGACY · NOT SCORED' : [
    rules.length ? (missing.length ? missing.length+' REQUIREMENT'+(missing.length===1?'':'S')+' MISSING' : (questions.length?'REQUIREMENTS MET':'ALL CLEAR')) : '',
    questionLabel.toUpperCase(),
  ].filter(Boolean).join(' · ') || 'NO VERDICTS'
  return {legacy,passed,missing,score,issues,questionLabel,headline,historyLabel}
}
