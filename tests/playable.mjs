import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import { createPlayableConfig } from '../src/playable/PlayableConfig.js'

const three = ['witch','knight','king']
const four = [...three,'wizard']
assert.deepEqual(createPlayableConfig().participantIds,three)
assert.deepEqual(createPlayableConfig({participantIds:four}).participants.map(({id})=>id),four)
assert.throws(()=>createPlayableConfig({participantIds:['witch','witch','king']}),/unique/)
assert.throws(()=>createPlayableConfig({participantIds:['witch','knight','unknown']}),/Unknown/)
assert.throws(()=>createPlayableConfig({participantIds:['witch','knight']}),/three or four/)
assert.throws(()=>createPlayableConfig({participantIds:new Array(3)}),/unique|Unknown/)

const screenshots = process.env.PLAYABLE_SCREENSHOTS
if(screenshots) await mkdir(screenshots,{recursive:true})
const portrait = {width:390,height:844}
const landscape = {width:844,height:390}
const server = await createServer({server:{host:'127.0.0.1',port:0}})
await server.listen()
const origin = 'http://127.0.0.1:'+server.httpServer.address().port
let browser

async function openPlayable(ids,{mraidVersion} = {}) {
  const page = await browser.newPage({viewport:portrait})
  const errors = []
  const audio = []
  if(mraidVersion) await page.addInitScript(version=>{
    const handlers = new Map()
    const calls = []
    let state = 'loading'
    let visible = false
    function emit(event,...args) {
      for(const callback of handlers.get(event) ?? []) callback(...args)
    }
    window.mockMraid = {
      calls,
      count:event=>handlers.get(event)?.size ?? 0,
      ready() {state = 'default';emit('ready')},
      viewable(value) {
        visible = value
        if(version===3) emit('exposureChange',value ? 100 : 0,null,[])
        else emit('viewableChange',value)
      },
    }
    window.mraid = {
      getVersion:()=>String(version)+'.0',
      getState:()=>state,
      isViewable:()=>visible,
      addEventListener(event,callback) {
        if(!handlers.has(event)) handlers.set(event,new Set())
        handlers.get(event).add(callback)
      },
      removeEventListener(event,callback) {handlers.get(event)?.delete(callback)},
      open(url) {calls.push(url)},
    }
  },mraidVersion)
  page.on('pageerror',error=>errors.push(error.message))
  page.on('response',response=>{
    if(response.headers()['content-type']?.startsWith('audio/')) audio.push(response.url())
  })
  await page.route('**/src/playable/main.js',async route=>{
    const response = await route.fetch()
    await route.fulfill({response,body:(await response.text()).replace(
      'const instance = new PlayableManager(', 'const instance = window.playableTest = new PlayableManager(')})
  })
  if(ids.length===four.length || mraidVersion) {
    await page.route('**/src/playable/PlayableConfig.js',async route=>{
      const response = await route.fetch()
      await route.fulfill({response,body:(await response.text()).replace(
        'export const playableConfig = createPlayableConfig()',
        'export const playableConfig = createPlayableConfig('+JSON.stringify({
          participantIds:ids,
          ...(mraidVersion ? {ctaUrl:'https://example.test/playable-target',replay:false} : {}),
        })+')')})
    })
  }
  await page.goto(origin+'/playable.html')
  if(mraidVersion) {
    assert.equal(await page.locator('canvas').count(),0)
    assert.equal(await page.evaluate(()=>mockMraid.count('ready')),1)
    await page.evaluate(()=>mockMraid.ready())
    await page.waitForFunction(()=>playableTest.game?.paused)
    assert.equal(await page.evaluate(()=>playableTest.game.app.ticker.started),false)
    await page.evaluate(()=>mockMraid.viewable(true))
  }
  await page.waitForFunction(()=>window.playableTest?.game?.layout && !playableTest.game.paused)
  assert.equal(await page.locator('#score').textContent(),'0 / '+ids.length)
  assert.deepEqual(await page.evaluate(()=>playableTest.game.characters.actors.map(({id})=>id)),ids)
  assert.deepEqual(await page.evaluate(()=>playableTest.game.shelf.items.map(({id})=>id).sort()),[...ids].sort())
  assert.deepEqual(await page.evaluate(()=>[...playableTest.game.resources.images.keys()]
    .filter(key=>key.startsWith('character.')).sort()),
    ids.flatMap(id=>['character.'+id+'.idle','character.'+id+'.equipped']).sort())
  return {page,errors,audio}
}

