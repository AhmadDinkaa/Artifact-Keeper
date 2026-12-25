import { Container, Graphics } from 'pixi.js'
import { AlphaHitTest, Characters, ItemShelf } from '../Actors'
import { SceneLayout } from '../SceneLayout'
import { owners } from '../participants'
import savedLayout from '../layout.json'
import defaults from '../layoutDefaults.json'
import { coordinateLimits, limits } from '../layoutSchema'
import { LayoutPanel } from './LayoutPanel'

const copy = value=>structuredClone(value)
const clamp = (value,[min,max])=>Math.min(max,Math.max(min,value))
const degrees = 180/Math.PI

export class LayoutEditor {
  constructor(game) {
    this.controller = new AbortController()
    const {signal} = this.controller
    this.game = game
    this.config = copy(savedLayout)
    this.history = [copy(this.config)]
    this.index = 0
    this.kind = 'characters'
    this.selected = 0
    this.panel = new LayoutPanel(this)
    this.canvas = game.app.view
    window.addEventListener('keydown',event=>this.key(event),{signal})
    game.onLayout = ()=>{if(this.active) this.render()}
    this.canvas.addEventListener('pointerdown',event=>this.grab(event),{signal})
    this.canvas.addEventListener('pointermove',event=>this.move(event),{signal})
    for(const name of ['pointerup','pointercancel','lostpointercapture']) {
      this.canvas.addEventListener(name,event=>{
        if(this.drag?.id===event.pointerId) this.finish()
      },{signal})
    }
  }

  dispose() {
    this.controller.abort()
    this.preview?.destroy({children:true})
    this.panel.root.remove()
    this.game.onLayout = null
    this.game.board.classList.remove('layout-editing')
  }

  toggle() {
    const game = this.game
    if(game.phase==='winning') return
    if(this.active) {
      this.finish()
      this.preview.destroy({children:true})
      this.preview = null
      game.characters.renderable = game.shelf.renderable = true
      game.editing = this.active = false
    } else {
      game.editing = this.active = true
      game.end(null,true)
      game.stopHint()
      game.characters.renderable = game.shelf.renderable = false
      this.preview = new Container()
      this.actors = new Characters(game.images,game.participants)
      this.shelf = new ItemShelf(game.images,game.participants)
      this.markers = new Graphics()
      this.preview.addChild(this.actors,this.shelf,this.markers)
      game.app.stage.addChild(this.preview)
      this.render()
    }
    game.board.classList.toggle('layout-editing',this.active)
    this.panel.root.hidden = !this.active
    if(!this.active) {
      game.layoutConfig = this.config
      game.resize()
    }
  }

  render() {
    this.layout = new SceneLayout(this.game.board.parentElement,this.config)
    this.layer = this.config[this.layout.mode]
    this.actors.layout(this.layout)
    this.shelf.layout(this.layout)
    for(const actor of this.actors.actors) {
      actor.forms[0].visible = !this.panel.equipped.checked
      actor.forms[1].visible = this.panel.equipped.checked
    }
    this.markers.clear()
    if(this.panel.feet.checked) {
      this.markers.beginFill(0x7ee4fe)
      for(const actor of this.actors.actors) this.markers.drawCircle(actor.x,actor.y,this.layout.height*.003)
      this.markers.endFill()
    }
    const sprites = this.kind==='characters'?this.actors.actors:this.shelf.items
    const object = sprites[this.selected]
    const sprite = this.kind==='characters'?object.forms[Number(this.panel.equipped.checked)]:object
    const bounds = sprite.getBounds()
    this.markers.lineStyle(this.layout.height*.0016,0xffdf79)
      .drawRoundedRect(bounds.x,bounds.y,bounds.width,bounds.height,7)
      .moveTo(object.x-9,object.y).lineTo(object.x+9,object.y)
      .moveTo(object.x,object.y-9).lineTo(object.x,object.y+9)
    this.panel.update()
  }

  select(kind,index=0) {
    this.finish()
    this.kind = kind
    this.selected = index
    this.render()
  }

  get row() {return this.layer[this.kind][this.selected]}

