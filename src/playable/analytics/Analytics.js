export class Analytics {
  #events = []
  #listeners = new Set()
  #disposed = false

  constructor({now = ()=>performance.now(), timestamp = ()=>new Date().toISOString(),
    id = ()=>globalThis.crypto.randomUUID?.() ?? Array.from(
      globalThis.crypto.getRandomValues(new Uint32Array(4)),value=>value.toString(16).padStart(8,'0')).join(''),
  } = {}) {
    this.now = now
    this.timestamp = timestamp
    this.id = id
    this.started = now()
    this.sessionId = id()
    this.startRound()
  }

  startRound() {
    if(!this.#disposed) this.roundId = this.id()
    return this.roundId
  }

  emit(name,data = {}) {
    if(this.#disposed) return
    const event = {name,sessionId:this.sessionId,roundId:this.roundId,timestamp:this.timestamp(),
      elapsedMs:this.elapsedMs,data:structuredClone(data)}
    this.#events.push(event)
    for(const listener of [...this.#listeners]) listener(structuredClone(event))
  }

  subscribe(listener) {
    if(!this.#disposed) this.#listeners.add(listener)
    return ()=>this.#listeners.delete(listener)
  }

  get elapsedMs() {return Math.round((this.ended ?? this.now())-this.started)}
  history() {return structuredClone(this.#events)}
  snapshot() {
    return {sessionId:this.sessionId,roundId:this.roundId,durationMs:this.elapsedMs,events:this.history()}
  }
  exportJSON() {return JSON.stringify(this.snapshot(),null,2)}

  dispose() {
    if(this.#disposed) return
    this.ended = this.now()
    this.#disposed = true
    this.#listeners.clear()
  }
}
