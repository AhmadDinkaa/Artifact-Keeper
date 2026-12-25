export function sessionMetrics({events,durationMs,activePlaytimeMs = 0}) {
  const count = name=>events.filter(event=>event.name===name).length
  const correctMatches = count('pair_completed')
  const incorrectDrops = count('incorrect_drop')
  const attempts = correctMatches+incorrectDrops
  const completed = count('game_completed')>0
  return {
    timeToFirstInteractionMs:events.find(event=>event.name==='first_interaction')?.elapsedMs ?? null,
    activePlaytimeMs,sessionDurationMs:durationMs,correctMatches,incorrectDrops,completed,
    ctaClicked:count('cta_click')>0,
    matchSuccessRate:attempts ? correctMatches/attempts : null,
  }
}

export function aggregateMetrics(sessions) {
  const ready = sessions.filter(session=>session.events.some(event=>event.name==='playable_ready'))
  const engaged = ready.filter(session=>sessionMetrics(session).timeToFirstInteractionMs!==null)
  const completed = ready.filter(session=>sessionMetrics(session).completed)
  const shown = ready.filter(session=>session.events.some(event=>event.name==='endcard_shown'))
  const clicked = shown.filter(session=>sessionMetrics(session).ctaClicked)
  const rate = (count,total)=>total ? count/total : null
  return {
    readySessions:ready.length,endCardSessions:shown.length,
    engagementRate:rate(engaged.length,ready.length),
    completionRate:rate(completed.length,ready.length),
    endCardCtr:rate(clicked.length,shown.length),
  }
}
