export class PlayableTutorial {
  constructor(game) {
    this.game = game
  }

  layout(changed) {
    if(changed) this.game.hint.stop()
    if(this.started || this.frame) return
    this.frame = requestAnimationFrame(()=>{
      this.frame = requestAnimationFrame(()=>{
        this.frame = null
        this.started = true
        this.readyAt = performance.now()
        this.game.onEvent?.('field_ready')
        this.schedule(this.interacted ? this.game.idleHintMs : this.game.firstHintMs)
      })
    })
  }

  interrupt() {
    this.interacted = true
    this.cancelTimer()
    this.game.hint.stop()
  }

  idle() {
    if(this.interacted) this.schedule(this.game.idleHintMs)
  }

  schedule(delay) {
    const game = this.game
    if(!this.started || game.phase!=='playing' || game.drag || game.waitingForFinal) return
    this.cancelTimer()
    this.scheduledDelayMs = this.remaining = delay
    if(!game.paused) this.arm()
  }

  arm() {
    this.deadline = performance.now()+this.remaining
    this.timer = setTimeout(()=>{
      this.timer = null
      this.remaining = undefined
      this.game.showHint()
      this.schedule(this.game.idleHintMs)
    },this.remaining)
  }

  setPaused(paused) {
    if(paused && this.timer!=null) {
      this.remaining = Math.max(0,this.deadline-performance.now())
      clearTimeout(this.timer)
      this.timer = null
    } else if(!paused && this.timer==null && this.remaining!==undefined) this.arm()
  }

  cancelTimer() {
    clearTimeout(this.timer)
    this.timer = null
    this.remaining = undefined
  }

  stop() {
    if(this.frame) cancelAnimationFrame(this.frame)
    this.frame = null
    this.cancelTimer()
    this.game.hint?.stop()
  }
}
