import { Sprite, Graphics, Container, Texture, BaseTexture } from 'pixi.js'
import { gsap } from 'gsap'
import { shelfParticipants } from './participants'

export function contactShadow(width,height,opacity) {
  const shadow = new Graphics()
  for(let i=10;i>0;i--) {
    shadow.beginFill(0x1a0d0c,opacity/10)
      .drawEllipse(0,0,width*i/10,height*i/10).endFill()
  }
  return shadow
}

export class AlphaHitTest {
  static cache = new WeakMap()

  static contains(sprite, point, threshold = 72) {
    const texture = sprite.texture
    const local = sprite.toLocal(point)
    const x = Math.floor(local.x + sprite.anchor.x*texture.width)
    const y = Math.floor(local.y + sprite.anchor.y*texture.height)
    if (x<0 || y<0 || x>=texture.width || y>=texture.height) return false
    let pixels = this.cache.get(texture)
    if (!pixels) {
      const canvas = document.createElement('canvas')
      canvas.width = texture.width
      canvas.height = texture.height
      const ctx = canvas.getContext('2d')
      ctx.drawImage(texture.baseTexture.resource.source,0,0)
      pixels = ctx.getImageData(0,0,canvas.width,canvas.height).data
      this.cache.set(texture,pixels)
    }
    return pixels[(y*texture.width+x)*4+3] >= threshold
  }
}

// The source alpha defines the glow. Blur the mask and cut out the source
// silhouette so the original sprite retains its darker colours.
const contours = new WeakMap()
const glowPadding = 36
function contourTexture(source) {
  if(contours.has(source)) return contours.get(source)
  const silhouette = document.createElement('canvas')
  silhouette.width = source.width
  silhouette.height = source.height
  const mask = silhouette.getContext('2d')
  mask.drawImage(source.baseTexture.resource.source,0,0)
  mask.globalCompositeOperation = 'source-in'
  mask.fillStyle = '#ffdb65'
  mask.fillRect(0,0,silhouette.width,silhouette.height)
  const canvas = document.createElement('canvas')
  canvas.width = silhouette.width+2*glowPadding
  canvas.height = silhouette.height+2*glowPadding
  const ctx = canvas.getContext('2d')
  for(const radius of [11,5,2]) {
    ctx.filter = 'blur('+radius+'px)'
    ctx.drawImage(silhouette,glowPadding,glowPadding)
  }
  ctx.filter = 'none'
  ctx.globalCompositeOperation = 'destination-out'
  ctx.drawImage(silhouette,glowPadding,glowPadding)
  const result = new Texture(new BaseTexture(canvas))
  contours.set(source,result)
  return result
}

export function releaseContour(texture) {
  contours.get(texture)?.destroy(true)
  contours.delete(texture)
}

// AlphaHitTest uses the entire source image. Atlases must account for frame and trim.
export class Character extends Container {
  constructor(id, images) {
    super()
    this.id = id
    this.addChild(contactShadow(67,16,.39))
    this.forms = ['idle','equipped'].map(state => {
      const sprite = new Sprite(images.get('character.'+id+'.'+state))
      sprite.pivot.set(176,352)
      this.addChild(sprite)
      return sprite
    })
    this.baseScale = 1
    this.pulseFactor = {value:1}
    this.idleBrightness(30)
    this.forms[1].visible = false
    this.highlight = new Sprite(contourTexture(this.forms[0].texture))
    this.highlight.pivot.set(176+glowPadding,352+glowPadding)
    this.highlight.alpha = 0
    this.addChild(this.highlight)
    this.wipe = new Graphics()
    this.addChild(this.wipe)
    this.wipe.visible = false
  }

  idleBrightness(percent) {
    const channel = Math.round(255*percent/100)
    this.forms[0].tint = channel*0x010101
  }

  updateScale() {
    this.scale.set(this.baseScale*this.pulseFactor.value)
  }

  hover(active) {
    this.hoverMotion = gsap.to(this.highlight,{alpha:active ? 1 : 0,duration:.16,overwrite:true})
  }

  destroy(options) {
    gsap.killTweensOf(this.highlight)
    this.animation?.kill()
    this.pulse?.kill()
    super.destroy(options)
  }

