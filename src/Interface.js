import { gsap } from 'gsap'
import { Container, Sprite } from 'pixi.js'

export class TutorialHint extends Container {
  constructor(images,firstItemId) {
    super()
    this.eventMode = 'none'
    this.ghost = new Sprite(images.get('item.'+firstItemId))
    this.ghost.anchor.set(.5)
    this.hand = new Sprite(images.get('ui.pointer'))
    this.hand.anchor.set(.04,.92)
    this.hand.scale.set(.18)
    this.addChild(this.ghost,this.hand)
  }

  stop() {
    this.motion?.kill()
    this.motion = null
    this.visible = false
  }

  show(item,target,onShown) {
    this.stop()
    this.position.copyFrom(item.position)
    this.ghost.texture = item.texture
    this.ghost.rotation = item.rotation
    this.ghost.scale.copyFrom(item.scale)
    this.alpha = 0
    this.visible = true
    this.motion = gsap.timeline({
      onUpdate:()=>{
        if(this.alpha<=.05 || !onShown) return
        onShown()
        onShown = null
      },
      onComplete:()=>this.stop(),
    })
      .to(this,{alpha:1,duration:.25})
      .to(this.position,{x:target.x,y:target.y,duration:1.45,ease:'power1.inOut'},'+=.3')
      .to(this,{alpha:0,duration:.3},'+=.25')
  }
}

export class GameHUD {
  constructor(url,sound) {
    document.querySelector('#logo').src = url('ui.logo')
    const button = this.soundButton = document.querySelector('#sound')
    const update = ()=>{
      button.style.backgroundImage = 'url("'+url(sound.muted?'ui.sound-off':'ui.sound-on')+'")'
      button.setAttribute('aria-label',sound.muted?'Enable sound':'Mute sound')
    }
    button.onclick = ()=>{
      sound.muted = !sound.muted
      sound.sync()
      update()
    }
    update()
  }

  dispose() {this.soundButton.onclick = null}

  progress(count,total) {
    document.querySelector('#score').textContent = count+' / '+total
  }
}

export class FinaleScreen {
  constructor(url) {
    this.screen = document.querySelector('#finish')
    this.url = url
  }

  show() {
    this.screen.style.setProperty('--finale','url("'+this.url('background.finale')+'")')
    this.screen.style.setProperty('--finale-wide','url("'+this.url('background.finale-landscape')+'")')
    this.screen.hidden = false
    this.screen.parentElement.classList.add('won')
    this.motion = gsap.fromTo([this.screen,...this.screen.children],{opacity:0},{opacity:1,stagger:.12,duration:.45})
  }

  hide() {
    this.motion?.kill()
    this.screen.hidden = true
    this.screen.parentElement.classList.remove('won')
  }

  setPaused(paused) {this.motion?.paused(paused)}
  dispose() {this.hide()}
}

export class Packshot extends FinaleScreen {
  constructor(url,restart) {
    super(url)
    const again = document.querySelector('#again')
    this.again = again
    again.onclick = restart
    const link = document.querySelector('#portfolio')
    const address = import.meta.env.VITE_PORTFOLIO_URL
    if(address && /^https:\/\//i.test(address)) {
      link.href = address
      link.hidden = false
    }
  }

  get extraImages() {return document.querySelector('#portfolio').hidden ? [] : ['ui.secondary']}

  show() {
    this.again.style.backgroundImage = 'url("'+this.url('ui.primary')+'")'
    const link = document.querySelector('#portfolio')
    if(!link.hidden) link.style.backgroundImage = 'url("'+this.url('ui.secondary')+'")' 
    super.show()
  }

  activate() {
    this.pulse = gsap.fromTo(this.again,
      {scale:1,filter:'drop-shadow(0 0 2px #ffca5280)'},
      {scale:1.06,filter:'drop-shadow(0 0 12px #ffca52)',duration:.75,
        ease:'sine.inOut',repeat:-1,yoyo:true})
  }

  hide() {
    this.pulse?.kill()
    gsap.set(this.again,{clearProps:'transform,filter'})
    super.hide()
  }

  setPaused(paused) {
    super.setPaused(paused)
    this.pulse?.paused(paused)
  }

  dispose() {
    super.dispose()
    this.again.onclick = null
  }
}