  arrange(x,y) {
    const values = this.layout.coordinates(this.kind,x,y)
    for(const axis of [0,1]) this.row[axis] = clamp(values[axis],coordinateLimits(this.layout.mode,this.kind,axis))
    this.render()
  }

  property(index,value) {
    if(!Number.isFinite(value)) return
    const range = index===3?limits.rotation:coordinateLimits(this.layout.mode,this.kind,index)
    this.row[index] = clamp(index===3?value/degrees:value,range)
    this.render()
    this.record()
  }

  grab(event) {
    if(!this.active || this.drag || event.button!==0) return
    const point = this.game.point(event)
    const items = this.shelf.items
    const item = this.shelf.pick(point)
    const actor = [...this.actors.children].reverse().find(actor=>
      AlphaHitTest.contains(actor.forms[Number(this.panel.equipped.checked)],point))
    if(!item && !actor) return
    this.kind = item?'items':'characters'
    const object = item || actor
    this.selected = item?items.indexOf(item):this.actors.actors.indexOf(actor)
    this.drag = {id:event.pointerId,mode:this.layout.mode,dx:object.x-point.x,dy:object.y-point.y}
    this.canvas.setPointerCapture(event.pointerId)
    this.render()
  }

  move(event) {
    if(this.drag?.id!==event.pointerId) return
    if(this.drag.mode!==this.layout.mode) return this.finish()
    const {x,y} = this.game.point(event)
    this.arrange(x+this.drag.dx,y+this.drag.dy)
  }

  finish() {
    if(!this.drag) return
    const {id} = this.drag
    this.drag = null
    if(this.canvas.hasPointerCapture(id)) this.canvas.releasePointerCapture(id)
    this.record()
  }

  key(event) {
    if(event.key==='F2' && !event.repeat) {
      event.preventDefault()
      this.toggle()
      return
    }
    if(!this.active) return
    const key = event.key.toLowerCase()
    if((event.ctrlKey||event.metaKey) && ['z','y'].includes(key)) {
      event.preventDefault()
      this.step(key==='y'||event.shiftKey?1:-1)
    } else if(key.startsWith('arrow') && !/INPUT|SELECT|TEXTAREA|BUTTON/.test(event.target.tagName||'')) {
      event.preventDefault()
      const [x,y] = this.kind==='characters'?this.layout.character(this.names[this.selected]):this.layout.item(this.names[this.selected])
      const distance = event.shiftKey?10:1
      this.arrange(x+distance*((key==='arrowright')-(key==='arrowleft')),
        y+distance*((key==='arrowdown')-(key==='arrowup')))
      this.record()
    }
  }

  record() {
    if(JSON.stringify(this.history[this.index])===JSON.stringify(this.config)) return
    this.history.splice(this.index+1,Infinity,copy(this.config))
    this.index++
    this.panel.update()
  }

  step(direction) {
    this.finish()
    const next = this.index+direction
    if(!this.history[next]) return
    this.index = next
    this.config = copy(this.history[next])
    this.render()
  }

  reset() {
    this.finish()
    this.config[this.layout.mode] = copy(defaults[this.layout.mode])
    this.render()
    this.record()
  }

  async save() {
    this.finish()
    this.panel.save.disabled = true
    try {
      const response = await fetch('/__artifact-layout',{
        signal:this.controller.signal,method:'POST',headers:{'Content-Type':'application/json','X-Artifact-Layout':'1'},
        body:JSON.stringify(this.config),
      })
      if(!response.ok) throw Error((await response.json()).message)
      this.panel.status.textContent = 'Saved to src/layout.json'
    } catch(error) {
      this.panel.status.textContent = error.message+' · Export JSON is available.'
    } finally {
      this.panel.save.disabled = false
    }
  }

  export() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(this.config,null,2)+'\n'],{type:'application/json'}))
    const link = document.createElement('a')
    link.href = url
    link.download = 'layout.json'
    link.click()
    setTimeout(()=>URL.revokeObjectURL(url),1000)
  }

  get names() {return this.kind==='characters'?owners:this.shelf.items.map(item=>item.id)}
}
