import { Howl, Howler } from 'howler'
import { revealSounds } from './revealSounds'
const tracks = import.meta.glob('./assets/audio/music.mp3',{eager:true,query:'?url',import:'default'})
export const errorFeedbackVolume = .33

const notes = {
  pickup:[523,659], reveal:[523,659,784,1047],
  victory:[392,523,659,784,1047,1319,1568]
}

export class SoundManager {
  muted = false
  effects = new Map()
  active = new Set()
  loading = new Map()
  effectsVolume = 1

  constructor({recordedAudio = true, backgroundLoop = null} = {}) {
    this.volume = .72
    this.controller = new AbortController()
    const url = backgroundLoop?.url || (recordedAudio && Object.values(tracks)[0])
    if(url) this.music = new Howl({src:[url],format:backgroundLoop?.format,loop:true,
      volume:(backgroundLoop?.volume ?? .26)*this.volume,onload:()=>this.sync(),
      onloaderror:()=>{this.music?.unload(); this.music=null},
      onplayerror:()=>this.music?.once('unlock',()=>this.sync())})
    const samples = recordedAudio ? Object.entries(revealSounds) : []
    this.revealsReady = Promise.all(samples.map(([id,config])=>this.loadReveal(id,config)))
    const options = {signal:this.controller.signal}
    const unlock = event=>{
      this.started = true
      if(!Howler.ctx) Howler.volume()
      Howler.ctx?.resume().catch(()=>{})
      if(event.target.id!=='sound') this.sync()
    }
    window.addEventListener('pointerdown',unlock,options)
    window.addEventListener('keydown',unlock,options)
    document.addEventListener('visibilitychange',()=>this.sync(),options)
    this.sync()
  }

  loadReveal(id,{url,volume}) {
    return new Promise(resolve=>{
      const howl = new Howl({
        src:[url],volume,preload:false,
        onload:()=>{
          this.loading.delete(howl)
          this.effects.set('reveal.'+id,{howl,volume})
          resolve()
        },
        onloaderror:()=>{
          this.loading.delete(howl)
          howl.unload()
          resolve()
        },
      })
      this.loading.set(howl,resolve)
      howl.load()
    })
  }

  sync() {
    const silent = this.muted || this.suspended || document.hidden
    if(this.controller.signal.aborted) return
    this.music?.mute(silent)
    if(silent) {
      this.music?.pause()
      for(const {howl} of this.effects.values()) howl.stop()
      for(const tone of this.active) tone.stop()
    } else if(this.started && this.music && this.music.state()==='loaded' && !this.music.playing()) this.music.play()
  }

  setPaused(paused) {
    this.suspended = paused
    this.sync()
  }

  play(type,id) {
    if(this.controller.signal.aborted || this.muted || this.suspended || document.hidden) return
    const sample = this.effects.get(type+'.'+id) || this.effects.get(type)
    if(sample && Howler.ctx?.state==='running') return sample.howl.volume(sample.volume*this.effectsVolume*this.volume).play()
    // Keep the original procedural reveal as a fallback for unavailable samples.
    const ctx = Howler.ctx
    if(!ctx || ctx.state!=='running' || !Howler.masterGain) return
    if(type==='error') return this.playSoftError(ctx)
    notes[type].forEach((frequency,index)=>{
      const start = ctx.currentTime + index*(type==='pickup'?.046:.105)
      const length = type==='pickup'?.16:.4
      const tone = ctx.createOscillator()
      const gain = ctx.createGain()
      tone.frequency.value = frequency
      gain.gain.setValueAtTime(0,start)
      gain.gain.linearRampToValueAtTime(.085,start+.018)
      gain.gain.exponentialRampToValueAtTime(.0001,start+length)
      tone.connect(gain).connect(this.output(ctx))
      this.active.add(tone)
      tone.onended = ()=>{
        tone.disconnect()
        gain.disconnect()
        this.active.delete(tone)
      }
      tone.start(start)
      tone.stop(start+length)
    })
  }

  playSoftError(ctx) {
    const start = ctx.currentTime
    const end = start+.185
    const tone = ctx.createOscillator()
    const gain = ctx.createGain()
    tone.type = 'triangle'
    tone.frequency.setValueAtTime(480,start)
    tone.frequency.exponentialRampToValueAtTime(310,start+.09)
    tone.frequency.exponentialRampToValueAtTime(245,end)
    gain.gain.setValueAtTime(0,start)
    gain.gain.linearRampToValueAtTime(errorFeedbackVolume,start+.014)
    gain.gain.exponentialRampToValueAtTime(errorFeedbackVolume*.33,start+.074)
    gain.gain.exponentialRampToValueAtTime(.0001,end)
    tone.connect(gain).connect(this.output(ctx))
    this.active.add(tone)
    tone.onended = ()=>{
      tone.disconnect()
      gain.disconnect()
      this.active.delete(tone)
    }
    tone.start(start)
    tone.stop(end)
  }

  output(ctx) {
    if(!this.bus || this.bus.context!==ctx) {
      this.bus?.disconnect()
      this.bus = ctx.createGain()
      this.bus.gain.value = this.volume
      this.bus.connect(Howler.masterGain)
    }
    return this.bus
  }

  destroy() {
    if(this.controller.signal.aborted) return
    this.controller.abort()
    for(const tone of this.active) tone.stop()
    this.active.clear()
    this.bus?.disconnect()
    for(const [howl,resolve] of this.loading) {
      howl.unload()
      resolve()
    }
    this.loading.clear()
    this.music?.unload()
    for(const {howl} of this.effects.values()) howl.unload()
  }
}

