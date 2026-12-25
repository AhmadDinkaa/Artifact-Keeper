import { FinaleScreen } from '../Interface'

export class EndCard extends FinaleScreen {
  extraImages = []

  constructor(url,restart,{adapter,destination,replay,onEvent}) {
    super(url)
    this.adapter = adapter
    this.destination = destination
    this.onEvent = onEvent
    this.cta = this.screen.querySelector('#ad-cta')
    this.replay = this.screen.querySelector('#ad-replay')
    this.replay.hidden = !replay
    this.replay.onclick = ()=>{if(!this.paused) restart()}
    this.cta.onclick = event=>{if(event.isTrusted) this.open()}
  }

  show() {
    this.cta.style.setProperty('--ad-button','url("'+this.url('ui.primary')+'")')
    super.show()
  }

  activate() {
    this.screen.classList.add('ad-ready')
    this.cta.disabled = !this.destination
    this.replay.disabled = false
  }

  open() {
    if(this.cta.disabled || this.opened || this.paused) return
    this.opened = true
    this.onEvent?.('cta_click')
    try {
      this.adapter.open(this.destination)
    } catch(error) {
      this.opened = false
      this.onEvent?.('cta_open_failed')
      console.error('Could not open playable CTA',error)
    }
  }

  hide() {
    this.cta.disabled = this.replay.disabled = true
    this.opened = false
    this.screen.classList.remove('ad-ready')
    super.hide()
  }

  setPaused(paused) {
    this.paused = paused
    super.setPaused(paused)
  }

  dispose() {
    super.dispose()
    this.cta.onclick = this.replay.onclick = null
  }
}
