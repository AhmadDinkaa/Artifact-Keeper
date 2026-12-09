import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { chromium } from 'playwright-core'
import { validLayout } from '../src/layoutSchema.js'
import { participants } from '../src/participants.js'
import { readFile, open } from 'node:fs/promises'

const layout = JSON.parse(await readFile(new URL('../src/layout.json',import.meta.url)))
assert.ok(validLayout(layout))
participants.push({id:'fixture',itemId:'fixture',slot:10})
assert.equal(validLayout(layout),false)
for(const mode of ['portrait','landscape']){
  layout[mode].characters.push([...layout[mode].characters[0]])
  layout[mode].items.push([...layout[mode].items[0]])
}
assert.ok(validLayout(layout))
participants.pop()

const server = await createServer({server:{host:'127.0.0.1',port:0}})
await server.listen()
let browser
try {
  browser = await chromium.launch({
    ...(process.env.CHROME_PATH ? {executablePath:process.env.CHROME_PATH} : {channel:'chrome'}),
    args:['--enable-unsafe-swiftshader'],
  })
  const page = await browser.newPage({viewport:{width:390,height:844}})
  const errors = []
  page.on('pageerror',error=>errors.push(error.message))
  await page.route('**/src/main.js',async route=>{
    const response = await route.fetch()
    await route.fulfill({response,body:(await response.text()).replace(/^mount\(\);?$/m,
      'window.testInstance = mount(); window.testMount = mount; Object.defineProperty(window,"qaGame",{get:()=>testInstance.game})')})
  })
  let startup = 0
  let finale = 0
  await page.route('**/backgrounds/workshop.webp',route=>
    ++startup<=2 ? route.fulfill({status:503,body:'test failure'}) : route.continue())
  await page.route('**/backgrounds/finale.webp',route=>
    ++finale<=3 ? route.fulfill({status:503,body:'test failure'}) : route.continue())
  const wait = (fn,arg)=>page.waitForFunction(fn,arg,{timeout:10000})
  await page.goto('http://127.0.0.1:'+server.httpServer.address().port)
  const retryLoad = page.getByRole('button',{name:'Retry loading'})
  await retryLoad.click()
  await retryLoad.click()
  await wait(()=>window.qaGame)
  assert.equal(startup,3)

  // Accelerate the same animation timelines only in the test browser.
  await page.evaluate(async()=>{
    const url = performance.getEntriesByType('resource').find(e=>e.name.includes('/gsap.js?'))?.name
    if(!url) return
    const {gsap}=await import(url)
    gsap.globalTimeline.timeScale(12)
    window.testTimelines = ()=>gsap.globalTimeline.getChildren().filter(t=>t.isActive()).length
  })

  async function drop(index,target=index) {
    const {from,hit}=await page.evaluate(([index,target])=>{
      const g=qaGame, a=g.characters.actors[target], source=g.characters.actors[index]
      const item=g.shelf.items.find(o=>o.id===source.id)
      const bounds=a.forms[0].getBounds(), box=g.app.view.getBoundingClientRect()
      const xy=(x,y)=>[box.x+x*box.width/g.app.screen.width,box.y+y*box.height/g.app.screen.height]
      let hit,best=Infinity
      for(let y=Math.max(1,bounds.top+4);y<Math.min(g.app.screen.height,bounds.bottom);y+=5)
        for(let x=Math.max(1,bounds.left+4);x<Math.min(g.app.screen.width,bounds.right);x+=5){
          const d=Math.hypot(x-a.x,y-(a.y-a.height*.51))
          if(d<best&&g.characters.hit({x,y})===a&&document.elementFromPoint(...xy(x,y))===g.app.view){
            best=d;hit=xy(x,y)
          }
        }
      return {from:xy(item.x,item.y),hit}
    },[index,target])
    assert.ok(hit,'Expected a visible target')
    await page.mouse.move(...from)
    await page.mouse.down()
    await page.mouse.move(...hit)
    await page.mouse.up()
  }
  await drop(0,1)
  await wait(()=>!qaGame.shelf.items.find(i=>i.id==='witch').returnMotion)
  assert.equal(await page.evaluate(()=>qaGame.completed),0)

  const cdp=await page.context().newCDPSession(page)
  const rounds=Number(process.env.GAME_ROUNDS||2)
  for(let n=1;n<=rounds;n++){
    const width=n%2?390:844, height=n%2?844:390
    await page.setViewportSize({width,height})
    await wait(w=>qaGame.app.view.clientWidth===w && qaGame.layout.wide===(w===844),width)
    for(let i=0;i<10;i++){
      await drop(i)
      await wait(i=>qaGame.completed===i+1,i)
    }
    if(n===1){
      const retry=page.getByRole('button',{name:'Retry finale'})
      await retry.waitFor()
      await page.setViewportSize({width:395,height:849})
      assert.equal(await retry.count(),1)
      await retry.click()
      await retry.waitFor()
      assert.equal(await retry.count(),1)
      await retry.click()
    }
    await wait(()=>qaGame.phase==='won')
    assert.equal(await page.getByRole('button',{name:'Retry finale'}).count(),0)
    await page.locator('#again').click({force:true})
    assert.equal(await page.evaluate(()=>qaGame.completed),0)
    if([1,5,10,20,30,40,50].includes(n)){
      await cdp.send('HeapProfiler.collectGarbage')
      const stats={round:n,...await cdp.send('Runtime.getHeapUsage'),...await cdp.send('Memory.getDOMCounters'),
        ...await page.evaluate(()=>({stage:qaGame.app.stage.children.length,textures:qaGame.resources.images.size,
          blobUrls:qaGame.resources.urls.size,activeAnimations:window.testTimelines?.()??null,
          hintTimer:Number(!!qaGame.idleTimer),voices:qaGame.sound.active.size}))}
      console.log(JSON.stringify(stats))
      if(process.env.HEAP_AUDIT_DIR && [5,50].includes(n)){
        const chunks=[]
        const collect=({chunk})=>chunks.push(chunk)
        cdp.on('HeapProfiler.addHeapSnapshotChunk',collect)
        await cdp.send('HeapProfiler.takeHeapSnapshot',{reportProgress:false})
        cdp.off('HeapProfiler.addHeapSnapshotChunk',collect)
        const file=await open(process.env.HEAP_AUDIT_DIR+'/keeper-'+n+'.heapsnapshot','w')
        try{for(const chunk of chunks) await file.write(chunk)}finally{await file.close()}
      }
    }
    if(n%10===0) console.log('Completed',n)
  }
  await page.evaluate(()=>{
    testInstance.dispose()
    testInstance.dispose()
    window.testInstance=testMount()
  })
  await wait(()=>window.qaGame)
  assert.equal(await page.locator('canvas').count(),1)
  const navigation=page.waitForEvent('framenavigated',{predicate:frame=>frame===page.mainFrame()})
  server.ws.send({type:'full-reload',path:'*'})
  await navigation
  await wait(()=>window.qaGame)
  assert.equal(await page.locator('canvas').count(),1)
  assert.deepEqual(errors,[])
  console.log('Passed startup recovery, repeated finale failures, wrong drop, orientation, replay, remount and Vite reload')
} finally {
  await browser?.close()
  await server.close()
}