async function resize(page,viewport) {
  await page.setViewportSize(viewport)
  await page.waitForFunction(({width,height})=>{
    const game = playableTest.game
    return game.app.view.clientWidth===width && game.app.view.clientHeight===height &&
      game.layout.wide===(width/height>1.22)
  },viewport)
}

async function points(page,itemId,actorId) {
  const {from,to} = await page.evaluate(([itemId,actorId])=>{
    const game = playableTest.game
    const item = game.shelf.items.find(({id})=>id===itemId)
    const actor = game.characters.actors.find(({id})=>id===actorId)
    const target = game.hintTarget(actor)
    const box = game.app.view.getBoundingClientRect()
    const client = ({x,y})=>[box.x+x*box.width/game.app.screen.width,
      box.y+y*box.height/game.app.screen.height]
    const from = client(item)
    const to = target && client(target)
    if(game.shelf.pick(item.position)!==item || !to ||
      [from,to].some(point=>document.elementFromPoint(...point)!==game.app.view)) return {}
    return {from,to}
  },[itemId,actorId])
  assert.ok(from && to,'Reachable item and actor: '+itemId+' → '+actorId)
  return {from,to}
}

async function drop(page,itemId,actorId = itemId) {
  const {from,to} = await points(page,itemId,actorId)
  await page.mouse.move(...from)
  await page.mouse.down()
  await page.mouse.move(...to,{steps:4})
  await page.mouse.up()
}

async function checkHints(page) {
  await page.waitForFunction(()=>playableTest.game.hint.visible)
  const result = await page.evaluate(()=>{
    const game = playableTest.game
    const item = game.shelf.items.find(item=>item.texture===game.hint.ghost.texture)
    const target = game.hint.motion.getChildren().find(tween=>Number.isFinite(tween.vars.x)).vars
    return {
      expected:game.ownersByItem.get(item.id),
      hit:game.characters.hit(target)?.id,
      first:game.firstHintMs,
      next:game.idleTimer.delay(),
    }
  })
  assert.deepEqual(result,{expected:result.expected,hit:result.expected,first:0,next:5})
  await page.waitForFunction(()=>!playableTest.game.hint.visible)
  await page.waitForFunction(()=>playableTest.game.hint.visible)
}

async function shot(page,name) {
  if(!screenshots) return
  await page.evaluate(()=>playableTest.game.stopHint())
  await page.screenshot({path:join(screenshots,name+'.png')})
}

async function finish(page,ids) {
  for(const [index,id] of ids.entries()) {
    if(index===ids.length-1) await page.evaluate(()=>{
      const game = playableTest.game
      game.app.view.addEventListener('pointerup',()=>{
        window.lastDrop = {completed:game.completed,phase:game.phase,claimed:game.characters.actors.at(-1).claimed}
      },{once:true})
    })
    await drop(page,id)
    await page.waitForFunction(count=>playableTest.game.completed===count,index+1)
  }
  assert.deepEqual(await page.evaluate(()=>window.lastDrop),
    {completed:ids.length-1,phase:'playing',claimed:true})
  await page.waitForFunction(()=>playableTest.game.phase==='winning')
  assert.equal(await page.locator('#ad-cta').isDisabled(),true)
  await page.waitForFunction(()=>playableTest.game.phase==='won')
  assert.equal(await page.locator('#finish').isVisible(),true)
  assert.equal(await page.locator('#score').textContent(),ids.length+' / '+ids.length)
  const cta = await page.locator('#ad-cta').boundingBox()
  assert.ok(cta.width>=165 && cta.height>=40,'CTA artwork has room for its label')
}

