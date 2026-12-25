export class BrowserAdapter {
  connect(update) {
    update({ready:true,viewable:true})
    return ()=>{}
  }

  open(url) {
    window.open(url,'_blank','noopener,noreferrer')
  }
}

export class MraidAdapter {
  constructor(bridge) {
    this.bridge = bridge
  }

  connect(update) {
    const bridge = this.bridge
    let ready = false
    const useExposure = Number.parseInt(bridge.getVersion?.(),10)>=3
    const event = useExposure ? 'exposureChange' : 'viewableChange'
    const visibility = value=>update({ready,viewable:useExposure ? value>0 : value===true})
    const initialize = ()=>{
      if(ready) return
      ready = true
      bridge.removeEventListener('ready',initialize)
      bridge.addEventListener(event,visibility)
      visibility(useExposure ? (bridge.isViewable() ? 100 : 0) : bridge.isViewable())
    }
    if(bridge.getState()==='loading') bridge.addEventListener('ready',initialize)
    else initialize()
    return ()=>{
      if(ready) bridge.removeEventListener(event,visibility)
      else bridge.removeEventListener('ready',initialize)
    }
  }

  open(url) {
    this.bridge.open(url)
  }
}
