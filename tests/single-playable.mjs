import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createServer } from 'node:http'
import { readFile, readdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright-core'
import { publicGameUrl } from '../scripts/public-game.mjs'

const artifact = resolve('dist-playable/playable.html')
const defaultHtml = await readFile(artifact)
const destination = 'https://example.test/playable-target'
const catalog = JSON.parse(await readFile(new URL('../src/assets/images.json',import.meta.url)))
const tracks = Object.fromEntries(await Promise.all(['opus','mp3'].map(async format=>[format,
  await readFile(new URL('../src/assets/audio/market-day-loop.'+format,import.meta.url))])))
const expected = {
  portrait:{width:390,height:844},
  landscape:{width:844,height:390},
}
const locations = {
  portrait:{
    witch:[[196,766],[82,530]],knight:[[312,765],[195,548]],king:[[80,768],[310,532]],
  },
  landscape:{
    witch:[[749,215],[207,240]],knight:[[749,324],[380,263]],king:[[749,106],[543,254]],
  },
}

function inventory(buffer,ids,format='opus') {
  const html = buffer.toString()
  const binary = [...html.matchAll(/data:image\/webp;base64,([\w+/=]+)/g)].map(([,base64])=>base64)
    .filter(base64=>base64.length>=1024)
  assert.equal(new Set(binary).size,binary.length)
  assert.equal(binary.length,ids.length*3+10)
  for(const [id,path] of Object.entries(catalog)) {
    const participant = id.match(/^character\.([^.]+)\./)?.[1] ?? id.match(/^item\.(.+)$/)?.[1]
    const needed = participant ? ids.includes(participant) || id==='item.witch'
      : !['ui.secondary','shelf.portrait'].includes(id)
    assert.equal(binary.includes(assetBytes.get(path)),needed,id)
  }
  const audio = [...html.matchAll(/data:audio\/[^;,]+;base64,([\w+/=]+)/g)].map(([,base64])=>base64)
    .filter(base64=>base64.length>=1024)
  assert.deepEqual(audio,[tracks[format].toString('base64')])
  assert.doesNotMatch(html,/<script\b[^>]*\bsrc=|<link\b[^>]*rel="stylesheet"|cta-preview|Download JSON|Layout editor|mockMraid|sourceMappingURL/i)
}
const assetBytes = new Map()
for(const path of Object.values(catalog)) {
  assetBytes.set(path,(await readFile(new URL('../src/assets/'+path,import.meta.url))).toString('base64'))
}
assert.deepEqual(await readdir(resolve('dist-playable')),['playable.html'])
inventory(defaultHtml,['witch','knight','king'])

let variant, configured, disabled
try {
  execFileSync(process.execPath,['scripts/build-playable.mjs'],{
    env:{...process.env,VITE_PLAYABLE_PARTICIPANTS:'witch,knight,king',VITE_PLAYABLE_CTA_URL:'',VITE_PLAYABLE_AUDIO_FORMAT:'opus'},
    stdio:'inherit',
  })
  disabled = await readFile(artifact)
  inventory(disabled,['witch','knight','king'])
  execFileSync(process.execPath,['scripts/build-playable.mjs'],{
    env:{...process.env,VITE_PLAYABLE_PARTICIPANTS:'witch,knight,king',VITE_PLAYABLE_CTA_URL:destination,VITE_PLAYABLE_AUDIO_FORMAT:'opus'},
    stdio:'inherit',
  })
  configured = await readFile(artifact)
  inventory(configured,['witch','knight','king'])
  execFileSync(process.execPath,['scripts/build-playable.mjs'],{
    env:{...process.env,VITE_PLAYABLE_PARTICIPANTS:'witch,knight,king,wizard',VITE_PLAYABLE_CTA_URL:destination,VITE_PLAYABLE_AUDIO_FORMAT:'mp3'},
    stdio:'inherit',
  })
  variant = await readFile(artifact)
  inventory(variant,['witch','knight','king','wizard'],'mp3')
} finally {
  await writeFile(artifact,defaultHtml)
}

const server = createServer((req,res)=>{
  res.setHeader('Content-Type','text/html; charset=utf-8')
  if(req.url==='/playable.html') res.end(defaultHtml)
  else if(req.url==='/disabled.html') res.end(disabled)
  else if(req.url==='/configured.html') res.end(configured)
  else if(req.url==='/four.html') res.end(variant)
  else {res.statusCode=404;res.end()}
})
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
const origin = 'http://127.0.0.1:'+server.address().port
let browser

async function open({orientation='portrait',touch=false,version,file=false,four=false,cta=false,noCta=false} = {}) {
  const context = await browser.newContext({
    viewport:expected[orientation],hasTouch:touch,isMobile:touch,offline:file,
  })
  const requests = []
  const errors = []
  const url = file ? pathToFileURL(artifact).href : origin+(
    four ? '/four.html' : cta ? '/configured.html' : noCta ? '/disabled.html' : '/playable.html')
  await context.route('**/*',route=>route.request().url()===url ? route.continue() : route.abort())
  await context.addInitScript(version=>{
    const events = []
    const push = Array.prototype.push
    const names = new Set(['playable_ready','tutorial_shown','first_interaction','drag_started','incorrect_drop',
      'pair_completed','game_completed','endcard_shown','replay','orientation_changed','cta_click','ad_hidden','ad_visible'])
    // Observe the production Analytics history without replacing the bundled app.
    Array.prototype.push = function(...values) {
      for(const value of values) if(value?.sessionId && value?.roundId && names.has(value.name)) {
        Reflect.apply(push,events,[value])
      }
      return Reflect.apply(push,this,values)
    }
    window.observedEvents = events
    window.audioLoops = []
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function(...args) {
      if(this.loop && this.buffer) window.audioLoops.push(this.buffer.duration)
      return Reflect.apply(start,this,args)
    }
    window.openedDestinations = []
    window.open = address=>{window.openedDestinations.push(address)}
    if(!version) return
    const callbacks = new Map()
    let state = 'loading', visible = false
    function emit(name,value) {for(const fn of callbacks.get(name) ?? []) fn(value)}
    window.bridgeTest = {
      ready(){state='default';emit('ready')},
      visible(value){
        visible=value
        emit(version===3 ? 'exposureChange' : 'viewableChange',version===3 ? (value ? 100 : 0) : value)
      },
    }
    window.mraid = {
      getVersion:()=>String(version)+'.0',getState:()=>state,isViewable:()=>visible,
      addEventListener(name,fn){
        if(!callbacks.has(name)) callbacks.set(name,new Set())
        callbacks.get(name).add(fn)
      },
      removeEventListener:(name,fn)=>callbacks.get(name)?.delete(fn),
      open:address=>window.openedDestinations.push(address),
    }
  },version)
  const page = await context.newPage()
  page.on('request',request=>requests.push(request.url()))
  page.on('pageerror',error=>errors.push(error.message))
  page.on('console',message=>{
    if(message.type()==='error') errors.push(message.text())
  })
  await page.goto(url)
  return {
    context,page,
    async close(){
      assert.deepEqual(requests.filter(request=>!request.startsWith('data:')&&!request.startsWith('blob:')),[url])
      assert.deepEqual(errors,[])
      await context.close()
    },
  }
}

async function event(page,name,count=1) {
  await page.waitForFunction(([name,count])=>observedEvents.filter(event=>event.name===name).length>=count,[name,count])
}

async function drop(page,orientation,item,actor=item,touch=null) {
  const [from] = locations[orientation][item]
  const [,to] = locations[orientation][actor]
  if(touch) {
    const point=([x,y])=>({x,y})
    await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point(from)]})
    await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[point(to)]})
    await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  } else {
    await page.mouse.move(...from)
    await page.mouse.down()
    await page.mouse.move(...to,{steps:4})
    await page.mouse.up()
  }
}

