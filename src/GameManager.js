import { participants } from './participants'
import { Sprite } from 'pixi.js'
import { gsap } from 'gsap'
import { Characters, ItemShelf } from './Actors'
import { GameHUD, Packshot, TutorialHint } from './Interface'
import { stageImages, finalImages } from './ResourceLibrary'
import { SceneLayout } from './SceneLayout'
import { VictoryTransition } from './VictoryTransition'

export class GameManager {
  constructor(app,resources,sound) {
    this.controller = new AbortController()
    const {signal} = this.controller
    this.resources = resources
    const images = resources.images
    const url = id=>resources.urls.get(id)
    this.app = app
    this.sound = sound
    this.board = document.querySelector('#game')
    this.hud = new GameHUD(url,sound)
    this.final = new Packshot(url,()=>this.start())
    this.images = images
    this.transition = new VictoryTransition(app,this.board,images.get('item.witch'))
    this.board.addEventListener('pointerdown',()=>this.stopHint(),{capture:true,signal})
    this.board.addEventListener('pointerup',()=>this.teach(),{signal})
    this.start()
    const canvas = app.view
    canvas.onpointerdown = e=>this.begin(e)
    canvas.onpointermove = e=>this.move(e)
    canvas.onpointerup = e=>this.end(e)
    canvas.onpointercancel = canvas.onlostpointercapture = e=>this.end(e,true)
    window.addEventListener('blur',()=>this.end(null,true),{signal})
    this.observer = new ResizeObserver(()=>this.resize())
    this.observer.observe(this.board.parentElement)
  }

  start() {
    this.finalRetry?.remove()
    this.finalRetry = null
    this.transition.stop()
    this.stopHint()
    this.final.hide()
    if(this.shelf) {
      for(const item of this.shelf.items) gsap.killTweensOf(item.position)
      for(const child of this.app.stage.removeChildren()) child.destroy({children:true})
    }
    this.completed = 0
    this.phase = 'playing'
    this.revealed = new Set()
    this.hud.progress(0,participants.length)
    this.characters = new Characters(this.images)
    this.shelf = new ItemShelf(this.images)
    this.hint = new TutorialHint(this.images)
    this.cabinet = new Sprite()
    this.app.stage.addChild(this.characters,this.cabinet,this.shelf,this.hint)
    this.resize()
  }

  dispose() {
    if(this.controller.signal.aborted) return
    this.controller.abort()
    this.observer.disconnect()
    this.stopHint()
    this.final.hide()
    this.finalRetry?.remove()
    this.orientationRetry?.remove()
    this.transition.dispose()
    this.hud.dispose()
    this.final.again.onclick = null
    const canvas = this.app.view
    canvas.onpointerdown = canvas.onpointermove = canvas.onpointerup = null
    canvas.onpointercancel = canvas.onlostpointercapture = null
  }

  recovery(label,action) {
    const button = document.createElement('button')
    button.className = 'load-retry'
    button.textContent = label
    button.onclick = action
    this.board.append(button)
    return button
  }

  resize() {
    if(this.controller.signal.aborted) return
    this.end(null,true)
    const layout = new SceneLayout(this.board.parentElement,this.layoutConfig)
    const ids = stageImages(layout.wide)
    if(!this.resources.ready(ids)) {
      if(this.awaitingOrientation===layout.wide || this.orientationRetry?.wide===layout.wide) return
      const request = this.resources.load(ids)
      this.awaitingOrientation = layout.wide
      this.orientationRequest = request
      request.then(()=>{
        if(this.orientationRequest!==request) return
        this.awaitingOrientation = undefined
        this.resize()
      }).catch(()=>{
        if(this.controller.signal.aborted || this.orientationRequest!==request) return
        this.awaitingOrientation = undefined
        if(new SceneLayout(this.board.parentElement).wide!==layout.wide) return
        this.orientationRetry?.remove()
        this.orientationRetry = this.recovery('Retry orientation',()=>{
          this.orientationRetry.remove()
          this.orientationRetry = null
          this.resize()
        })
        this.orientationRetry.wide = layout.wide
      })
      return
    }
    this.orientationRetry?.remove()
    this.orientationRetry = null
    this.orientationRequest = null
    this.awaitingOrientation = undefined
    const backdrop = this.resources.urls.get(ids[0])
    document.body.style.setProperty(layout.wide?'--shop-wide':'--shop','url("'+backdrop+'")')
    this.layout = layout
    this.board.classList.toggle('wide',layout.wide)
    this.app.renderer.resize(layout.width,layout.height)
    this.cabinet.visible = layout.wide
    if(layout.wide) {
      const [x,y,width] = layout.cabinet
      this.cabinet.texture = this.images.get('shelf.landscape')
      this.cabinet.position.set(x,y)
      this.cabinet.scale.set(width/this.cabinet.texture.width)
    }
    this.characters.layout(layout)
    this.shelf.layout(layout)
    this.maybeWin()
    this.teach()
    this.onLayout?.(layout)
  }