  reveal(done) {
    this.claimed = true
    this.pulse = gsap.to(this.pulseFactor,{
      value:1.06,duration:.16,repeat:1,yoyo:true,ease:'sine.inOut',
      onUpdate:()=>this.updateScale(),
    })
    const [before,after] = this.forms
    after.visible = true
    this.wipe.visible = true
    after.mask = this.wipe
    const cover = new Graphics()
    this.addChild(cover)
    before.mask = cover
    const sparks = new Graphics()
    this.addChild(sparks)
    const progress = { value:0 }
    const paint = () => {
      const height = progress.value*368
      const y = 16-height
      this.wipe.clear().beginFill(0xffffff).drawRect(-176,y,352,height).endFill()
      cover.clear().beginFill(0xffffff).drawRect(-176,-352,352,368-height).endFill()
      sparks.clear().beginFill(0xffdf75,Math.sin(progress.value*Math.PI))
      for(let i=0;i<15;i++) sparks.drawCircle((i-7)*12,y+Math.sin(i*5+height*.07)*13,2+i%4)
      sparks.endFill()
    }
    paint()
    this.animation = gsap.to(progress,{value:1,duration:.68,ease:'sine.inOut',onUpdate:paint,onComplete:()=>{
      before.visible = false
      before.mask = after.mask = null
      this.wipe.visible = false
      cover.destroy()
      sparks.destroy()
      done()
    }})
  }
}

export class Characters extends Container {
  constructor(images,participants) {
    super()
    this.actors = participants.map(({id})=>new Character(id,images))
    this.addChild(...this.actors)
  }

  hit(point) {
    for(let i=this.children.length-1;i>=0;i--) {
      const character = this.children[i]
      if (!character.claimed && AlphaHitTest.contains(character.forms[0],point)) return character
    }
  }

  layout(layout) {
    this.actors.forEach(actor=>{
      const [x,y,scale] = layout.character(actor.id)
      actor.position.set(x,y)
      actor.baseScale = scale
      actor.updateScale()
      actor.idleBrightness(layout.idleBrightness)
    })
    for(const actor of [...this.actors].sort((a,b)=>a.y-b.y)) this.addChild(actor)
  }
}

export class DraggableItem extends Sprite {
  constructor(id,images) {
    super(images.get('item.'+id))
    this.id = id
    this.anchor.set(.5)
  }

  place([x,y,size,rotation]) {
    this.cancelReturn()
    this.homeRotation = rotation
    this.rotation = rotation
    this.home = {x,y}
    this.position.set(x,y)
    this.scale.set(size/Math.max(this.texture.width,this.texture.height))
  }

  cancelReturn() {
    this.returnMotion?.kill()
    this.returnMotion = null
    if(this.homeRotation!==undefined) this.rotation = this.homeRotation
  }

  restore(wrongCharacter = false) {
    this.cancelReturn()
    const motion = gsap.timeline({onComplete:()=>{
      this.position.set(this.home.x,this.home.y)
      this.rotation = this.homeRotation
      this.returnMotion = null
    }})
    this.returnMotion = motion
    if(wrongCharacter) {
      const angle = Math.PI/18
      for(const offset of [-angle,angle,-angle/2,0]) {
        motion.to(this,{rotation:this.homeRotation+offset,duration:.045,ease:'sine.inOut'})
      }
    }
    motion.to(this.position,{...this.home,duration:.32,ease:'power2.out'})
  }

  destroy(options) {
    this.cancelReturn()
    super.destroy(options)
  }
}

export class ItemShelf extends Container {
  constructor(images,participants) {
    super()
    this.items = shelfParticipants(participants).map(({itemId})=>new DraggableItem(itemId,images))
    this.shadows = this.items.map(()=>contactShadow(43,10,.44))
    this.addChild(...this.shadows,...this.items)
  }

  layout(layout) {
    this.items.forEach((item,i)=>{
      item.place(layout.item(item.id))
      this.shadows[i].position.set(item.x,item.y+item.height*.42)
    })
  }

  pick(point) {
    const available = [...this.children].reverse().filter(item=>item instanceof DraggableItem && item.visible)
    return available.find(item=>AlphaHitTest.contains(item,point,35)) ||
      available.find(item=>Math.hypot(point.x-item.x,point.y-item.y)<48)
  }
}

