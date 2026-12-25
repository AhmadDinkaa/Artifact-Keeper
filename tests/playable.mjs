import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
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

async function openPlayable(ids,{mraidVersion,viewport = portrait} = {}) {
  const page = await browser.newPage({viewport})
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
  const external = []
  page.on('request',request=>{
    if(/^https?:/.test(request.url()) && !request.url().startsWith(origin+'/')) external.push(request.url())
  })
  await page.addInitScript(()=>{
    const frame = ()=>{
      const game = window.playableTest?.game
      if(game?.tutorial.started && !game.paused) {
        window.fieldReadyAt ??= game.tutorial.readyAt
        if(game.hint.visible && game.hint.alpha>.05) {
          window.firstVisibleMs = performance.now()-window.fieldReadyAt
          return
        }
      }
      requestAnimationFrame(frame)
    }
    requestAnimationFrame(frame)
  })
  page.on('pageerror',error=>errors.push(error.message))
  page.on('console',message=>{
    if(message.type()==='error' && /AudioContext|Howler/i.test(message.text())) errors.push(message.text())
  })
  page.on('response',response=>{
    if(response.headers()['content-type']?.startsWith('audio/') ||
      new URL(response.url()).pathname.endsWith('/market-day-loop.opus')) audio.push(response.url())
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
  return {page,errors,audio,external}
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
      next:game.tutorial.scheduledDelayMs/1000,
    }
  })
  assert.deepEqual(result,{expected:result.expected,hit:result.expected,first:400,next:5})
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
  await page.waitForFunction(()=>{
    const sound = playableTest.game.sound
    return sound.musicDucked && sound.music.volume(sound.musicId)<.06
  })
  await page.waitForFunction(()=>playableTest.game.phase==='won')
  await page.waitForFunction(()=>{
    const sound = playableTest.game.sound
    return !sound.musicDucked && Math.abs(sound.music.volume(sound.musicId)-sound.musicVolume)<.002
  })
  assert.equal(await page.locator('#finish').isVisible(),true)
  assert.equal(await page.locator('#score').textContent(),ids.length+' / '+ids.length)
  const cta = await page.locator('#ad-cta').boundingBox()
  assert.ok(cta.width>=165 && cta.height>=40,'CTA artwork has room for its label')
}