  stopHint() {
    this.idleTimer?.kill()
    this.idleTimer = null
    this.hint?.stop()
  }

  teach() {
    this.stopHint()
    if(this.phase!=='playing' || this.editing || this.drag || this.waitingForFinal) return
    this.queueHint()
  }

  queueHint() {
    this.idleTimer = gsap.delayedCall(5,()=>{
      this.queueHint()
      for(const item of this.shelf.items) {
        if(!item.visible) continue
        const actor = this.characters.actors.find(actor=>actor.id===participants.find(p=>p.itemId===item.id)?.id)
        const target = this.hintTarget(actor)
        if(target) return this.hint.show(item,target)
      }
    })
  }

  hintTarget(actor) {
    const bounds = actor.forms[0].getBounds()
    const minX = Math.max(1,bounds.left)
    const maxX = Math.min(this.layout.width-1,bounds.right)
    const minY = Math.max(1,bounds.top)
    const maxY = Math.min(this.layout.height-1,bounds.bottom)
    const torso = actor.y-175*actor.baseScale
    let best
    let closest = Infinity
    for(let y=minY;y<maxY;y+=8) {
      for(let x=minX;x<maxX;x+=8) {
        const distance = Math.hypot(x-actor.x,y-torso)
        const point = {x,y}
        if(distance<closest && this.characters.hit(point)===actor) {
          closest = distance
          best = point
        }
      }
    }
    return best
  }

  maybeWin() {
    if(this.controller.signal.aborted || this.phase!=='playing' || this.editing || this.revealed.size!==this.characters.actors.length) return
    const ids = [...finalImages]
    if(!document.querySelector('#portfolio').hidden) ids.push('ui.secondary')
    if(!this.resources.ready(ids)) {
      if(this.waitingForFinal || this.finalRetry) return
      this.waitingForFinal = true
      this.stopHint()
      this.resources.load(ids).then(()=>{
        this.waitingForFinal = false
        this.maybeWin()
      }).catch(()=>{
        this.waitingForFinal = false
        if(this.controller.signal.aborted) return
        this.finalRetry = this.recovery('Retry finale',()=>{
          this.finalRetry.remove()
          this.finalRetry = null
          this.maybeWin()
        })
      })
      return
    }
    this.finalRetry?.remove()
    this.finalRetry = null
    this.phase = 'winning'
    this.stopHint()
    const scene = [this.characters,this.shelf,this.cabinet]
    this.transition.play(()=>{
      for(const layer of scene) layer.renderable = false
      this.final.show()
    },()=>{
      for(const layer of scene) layer.renderable = true
      this.phase = 'won'
      this.final.pulseAgain()
    })
    this.sound.play('victory')
  }

  point(event) {
    const box = this.app.view.getBoundingClientRect()
    return {x:(event.clientX-box.left)*this.app.screen.width/box.width,
      y:(event.clientY-box.top)*this.app.screen.height/box.height}
  }

  begin(event) {
    if(this.editing || this.phase!=='playing' || this.drag || event.button!==0) return
    this.stopHint()
    const point = this.point(event)
    const item = this.shelf.pick(point)
    if(!item) return this.teach()
    item.cancelReturn()
    this.shelf.addChild(item)
    this.drag = {item,id:event.pointerId,dx:item.x-point.x,dy:item.y-point.y}
    this.app.view.setPointerCapture(event.pointerId)
    this.sound.play('pickup',item.id)
  }

  move(event) {
    if(!this.drag || event.pointerId!==this.drag.id) return
    const point = this.point(event)
    const {item,dx,dy} = this.drag
    item.position.set(point.x+dx,point.y+dy)
    const hover = this.characters.hit(item.position)
    if(hover!==this.hover) {
      this.hover?.hover(false)
      this.hover = hover
      hover?.hover(true)
    }
  }

  end(event,cancel=false) {
    if(!this.drag || (event && event.pointerId!==this.drag.id)) return
    const {item} = this.drag
    if(!cancel) this.move(event)
    this.drag = null
    this.hover?.hover(false)
    this.hover = null
    const box = this.app.view.getBoundingClientRect()
    const inside = !cancel && event.clientX>=box.left && event.clientX<box.right &&
      event.clientY>=box.top && event.clientY<box.bottom
    const target = inside && this.characters.hit(item.position)
    if(target?.id!==participants.find(p=>p.itemId===item.id)?.id) {
      item.restore(Boolean(target))
      if(target) this.sound.play('error',item.id)
      this.teach()
      return
    }
    item.visible = false
    this.shelf.shadows[this.shelf.items.indexOf(item)].visible = false
    this.sound.play('reveal',item.id)
    target.reveal(()=>{
      this.revealed.add(target.id)
      this.completed = this.revealed.size
      this.hud.progress(this.completed,participants.length)
      this.maybeWin()
    })
    this.teach()
  }
}

