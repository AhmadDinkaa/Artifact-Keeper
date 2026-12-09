import { BLEND_MODES, BaseTexture, Container, Graphics, Sprite, Texture } from 'pixi.js'
import { gsap } from 'gsap'

function mistTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const ctx = canvas.getContext('2d')
  const gradient = ctx.createRadialGradient(256,256,0,256,256,256)
  for(const [position,color] of [
    [0,'#fff5bc'],[.36,'#b7ffe2'],[.63,'#4fcb9b'],
    [.78,'#286d62'],[.89,'#73d9b8b0'],[1,'#45b78e00'],
  ]) gradient.addColorStop(position,color)
  ctx.fillStyle = gradient
  ctx.fillRect(0,0,512,512)
  return new Texture(new BaseTexture(canvas))
}

export class VictoryTransition {
  constructor(app,board,potion) {
    this.app = app
    this.board = board
    this.potion = potion
  }

  play(swap,done) {
    this.stop()
    this.mistTexture ??= mistTexture()
    this.effects = new Container()
    this.effects.eventMode = 'none'
    this.mist = new Sprite(this.mistTexture)
    this.bottle = new Sprite(this.potion)
    this.mist.anchor.set(.5)
    this.bottle.anchor.set(.5)
    this.sparks = new Graphics()
    this.sparks.blendMode = BLEND_MODES.ADD
    this.effects.addChild(this.mist,this.bottle,this.sparks)
    this.app.stage.addChild(this.effects)

    const canvas = this.app.view
    this.parent = canvas.parentElement
    this.board.append(canvas)
    this.board.classList.add('victory-transition')
    const phase = {charge:0,burst:0,fade:1}
    const paint = ()=>this.paint(phase)
    paint()
    this.motion = gsap.timeline({onUpdate:paint,onComplete:()=>{
      this.stop()
      done()
    }})
      .to(phase,{charge:1,duration:.46,ease:'back.out(1.5)'})
      .to(phase,{burst:1,duration:.56,ease:'power2.out'})
      .call(swap)
      .to(phase,{fade:0,duration:.78,ease:'sine.inOut'})
  }

  paint({charge,burst,fade}) {
    const {width,height} = this.app.screen
    const x = width/2
    const y = height/2
    const reach = Math.hypot(x,y)
    const unit = Math.min(width,height)/768
    this.effects.alpha = fade
    this.mist.position.set(x,y)
    this.mist.width = this.mist.height = reach*2.75*(burst || .12*charge)
    this.mist.alpha = burst>0?Math.min(1,burst*2.4):charge*.6
    this.bottle.position.set(x,y)
    this.bottle.alpha = Math.min(1,charge*4)*Math.max(0,1-burst*4)
    this.bottle.scale.set((.18+charge*.62+burst*.65)*unit)
    this.bottle.rotation = Math.sin(charge*11)*.12
    this.sparks.clear()
    if(!burst) {
      for(let i=0;i<18;i++) {
        const a = i*2.4+charge*2
        const r = (.08+(i%4)*.035)*reach*(1.25-charge*.45)
        this.sparks.beginFill(i%3?0xaeffbf:0xffe89d,charge*.7)
          .drawCircle(x+Math.cos(a)*r,y+Math.sin(a)*r,(2+i%4)*unit).endFill()
      }
      return
    }
    for(let i=0;i<3;i++) {
      const radius = reach*(burst*1.18-i*.075)
      if(radius<=0) continue
      this.sparks.lineStyle((3+i*2)*unit,i%2?0x63ffc7:0xffe291,.72-i*.18)
        .drawCircle(x,y,radius)
    }
    this.sparks.lineStyle(0)
    for(let i=0;i<92;i++) {
      const a = i*2.399963
      const r = reach*(.25+((i*19)%71)/77)*burst
      const size = (2+(i*7)%10)*unit*(1-burst*.36)
      const px = x+Math.cos(a)*r
      const py = y+Math.sin(a)*r+burst*burst*32*unit
      this.sparks.beginFill([0x9dffba,0x43ffd6,0xffe29c][i%3],.85)
        .drawEllipse(px,py,size,size*(i%4===0?2.1:1)).endFill()
    }
  }

  dispose() {
    this.stop()
    this.mistTexture?.destroy(true)
    this.mistTexture = null
  }

  stop() {
    this.motion?.kill()
    this.motion = null
    if(!this.effects) return
    this.effects.destroy({children:true})
    this.effects = null
    this.parent.append(this.app.view)
    this.board.classList.remove('victory-transition')
  }
}