try {
  browser = await chromium.launch({
    ...(process.env.CHROME_PATH ? {executablePath:process.env.CHROME_PATH} : {channel:'chrome'}),
    args:['--enable-unsafe-swiftshader'],
  })
  const original = await browser.newPage({viewport:portrait})
  await original.goto(origin)
  const editor = original.getByText('Layout editor',{exact:true})
  await editor.waitFor({state:'attached'})
  await original.keyboard.press('F2')
  await editor.waitFor({state:'visible'})
  assert.equal(await original.locator('[data-selection] option').count(),10)
  await original.keyboard.press('F2')
  await editor.waitFor({state:'hidden'})
  assert.equal(await original.locator('#score').textContent(),'0 / 10')
  await original.close()

  for(const ids of [three,four]) {
    const {page,errors,audio} = await openPlayable(ids)
    await page.keyboard.press('F2')
    assert.equal(await page.getByText('Layout editor',{exact:true}).count(),0)
    if(ids===three) {
      await checkHints(page)
      await shot(page,'polished-playable-portrait')
      await drop(page,'witch','knight')
      await page.waitForFunction(()=>!playableTest.game.shelf.items.find(({id})=>id==='witch').returnMotion)
      assert.equal(await page.locator('#score').textContent(),'0 / 3')
      const {from,to} = await points(page,'witch','witch')
      await page.mouse.move(...from)
      await page.mouse.down()
      await page.mouse.move(...to)
      const pointer = await page.evaluate(()=>playableTest.game.drag.id)
      await resize(page,landscape)
      await page.waitForFunction(id=>{
        const game = playableTest.game
        return !game.drag && !game.app.view.hasPointerCapture(id)
      },pointer)
      await page.mouse.up()
      assert.equal(await page.locator('#score').textContent(),'0 / 3')
      assert.equal(await page.evaluate(()=>playableTest.game.sound.bus?.context.state),'running')
      await shot(page,'polished-playable-landscape')
      await finish(page,ids)
      await shot(page,'end-card-landscape')
      await page.getByRole('button',{name:'REPLAY'}).press('Enter')
      assert.equal(await page.locator('#score').textContent(),'0 / 3')
      assert.equal(await page.locator('#finish').isVisible(),false)
      await resize(page,portrait)
      await finish(page,ids)
      await shot(page,'end-card-portrait')
      const opened = page.context().waitForEvent('page')
      await page.getByRole('button',{name:'PLAY NOW'}).press('Enter')
      const destination = await opened
      await destination.waitForURL('**/playable.html#cta-preview')
      await destination.close()
      await page.evaluate(()=>{
        window.duplicateOpens = 0
        window.open = ()=>window.duplicateOpens++
        document.querySelector('#ad-cta').click()
      })
      assert.equal(await page.evaluate(()=>window.duplicateOpens),0)
    } else {
      await finish(page,ids)
      await page.getByRole('button',{name:'REPLAY'}).press('Enter')
      await resize(page,landscape)
      await finish(page,ids)
    }
    assert.deepEqual(audio,[],'Playable must not load recorded audio')
    assert.deepEqual(errors,[])
    console.log('Passed playable rounds in portrait and landscape with '+ids.length+' pairs')
    await page.close()
  }
  for(const version of [2,3]) {
    const {page,errors,audio} = await openPlayable(three,{mraidVersion:version})
    const event = version===3 ? 'exposureChange' : 'viewableChange'
    assert.equal(await page.evaluate(name=>mockMraid.count(name),event),1)
    assert.equal(await page.evaluate(()=>mockMraid.count('ready')),0)

    const {from,to} = await points(page,'witch','witch')
    await page.mouse.move(...from)
    await page.mouse.down()
    await page.mouse.move(...to)
    const pointer = await page.evaluate(()=>playableTest.game.drag.id)
    await page.evaluate(()=>mockMraid.viewable(false))
    assert.deepEqual(await page.evaluate(id=>{
      const game = playableTest.game
      return [game.paused,!!game.drag,game.app.view.hasPointerCapture(id),
        game.app.ticker.started,game.sound.suspended,game.board.inert]
    },pointer),[true,false,false,false,true,true])
    await page.mouse.up()
    assert.equal(await page.locator('#score').textContent(),'0 / 3')
    await page.evaluate(()=>{
      Object.defineProperty(document,'hidden',{configurable:true,value:true})
      document.dispatchEvent(new Event('visibilitychange'))
      mockMraid.viewable(true)
    })
    assert.equal(await page.evaluate(()=>playableTest.game.paused),true)
    await page.evaluate(()=>{
      delete document.hidden
      document.dispatchEvent(new Event('visibilitychange'))
    })
    assert.deepEqual(await page.evaluate(()=>{
      const game = playableTest.game
      return [game.paused,game.app.ticker.started,game.sound.suspended,game.board.inert]
    }),[false,true,false,false])
    await page.waitForFunction(()=>playableTest.game.shelf.items.every(item=>!item.returnMotion))

    if(version===3) {
      await page.evaluate(()=>{
        document.querySelector('canvas').addEventListener('pointerup',()=>mockMraid.viewable(false),{once:true})
      })
      await drop(page,'witch')
      await page.waitForFunction(()=>playableTest.game.paused)
      const reveal = await page.evaluate(()=>playableTest.game.characters.actors[0].animation.time())
      await page.waitForTimeout(750)
      assert.deepEqual(await page.evaluate(()=>[
        playableTest.game.completed,playableTest.game.characters.actors[0].animation.time(),
      ]),[0,reveal])
      await page.evaluate(()=>mockMraid.viewable(true))
      await page.waitForFunction(()=>playableTest.game.completed===1)
      await drop(page,'knight')
      await page.waitForFunction(()=>playableTest.game.completed===2)
      await drop(page,'king')
      await page.waitForFunction(()=>playableTest.game.phase==='winning')
      await page.evaluate(()=>mockMraid.viewable(false))
      const transition = await page.evaluate(()=>playableTest.game.transition.motion.time())
      await page.waitForTimeout(1000)
      assert.equal(await page.evaluate(()=>playableTest.game.transition.motion.time()),transition)
      assert.equal(await page.locator('#ad-cta').isDisabled(),true)
      await page.evaluate(()=>mockMraid.viewable(true))
      await page.waitForFunction(()=>playableTest.game.phase==='won')
    } else await finish(page,three)

    assert.equal(await page.locator('#ad-replay').isVisible(),false)
    assert.equal(await page.locator('#portfolio').count(),0)
    assert.equal(await page.locator('#ad-cta').isEnabled(),true)
    assert.equal(await page.locator('#ad-cta').evaluate(button=>getComputedStyle(button).animationName),'ad-pulse')
    await page.evaluate(()=>{
      mockMraid.viewable(false)
      document.querySelector('#ad-cta').click()
    })
    assert.deepEqual(await page.evaluate(()=>mockMraid.calls),[])
    assert.equal(await page.locator('#ad-cta').evaluate(button=>getComputedStyle(button).animationPlayState),'paused')
    await page.evaluate(()=>mockMraid.viewable(true))
    await page.getByRole('button',{name:'PLAY NOW'}).press('Enter')
    await page.getByRole('button',{name:'PLAY NOW'}).press('Enter')
    assert.deepEqual(await page.evaluate(()=>mockMraid.calls),['https://example.test/playable-target'])
    await page.evaluate(()=>playableTest.dispose())
    assert.deepEqual(await page.evaluate(name=>[mockMraid.count(name),mockMraid.count('ready')],event),[0,0])
    assert.equal(await page.locator('canvas').count(),0)
    assert.deepEqual(errors,[])
    assert.deepEqual(audio,[])
    console.log('Passed mock MRAID '+version+' readiness, visibility, CTA and disposal')
    await page.close()
  }

  console.log('Passed config validation, editor isolation, wrong drop, drag during resize, tutorial, victory, replay and procedural-only audio')
} finally {
  await browser?.close()
  await server.close()
}