async function round(page,orientation,touch) {
  for(const [index,item] of ['witch','knight','king'].entries()) {
    await drop(page,orientation,item,item,touch)
    await page.waitForFunction(count=>document.querySelector('#score').textContent===count+' / 3',
      index+1,{timeout:5000}).catch(async error=>{
      throw new Error('Failed '+orientation+' drop for '+item+': '+
        JSON.stringify(await page.evaluate(()=>observedEvents.slice(-4))),{cause:error})
    })
  }
  await page.waitForFunction(()=>document.querySelector('#game').classList.contains('victory-transition'))
  assert.ok(await page.locator('#ad-cta').isDisabled())
  await event(page,'endcard_shown')
  assert.ok(await page.getByText('ALL ARTIFACTS RESTORED!').isVisible())
  assert.equal(await page.locator('#ad-cta').evaluate(button=>getComputedStyle(button).animationName),'ad-pulse')
  assert.equal(await page.locator('#ad-cta').evaluate(button=>getComputedStyle(button,'::before').animationName),'ad-shine')
  assert.equal(await page.locator('.ad-rays').evaluate(rays=>getComputedStyle(rays).animationName),'ad-rays')
}

try {
  browser = await chromium.launch({
    ...(process.env.CHROME_PATH ? {executablePath:process.env.CHROME_PATH} : {channel:'chrome'}),
    args:['--enable-unsafe-swiftshader'],
  })
  const mouse = await open({noCta:true})
  await event(mouse.page,'tutorial_shown')
  const latency = await mouse.page.evaluate(()=>observedEvents.find(e=>e.name==='tutorial_shown').elapsedMs-
    observedEvents.find(e=>e.name==='playable_ready').elapsedMs)
  assert.ok(latency>=300 && latency<=650,'Standalone tutorial latency: '+latency)
  console.log('Standalone portrait tutorial visible after '+latency+' ms')
  await drop(mouse.page,'portrait','witch','knight')
  await event(mouse.page,'incorrect_drop')
  assert.equal(await mouse.page.locator('#score').textContent(),'0 / 3')
  // The same potion is used again after its animated return to the shelf.
  await mouse.page.waitForTimeout(650)
  await round(mouse.page,'portrait')
  assert.ok(await mouse.page.locator('#ad-cta').isDisabled())
  await mouse.page.locator('#ad-replay').press('Enter')
  await event(mouse.page,'replay')
  assert.equal(await mouse.page.locator('#score').textContent(),'0 / 3')
  await mouse.page.setViewportSize(expected.landscape)
  await event(mouse.page,'orientation_changed')
  await drop(mouse.page,'landscape','witch')
  await event(mouse.page,'pair_completed',4)
  const events = await mouse.page.evaluate(()=>observedEvents)
  assert.equal(events.filter(event=>event.name==='first_interaction').length,1)
  assert.equal(new Set(events.map(event=>event.sessionId)).size,1)
  assert.notEqual(events.find(event=>event.name==='replay').roundId,events.at(-1).roundId)
  await mouse.close()

  const offline = await open({file:true,orientation:'landscape',touch:true})
  await event(offline.page,'playable_ready')
  assert.equal(await offline.page.evaluate(()=>audioLoops.length),0)
  const touch = await offline.context.newCDPSession(offline.page)
  await round(offline.page,'landscape',touch)
  assert.deepEqual(await offline.page.evaluate(()=>audioLoops.map(Math.round)),[65])
  await offline.page.locator('#ad-cta').press('Enter')
  assert.deepEqual(await offline.page.evaluate(()=>openedDestinations),[publicGameUrl])
  await offline.close()

  const four = await open({four:true})
  await event(four.page,'playable_ready')
  assert.equal(await four.page.locator('#score').textContent(),'0 / 4')
  assert.equal(await four.page.evaluate(()=>audioLoops.length),0)
  await four.page.mouse.click(190,360)
  await four.page.waitForFunction(()=>audioLoops.length===1)
  assert.ok(Math.abs(await four.page.evaluate(()=>audioLoops[0])-64.864896)<.015)
  await four.close()

  for(const version of [undefined,2,3]) {
    const check = await open({version,cta:true})
    if(version) {
      assert.equal(await check.page.locator('canvas').count(),0)
      await check.page.evaluate(()=>{bridgeTest.ready();bridgeTest.visible(true)})
    }
    await event(check.page,'playable_ready')
    if(version) {
      await check.page.evaluate(()=>bridgeTest.visible(false))
      await event(check.page,'ad_hidden')
      assert.ok(await check.page.locator('#game').evaluate(game=>game.inert))
      await check.page.evaluate(()=>bridgeTest.visible(true))
      await event(check.page,'ad_visible')
      assert.equal(await check.page.locator('#game').evaluate(game=>game.inert),false)
    }
    await round(check.page,'portrait')
    await check.page.locator('#ad-cta').press('Enter')
    await check.page.locator('#ad-cta').press('Enter')
    assert.deepEqual(await check.page.evaluate(()=>openedDestinations),[destination])
    assert.equal(await check.page.evaluate(()=>observedEvents.filter(e=>e.name==='cta_click').length),1)
    console.log('Standalone CTA passed through '+(version ? 'mock MRAID '+version : 'BrowserAdapter'))
    await check.close()
  }
  console.log('Passed standalone HTTP, offline file, mouse, touch, tutorial, orientation, final, replay, analytics and MRAID')
} finally {
  await browser?.close()
  await new Promise(resolve=>server.close(resolve))
}
