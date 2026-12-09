import savedLayout from './layout.json'

import { owners, shelfIds } from './participants'

export class SceneLayout {
  constructor(parent, config=savedLayout) {
    const ratio = parent.clientWidth/parent.clientHeight
    this.wide = ratio > 1.22
    this.mode = this.wide ? "landscape" : "portrait"
    this.config = config[this.mode]
    this.idleBrightness = config.idleBrightness ?? 30
    this.height = this.wide ? 768 : 1376
    this.width = Math.round(this.height*ratio)
    if(this.wide) {
      const width = Math.min(327,this.width*.242)
      this.cabinet = [this.width-width-18,this.height-17-width*2,width]
    } else {
      this.photoScale = Math.max(this.width/768,1)
      this.photoLeft = (this.width-768*this.photoScale)/2
      this.photoTop = this.height-1376*this.photoScale
    }
  }

  character(id) {
    const [x,y,scale] = this.config.characters[owners.indexOf(id)]
    if(this.wide) {
      const groupWidth = this.cabinet[0]-10
      return [x*groupWidth,y,this.config.characterScale*scale*Math.min(1,groupWidth/1000)]
    }
    const floor = this.photoTop+y*this.photoScale
    return [x*this.width,floor,this.config.characterScale*scale*Math.min(1.16,this.width/768)]
  }

  item(id) {
    const i = shelfIds.indexOf(id)
    if(this.wide) {
      const [x,y,w] = this.cabinet
      const [u,v,size,rotation] = this.config.items[i]
      return [x+u*w,y+v*2*w,this.config.itemScale*size*w,rotation]
    }
    const [x,y,size,rotation] = this.config.items[i]
    const inset = Math.min(60,this.width*.08)
    const nominal = this.photoLeft+x*this.photoScale
    const usable = this.width-2*inset
    const even = inset+usable*(x-86)/584
    const center = this.photoLeft < 0 ? even : nominal
    return [center,this.photoTop+y*this.photoScale,this.config.itemScale*size*Math.min(this.width/720,this.photoScale),rotation]
  }

  // Inverse of the same layout transforms used for rendering.
  coordinates(kind, x, y) {
    if(kind==='characters') {
      return this.wide
        ? [x/(this.cabinet[0]-10),y]
        : [x/this.width,(y-this.photoTop)/this.photoScale]
    }
    if(this.wide) {
      const [left,top,width] = this.cabinet
      return [(x-left)/width,(y-top)/(2*width)]
    }
    const inset = Math.min(60,this.width*.08)
    const center = this.photoLeft < 0
      ? 86+(x-inset)*584/(this.width-2*inset)
      : (x-this.photoLeft)/this.photoScale
    return [center,(y-this.photoTop)/this.photoScale]
  }
}
