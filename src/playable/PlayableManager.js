import { mount } from '../mount'
import { BrowserAdapter, MraidAdapter } from './AdAdapters'
import { EndCard } from './EndCard'
import { playableLayout } from './playableLayout'

export class PlayableManager {
  constructor(config,adapter = window.mraid ? new MraidAdapter(window.mraid) : new BrowserAdapter()) {
    this.lifecycle = new AbortController()
    const options = {signal:this.lifecycle.signal}
    this.adapter = adapter
    this.config = config
    this.destination = this.ctaDestination()
    document.addEventListener('visibilitychange',()=>this.sync(),options)
    window.addEventListener('pagehide',event=>{
      if(!event.persisted) return this.dispose()
      this.pageHidden = true
      this.sync()
    },options)
    window.addEventListener('pageshow',()=>{
      this.pageHidden = false
      this.sync()
    },options)
    this.disconnect = adapter.connect(status=>{
      this.status = status
      this.sync()
    })
  }

  get game() {return this.instance?.game}

  ctaDestination() {
    const address = this.config.ctaUrl ?? import.meta.env.VITE_PLAYABLE_CTA_URL
    if(address) {
      try {
        const url = new URL(address)
        if(url.protocol==='https:' || url.protocol==='http:') return url.href
      } catch {}
      return null
    }
    if(import.meta.env.DEV && this.adapter instanceof BrowserAdapter) {
      return new URL('./playable.html#cta-preview',window.location.href).href
    }
    return null
  }

  sync() {
    if(this.lifecycle.signal.aborted || !this.status?.ready) return
    const paused = !this.status.viewable || document.hidden || Boolean(this.pageHidden)
    if(!this.instance) {
      const {participants,firstHintMs,idleHintMs,backgroundLoop,replay} = this.config
      this.instance = mount({
        participants,firstHintMs,idleHintMs,backgroundLoop,
        layout:playableLayout(participants),
        editor:false,
        recordedAudio:false,
        createFinale:(url,restart)=>new EndCard(url,restart,{
          adapter:this.adapter,destination:this.destination,replay,
        }),
        onGame:()=>this.sync(),
      })
    }
    this.game?.setPaused(paused)
  }

  dispose() {
    if(this.lifecycle.signal.aborted) return
    this.lifecycle.abort()
    this.disconnect?.()
    this.instance?.dispose()
    this.instance = null
  }
}
