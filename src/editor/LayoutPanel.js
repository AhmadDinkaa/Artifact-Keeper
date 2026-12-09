import './editor.css'

export class LayoutPanel {
  constructor(editor) {
    this.editor = editor
    this.root = document.createElement('aside')
    this.root.id = 'layout-editor'
    this.root.hidden = true
    this.root.innerHTML = `
      <div class="editor-bar"><strong>Layout editor</strong><span data-mode></span><button data-collapse aria-expanded="true" aria-label="Collapse panel">−</button></div>
      <div data-fields>
        <label>Type <select data-kind><option value="characters">Characters</option><option value="items">Items</option></select></label>
        <label>Selection <select data-selection></select></label>
        <div class="editor-row">
          <label>X <input data-x type="number" step="any"></label>
          <label>Y <input data-y type="number" step="any"></label>
          <label data-angle>Angle ° <input data-rotation type="number" min="-180" max="180" step=".1"></label>
        </div>
        <label>Character scale <input data-characterScale type="range" min=".35" max="2" step=".01"><output data-character-value></output></label>
        <label>Item scale <input data-itemScale type="range" min=".35" max="2" step=".01"><output data-item-value></output></label>
        <label>Idle Brightness <input data-brightness type="range" min="0" max="100" step="1"><output data-brightness-value></output></label>
        <div class="editor-row">
          <label><input data-feet type="checkbox" checked> Foot pivots</label>
          <label><input data-equipped type="checkbox"> Equipped</label>
        </div>
        <div class="editor-actions"><button data-save>Save Layout</button><button data-reset>Reset Layout</button><button data-undo>Undo</button><button data-redo>Redo</button><button data-export>Export JSON</button></div>
        <output data-status role="status"></output>
      </div>`
    document.body.append(this.root)
    for(const key of ['mode','kind','selection','x','y','rotation','angle','brightness','feet','equipped','save','undo','redo','status']) {
      this[key] = this.root.querySelector('[data-'+key+']')
    }
    this.kind.onchange = ()=>editor.select(this.kind.value)
    this.selection.onchange = ()=>editor.select(editor.kind,Number(this.selection.value))
    for(const [index,input] of [[0,this.x],[1,this.y],[3,this.rotation]]) {
      input.onchange = ()=>editor.property(index,input.valueAsNumber)
    }
    this.feet.onchange = this.equipped.onchange = ()=>editor.render()
    for(const key of ['characterScale','itemScale']) {
      const input = this.root.querySelector('[data-'+key+']')
      input.oninput = ()=>{
        editor.layer[key] = input.valueAsNumber
        editor.render()
      }
      input.onchange = ()=>editor.record()
    }
    this.brightness.oninput = ()=>{
      editor.config.idleBrightness = this.brightness.valueAsNumber
      editor.render()
    }
    this.brightness.onchange = ()=>editor.record()
    this.save.onclick = ()=>editor.save()
    this.undo.onclick = ()=>editor.step(-1)
    this.redo.onclick = ()=>editor.step(1)
    this.root.querySelector('[data-reset]').onclick = ()=>editor.reset()
    this.root.querySelector('[data-export]').onclick = ()=>editor.export()
    const collapse = this.root.querySelector('[data-collapse]')
    collapse.onclick = ()=>{
      const fields = this.root.querySelector('[data-fields]')
      fields.hidden = !fields.hidden
      collapse.textContent = fields.hidden?'+':'−'
      collapse.setAttribute('aria-expanded',String(!fields.hidden))
      collapse.setAttribute('aria-label',fields.hidden?'Expand panel':'Collapse panel')
      this.fit()
    }
    const bar = this.root.querySelector('.editor-bar')
    let drag
    bar.onpointerdown = event=>{
      if(event.target.closest('button') || event.button!==0) return
      drag = [event.clientX-this.root.offsetLeft,event.clientY-this.root.offsetTop]
      bar.setPointerCapture(event.pointerId)
    }
    bar.onpointermove = event=>{if(drag) this.fit(event.clientX-drag[0],event.clientY-drag[1])}
    bar.onlostpointercapture = ()=>{drag=null}
    window.addEventListener('resize',()=>this.fit(),{signal:editor.controller.signal})
  }

  fit(x=this.root.offsetLeft,y=this.root.offsetTop) {
    if(this.root.hidden) return
    this.root.style.left = Math.max(0,Math.min(x,innerWidth-this.root.offsetWidth))+'px'
    this.root.style.top = Math.max(0,Math.min(y,innerHeight-this.root.offsetHeight))+'px'
  }

  update() {
    const e = this.editor
    this.mode.textContent = e.layout.mode
    if(this.displayedKind!==e.kind) {
      this.displayedKind = e.kind
      this.kind.value = e.kind
      this.selection.replaceChildren(...e.names.map((name,i)=>new Option(name,i)))
    }
    this.selection.value = e.selected
    this.x.value = Number(e.row[0].toFixed(5))
    this.y.value = Number(e.row[1].toFixed(4))
    this.angle.hidden = e.kind!=='items'
    this.rotation.value = Number(((e.row[3]||0)*180/Math.PI).toFixed(2))
    for(const [key,output] of [['characterScale','character'],['itemScale','item']]) {
      this.root.querySelector('[data-'+key+']').value = e.layer[key]
      this.root.querySelector('[data-'+output+'-value]').textContent = e.layer[key].toFixed(2)+'×'
    }
    this.brightness.value = e.layout.idleBrightness
    this.root.querySelector('[data-brightness-value]').textContent = e.layout.idleBrightness+'%'
    this.undo.disabled = e.index===0
    this.redo.disabled = e.index===e.history.length-1
  }
}

