import { Application } from 'pixi.js'
import { ResourceLibrary, stageImages, finalImages } from './ResourceLibrary'
import { manifest } from './assets/manifest'
import { SoundManager } from './SoundManager'
import { SceneLayout } from './SceneLayout'
import { GameManager } from './GameManager'
import { Packshot } from './Interface'
import { participants } from './participants'
import { releaseContour } from './Actors'
import './style.css'

let current

export function mount({
  participants:activeParticipants = participants, firstHintMs = 5000, idleHintMs = 5000,
  layout, editor:editorEnabled = true, recordedAudio = true, backgroundLoop,
  createFinale = __PLAYABLE_SINGLE__ ? undefined : (url,restart)=>new Packshot(url,restart),
  onGame, onEvent, createTutorial,
} = {}) {
  current?.dispose()
  const resources = new ResourceLibrary(manifest)
  const sound = new SoundManager({recordedAudio,backgroundLoop})
  const lifecycle = new AbortController()
  const {signal} = lifecycle
  const parent = document.querySelector('main')
  const loader = document.querySelector('#loading')
  const board = document.querySelector('#game')
  let app,game,editor
  const instance = {
    get game(){return game},
    dispose() {
      if(signal.aborted) return
      lifecycle.abort()
      editor?.dispose()
      game?.dispose()
      app?.destroy(true,{children:true})
      sound.destroy()
      resources.dispose(releaseContour)
      board.hidden = true
      loader.hidden = false
      loader.textContent = 'Loading�'
    },
  }
  current = instance
  window.addEventListener('pagehide',event=>{if(!event.persisted) instance.dispose()},{signal})
  const common = new Set(['ui.logo','ui.pointer','ui.sound-on','ui.sound-off','item.witch'])
  for(const {id,itemId} of activeParticipants) {
    common.add('character.'+id+'.idle')
    common.add('character.'+id+'.equipped')
    common.add('item.'+itemId)
  }
  const orientation = ()=>new SceneLayout(parent).wide
  async function latestBackdrop() {
    const wide = orientation()
    const ids = stageImages(wide)
    try {await resources.load(ids)}
    catch(error){if(wide===orientation()) throw error}
    signal.throwIfAborted()
    if(wide!==orientation()) return latestBackdrop()
  }
  async function start() {
    loader.textContent = 'Loading�'
    try {
      await Promise.all([resources.load([...common]),latestBackdrop()])
      while(!resources.ready(stageImages(orientation()))) await latestBackdrop()
      signal.throwIfAborted()
    } catch(error) {
      if(signal.aborted) return
      loader.textContent = 'Could not open the workshop. '
      const retry = document.createElement('button')
      retry.textContent = 'Retry loading'
      retry.addEventListener('click',launch,{once:true,signal})
      loader.append(retry)
      return
    }
    app = new Application({backgroundAlpha:0,antialias:true})
    document.querySelector('#field').append(app.view)
    loader.hidden = true
    board.hidden = false
    game = new GameManager(app,resources,sound,{
      participants:activeParticipants,firstHintMs,idleHintMs,layout,createFinale,onEvent,createTutorial,
    })
    onGame?.(game)
    const secondary = [...stageImages(false),...stageImages(true),...finalImages,...game.final.extraImages]
    game.backgroundReady = Promise.allSettled(secondary.map(id=>resources.get(id)))
    if(__LAYOUT_EDITOR__ && editorEnabled) {
      const {LayoutEditor} = await import('./editor/LayoutEditor')
      if(!signal.aborted) editor = new LayoutEditor(game)
    }
  }
  function launch() {
    start().catch(error=>{
      if(signal.aborted) return
      instance.dispose()
      loader.textContent = 'Could not open the workshop. Please reload.'
      console.error(error)
    })
  }
  launch()
  return instance
}

if(import.meta.hot) import.meta.hot.dispose(()=>current?.dispose())
