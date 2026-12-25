// Rows preserve the legacy character layout order. Slot is the legacy shelf row.
export const participants = [
  ['witch',2], ['knight',8], ['pirate',4], ['ranger',6], ['king',0],
  ['wizard',9], ['smith',5], ['bard',1], ['vampire',7], ['rogue',3],
].map(([id,slot])=>({id,itemId:id,slot}))

export const owners = participants.map(({id})=>id)
export const shelfParticipants = entries=>[...entries].sort((a,b)=>a.slot-b.slot)
export const shelfIds = shelfParticipants(participants).map(({itemId})=>itemId)