async function verifyMusic(page) {
  await page.waitForFunction(()=>{
    const {music,musicId,musicVolume} = playableTest.game.sound
    return music?.playing(musicId) && Math.abs(music.volume(musicId)-musicVolume)<.002
  })
  return page.evaluate(()=>{
    const {music,musicId} = playableTest.game.sound
    const active = music._sounds.filter(sound=>!sound._paused)
    if(active.length!==1 || !active[0]._node.bufferSource?.loop) return null
    return {id:musicId,position:music.seek(musicId),duration:active[0]._node.bufferSource.buffer.duration}
  })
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
    const {page,errors,audio,external} = await openPlayable(ids,{viewport:ids===three ? portrait : landscape})
    await page.waitForFunction(()=>Number.isFinite(window.firstVisibleMs))
    const firstVisible = await page.evaluate(()=>Math.round(firstVisibleMs))
    // Browser frame delivery and cold Pixi hit testing can lag behind the 400 ms timer.
    assert.ok(firstVisible>=300 && firstVisible<=650,'First visible hint: '+firstVisible+' ms')
    assert.deepEqual(await page.evaluate(()=>playableTest.analytics.history().map(e=>e.name)),
      ['playable_ready','tutorial_shown'])
    assert.equal(await page.evaluate(()=>playableTest.game.sound.music.playing()),false)
    console.log('First visible hint in '+(ids===three ? 'portrait: ' : 'landscape: ')+firstVisible+' ms')
    await page.keyboard.press('F2')
    assert.equal(await page.getByText('Layout editor',{exact:true}).count(),0)
    if(ids===three) {
      await checkHints(page)
      await shot(page,'polished-playable-portrait')
      await drop(page,'witch','knight')
      await page.waitForFunction(()=>!playableTest.game.shelf.items.find(({id})=>id==='witch').returnMotion)
      assert.equal(await page.locator('#score').textContent(),'0 / 3')
      const music = await verifyMusic(page)
      assert.ok(music && Math.abs(music.duration-64.865)<.01)
      await page.locator('#sound').click()
      assert.equal(await page.evaluate(()=>playableTest.game.sound.music.playing()),false)
      await page.locator('#sound').click()
      assert.equal((await verifyMusic(page)).id,music.id)
      await page.evaluate(()=>{
        const {music,musicId} = playableTest.game.sound
        music.seek(music.duration()-.45,musicId)
      })
      await page.waitForFunction(()=>{
        const {music,musicId} = playableTest.game.sound
        return music.playing(musicId) && music.seek(musicId)<1
      })
      assert.equal((await verifyMusic(page)).id,music.id)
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
      const beforeReplay = await verifyMusic(page)
      await page.getByRole('button',{name:'REPLAY'}).press('Enter')
      const afterReplay = await verifyMusic(page)
      assert.equal(afterReplay.id,music.id)
      assert.ok(afterReplay.position>=beforeReplay.position)
      assert.equal(await page.locator('#score').textContent(),'0 / 3')
      assert.equal(await page.locator('#finish').isVisible(),false)
      await page.waitForFunction(()=>playableTest.analytics.history().some(event=>
        event.roundId===playableTest.analytics.roundId && event.name==='tutorial_shown'))
      const replayHint = await page.evaluate(()=>{
        const {events} = playableTest.analyticsSnapshot()
        return events.at(-1).elapsedMs-events.find(event=>event.name==='replay').elapsedMs
      })
      assert.ok(replayHint>=300 && replayHint<=650,'Replay hint: '+replayHint+' ms')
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
      await resize(page,portrait)
      await finish(page,ids)
      await page.getByRole('button',{name:'REPLAY'}).press('Enter')
      await resize(page,landscape)
      await finish(page,ids)
    }
    const snapshot = await page.evaluate(()=>playableTest.analyticsSnapshot())
    const names = snapshot.events.map(event=>event.name)
    const count = name=>names.filter(value=>value===name).length
    assert.equal(count('playable_ready'),1)
    assert.equal(count('first_interaction'),1)
    assert.equal(count('pair_completed'),ids.length*2)
    assert.equal(count('incorrect_drop'),ids===three ? 1 : 0)
    assert.equal(count('game_completed'),2)
    assert.equal(count('endcard_shown'),2)
    assert.equal(count('replay'),1)
    assert.equal(count('cta_click'),ids===three ? 1 : 0)
    assert.ok(names.indexOf('first_interaction')<names.indexOf('drag_started'))
    assert.ok(names.indexOf('game_completed')<names.indexOf('endcard_shown'))
    assert.ok(snapshot.activePlaytimeMs>0 && snapshot.activePlaytimeMs<snapshot.durationMs)
    assert.equal(new Set(snapshot.events.map(event=>event.roundId)).size,2)
    assert.ok(snapshot.events.every(event=>event.sessionId===snapshot.sessionId))
    assert.deepEqual(external,[])
    assert.ok(audio.length && audio.every(url=>new URL(url).pathname.endsWith('/market-day-loop.opus')))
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
    const music = await verifyMusic(page)
    assert.ok(music)
    const pointer = await page.evaluate(()=>playableTest.game.drag.id)
    await page.evaluate(()=>mockMraid.viewable(false))
    assert.deepEqual(await page.evaluate(id=>{
      const game = playableTest.game
      return [game.paused,!!game.drag,game.app.view.hasPointerCapture(id),
        game.app.ticker.started,game.sound.suspended,game.board.inert]
    },pointer),[true,false,false,false,true,true])
    assert.equal(await page.evaluate(()=>playableTest.game.sound.music.playing()),false)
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
    assert.equal((await verifyMusic(page)).id,music.id)
    await page.locator('#sound').click()
    await page.evaluate(()=>{mockMraid.viewable(false);mockMraid.viewable(true)})
    assert.equal(await page.evaluate(()=>playableTest.game.sound.music.playing()),false)
    await page.locator('#sound').click()
    assert.equal((await verifyMusic(page)).id,music.id)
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
    const events = await page.evaluate(()=>playableTest.analytics.history())
    assert.equal(events.filter(event=>event.name==='cta_click').length,1)
    assert.ok(events.some(event=>event.name==='ad_hidden'))
    assert.ok(events.some(event=>event.name==='ad_visible'))
    assert.equal(events.filter(event=>event.name==='game_completed').length,1)
    await page.evaluate(()=>playableTest.dispose())
    assert.deepEqual(await page.evaluate(name=>[mockMraid.count(name),mockMraid.count('ready')],event),[0,0])
    assert.equal(await page.locator('canvas').count(),0)
    assert.deepEqual(errors,[])
    assert.ok(audio.length && audio.every(url=>new URL(url).pathname.endsWith('/market-day-loop.opus')))
    console.log('Passed mock MRAID '+version+' readiness, visibility, CTA and disposal')
    await page.close()
  }

  const {page:early} = await openPlayable(three)
  await early.mouse.click(195,385)
  await resize(early,landscape)
  await early.waitForTimeout(750)
  assert.deepEqual(await early.evaluate(()=>playableTest.analytics.history().map(event=>event.name)),
    ['playable_ready','first_interaction','orientation_changed'])
  const sessionBefore = await early.evaluate(()=>playableTest.analytics.sessionId)
  assert.ok(await verifyMusic(early))
  await early.reload()
  await early.waitForFunction(()=>playableTest.game?.layout)
  assert.notEqual(await early.evaluate(()=>playableTest.analytics.sessionId),sessionBefore)
  assert.equal(await early.locator('canvas').count(),1)
  assert.equal(await early.evaluate(()=>playableTest.game.sound.music.playing()),false)
  await early.close()

  const {page:rotated} = await openPlayable(three)
  await rotated.waitForFunction(()=>playableTest.game.tutorial.started)
  const deadline = await rotated.evaluate(()=>playableTest.game.tutorial.deadline)
  await rotated.waitForTimeout(170)
  await resize(rotated,landscape)
  assert.equal(await rotated.evaluate(()=>playableTest.game.tutorial.deadline),deadline)
  await rotated.waitForFunction(()=>Number.isFinite(window.firstVisibleMs))
  assert.ok(await rotated.evaluate(()=>firstVisibleMs<=650))
  await rotated.close()

  const demo = await browser.newPage({viewport:{width:1500,height:844},acceptDownloads:true})
  await demo.route('**/src/playable/analytics/demo.js',async route=>{
    const response = await route.fetch()
    await route.fulfill({response,body:(await response.text()).replace(
      'const instance = new PlayableManager(', 'const instance = window.playableTest = new PlayableManager(')})
  })
  await demo.goto(origin+'/playable-demo.html')
  await demo.waitForFunction(()=>playableTest.game?.layout)
  await demo.waitForFunction(()=>playableTest.analytics.history().some(event=>event.name==='tutorial_shown'))
  await drop(demo,'witch','knight')
  await demo.waitForFunction(()=>!playableTest.game.shelf.items.find(item=>item.id==='witch').returnMotion)
  await finish(demo,three)
  await demo.getByRole('button',{name:'PLAY NOW'}).press('Enter')
  const downloadEvent = demo.waitForEvent('download')
  await demo.getByRole('button',{name:'Download JSON'}).click()
  const download = await downloadEvent
  const exported = JSON.parse(await readFile(await download.path(),'utf8'))
  assert.equal(exported.events.filter(event=>event.name==='cta_click').length,1)
  assert.equal(exported.events.filter(event=>event.name==='pair_completed').length,3)
  assert.equal(exported.events.filter(event=>event.name==='incorrect_drop').length,1)
  if(screenshots) {
    await shot(demo,'analytics-debug-panel')
    await writeFile(join(screenshots,'analytics-test-session.json'),JSON.stringify(exported,null,2))
  }
  await demo.setViewportSize(portrait)
  assert.equal(await demo.locator('#analytics').evaluate(panel=>panel.getBoundingClientRect().top)>=portrait.height,true)
  await demo.context().close()
  console.log('Passed analytics event ordering, early interaction, remount, debug panel and JSON download')

  console.log('Passed config validation, gameplay, tutorial, replay and Market Day audio lifecycle')
} finally {
  await browser?.close()
  await server.close()
}
