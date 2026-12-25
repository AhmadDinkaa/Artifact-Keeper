import { participants } from '../participants.js'

export function createPlayableConfig({
  participantIds = ['witch','knight','king'],
  firstHintMs = 0,
  idleHintMs = 5000,
  replay = true,
  ctaUrl = null,
  backgroundLoop = null,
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
