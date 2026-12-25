import { owners, shelfIds, shelfParticipants } from '../participants'

export function playableLayout(participants) {
  const count = participants.length
  const shelf = shelfParticipants(participants)
  const four = count===4
  const portrait = {characters:[],items:[],characterScale:1.5,itemScale:1.36}
  const landscape = {characters:[],items:[],characterScale:1.16,itemScale:1.06}

  participants.forEach(({id},index)=>{
    const position = index/(count-1)
    const center = Math.sin(Math.PI*position)
    portrait.characters[owners.indexOf(id)] = [.21+.58*position,1035+48*center,four ? .62 : .80]
    landscape.characters[owners.indexOf(id)] = [.31+.53*position,720+20*center,four ? .76 : 1.00]
  })
  shelf.forEach(({itemId},index)=>{
    const position = index/(count-1)
    const rotation = index%2 ? .08 : -.06
    const size = itemId==='king' ? .86 : itemId==='knight' ? 1.13 : 1
    portrait.items[shelfIds.indexOf(itemId)] = [178+412*position,1253,(four ? 100 : 115)*size,rotation]
    landscape.items[shelfIds.indexOf(itemId)] = [.49,.17+.66*position,(four ? .25 : .33)*size,rotation]
  })
  return {portrait,landscape}
}
