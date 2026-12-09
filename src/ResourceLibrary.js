import { BaseTexture, ImageBitmapResource, Texture } from 'pixi.js'

export class ResourceLibrary {
  images = new Map()
  bitmapResources = new Map()
  urls = new Map()
  pending = new Map()
  controller = new AbortController()

  constructor(entries) {
    this.entries = new Map(entries.map(entry=>[entry.id,entry.url]))
  }

  load(ids) {
    return Promise.all(ids.map(id=>this.get(id)))
  }

  get(id) {
    if(this.pending.has(id)) return this.pending.get(id)
    const job = this.fetchImage(id).catch(error=>{
      this.pending.delete(id)
      throw error
    })
    this.pending.set(id,job)
    return job
  }

  async fetchImage(id) {
    const signal = this.controller.signal
    const url = this.entries.get(id)
    if(!url) throw Error('Unknown image: '+id)
    const response = await fetch(url,{signal})
    if(!response.ok) throw Error('Image unavailable: '+id)
    const blob = await response.blob()
    signal.throwIfAborted()
    const dom = id.startsWith('background.') || (id.startsWith('ui.') && id!=='ui.pointer')
    if(!dom && typeof createImageBitmap==='function') {
      const bitmap = await createImageBitmap(blob)
      try {
        signal.throwIfAborted()
        const resource = new ImageBitmapResource(bitmap,{ownsImageBitmap:true})
        const base = new BaseTexture(resource)
        // An explicitly supplied Pixi resource is not destroyed by BaseTexture.
        this.images.set(id,new Texture(base))
        this.bitmapResources.set(id,resource)
      } catch(error) {
        bitmap.close()
        throw error
      }
      return
    }

    const local = URL.createObjectURL(blob)
    try {
      const image = new Image()
      image.src = local
      await image.decode()
      signal.throwIfAborted()
      if(dom) this.urls.set(id,local)
      else this.images.set(id,new Texture(new BaseTexture(image)))
    } finally {
      if(!this.urls.has(id)) URL.revokeObjectURL(local)
    }
  }

  ready(ids) {
    return ids.every(id=>this.urls.has(id)||this.images.has(id))
  }

  dispose(releaseDerived) {
    this.controller.abort()
    for(const texture of this.images.values()) {
      releaseDerived(texture)
      texture.destroy(true)
    }
    for(const resource of this.bitmapResources.values()) resource.destroy()
    this.bitmapResources.clear()
    for(const url of this.urls.values()) URL.revokeObjectURL(url)
    this.images.clear()
    this.urls.clear()
    this.pending.clear()
  }
}

export const stageImages = wide=>wide
  ? ['background.workshop-landscape','shelf.landscape']
  : ['background.workshop']
export const finalImages = ['background.finale','background.finale-landscape','ui.primary']
