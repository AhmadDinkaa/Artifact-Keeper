import { participants } from '../participants.js'

const mp3 = typeof __PLAYABLE_MP3_URL__==='string' ? __PLAYABLE_MP3_URL__ : null
const marketDay = {
  url:mp3 ?? new URL('../assets/audio/market-day-loop.opus',import.meta.url).href,
  format:[mp3 ? 'mp3' : 'opus'],
  volume:.15,
  fadeInMs:650,
  duckFactor:.38,
}

export function createPlayableConfig({
  participantIds = ['witch','knight','king'],
  firstHintMs = 400,
  idleHintMs = 5000,
  replay = true,
  ctaUrl = null,
  backgroundLoop = marketDay,
} = {}) {
  if(!Array.isArray(participantIds) || ![3,4].includes(participantIds.length) ||
    new Set(participantIds).size!==participantIds.length) {
    throw new Error('Playable requires three or four unique participant IDs')
  }
  const activeParticipants = Array.from(participantIds,id=>{
    const participant = participants.find(entry=>entry.id===id)
    if(!participant) throw new Error('Unknown playable participant: '+String(id))
    return participant
  })
  return {
    participantIds:[...participantIds],participants:activeParticipants,firstHintMs,idleHintMs,
    replay,ctaUrl,backgroundLoop,
  }
}

export const playableConfig = createPlayableConfig()
