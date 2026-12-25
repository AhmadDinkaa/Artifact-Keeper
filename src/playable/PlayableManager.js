import { mount } from '../mount'
import { BrowserAdapter, MraidAdapter } from './AdAdapters'
import { EndCard } from './EndCard'
import { playableLayout } from './playableLayout'
import { PlayableTutorial } from './PlayableTutorial'
import { Analytics } from './analytics/Analytics'

export class PlayableManager {
  constructor(config,adapter = window.mraid ? new MraidAdapter(window.mraid) : new BrowserAdapter()) {
    this.lifecycle = new AbortController()
    const options = {signal:this.lifecycle.signal}
    this.adapter = adapter
    this.config = config
    this.analytics = new Analytics()
    this.activeTotal = 0
    this.roundActive = 0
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

  analyticsSnapshot() {
    const running = this.activeSince===undefined ? 0 : performance.now()-this.activeSince
    return {...this.analytics.snapshot(),activePlaytimeMs:Math.round(this.activeTotal+running)}
  }

  trackActive(active) {
    if(active && this.activeSince===undefined) this.activeSince = performance.now()
    if(!active && this.activeSince!==undefined) {
      const elapsed = performance.now()-this.activeSince
      this.activeTotal += elapsed
      this.roundActive += elapsed
      this.activeSince = undefined
    }
  }

  record(name,data = {}) {
    if(name==='field_ready') return this.checkReady()
    if(name==='layout') {
      if(!this.ready) return this.checkReady()
      if(this.orientation===data.orientation) return
      this.orientation = data.orientation
      name = 'orientation_changed'
    }
    if(!this.ready) {
      if(name==='first_interaction') this.pendingInteraction = true
      return
    }
    if(name==='first_interaction') {
      if(this.interacted) return
      this.interacted = true
    }
    if(name==='game_completed') {
      this.trackActive(false)
      data = {...data,roundDurationMs:Math.round(performance.now()-this.roundStarted),
        activeRoundMs:Math.round(this.roundActive)}
    }
    this.analytics.emit(name,{pairs:this.config.participants.length,orientation:this.orientation,...data})
    if(name==='replay') {
      this.analytics.startRound()
      this.roundStarted = performance.now()
      this.roundActive = 0
      this.trackActive(!this.paused)
    }
  }

  checkReady() {
    if(this.ready || this.paused || !this.game?.tutorial.started) return
    this.ready = true
    this.orientation = this.game.layout.mode
    this.roundStarted = performance.now()
    this.trackActive(true)
    this.record('playable_ready')
    if(this.pendingInteraction) this.record('first_interaction')
  }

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
    const changed = this.paused!==paused
    this.paused = paused
    if(changed && this.ready) {
      this.trackActive(!paused && this.game?.phase==='playing' &&
        this.game.completed<this.config.participants.length)
      this.record(paused ? 'ad_hidden' : 'ad_visible')
    }
    if(!this.instance) {
      const {participants,firstHintMs,idleHintMs,backgroundLoop,replay} = this.config
      this.instance = mount({
        participants,firstHintMs,idleHintMs,backgroundLoop,
        layout:playableLayout(participants),
        editor:false,
        recordedAudio:false,
        createTutorial:game=>new PlayableTutorial(game),
        onEvent:(name,data)=>this.record(name,data),
        createFinale:(url,restart)=>new EndCard(url,restart,{
          adapter:this.adapter,destination:this.destination,replay,
          onEvent:(name,data)=>this.record(name,data),
        }),
        onGame:()=>this.sync(),
      })
    }
    this.game?.setPaused(paused)
    this.checkReady()
  }

  dispose() {
    if(this.lifecycle.signal.aborted) return
    this.lifecycle.abort()
    this.trackActive(false)
    this.analytics.dispose()
    this.disconnect?.()
    this.instance?.dispose()
    this.instance = null
  }
}
