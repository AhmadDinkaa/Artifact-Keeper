export { revealSounds } from './revealSounds'

const tracks = import.meta.glob('./assets/audio/music.mp3',{eager:true,query:'?url',import:'default'})
export const originalMusic = Object.values(tracks)[0]
