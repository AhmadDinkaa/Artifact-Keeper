import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { preview } from 'vite'
import { chromium } from 'playwright-core'

const base = '/Artifact-Keeper/'
const server = await preview({base,build:{outDir:'dist-pages'},preview:{host:'127.0.0.1',port:0}})
const root = 'http://127.0.0.1:'+server.httpServer.address().port+base
const entries = await readdir('dist-pages')
assert.deepEqual(entries.sort(),['THIRD_PARTY_NOTICES.txt','assets','index.html','playable-demo.html','playable.html'])
assert.equal((await readdir('dist-pages/assets')).filter(file=>file.endsWith('.mp3')).length,11)
assert.deepEqual(await readFile('dist-pages/playable.html'),await readFile('dist-playable/playable.html'))

let browser
try {
  browser = await chromium.launch({
    ...(process.env.CHROME_PATH ? {executablePath:process.env.CHROME_PATH} : {channel:'chrome'}),
    args:['--enable-unsafe-swiftshader'],
  })
  for(const [entry,total] of [['',10],['playable.html',3],['playable-demo.html',3]]) {
    const page = await browser.newPage({viewport:{width:390,height:844}})
    const errors = []
    const requests = []
    page.on('pageerror',error=>errors.push(error.message))
    page.on('console',message=>{if(message.type()==='error') errors.push(message.text())})
    page.on('request',request=>requests.push(request.url()))
    page.on('response',response=>{if(!response.ok() && response.status()!==304) errors.push(response.url())})
    await page.route('**/*',route=>route.request().url().startsWith(root) ? route.continue() : route.abort())
    await page.goto(root+entry)
    await page.waitForFunction(total=>document.querySelector('#score').textContent==='0 / '+total,total)
    await page.mouse.click(190,370)
    if(entry==='playable-demo.html') {
      assert.ok(await page.getByRole('heading',{name:'Playable analytics'}).isVisible())
      await page.locator('#analytics-events').getByText(/first_interaction/).waitFor()
    } else assert.equal(await page.locator('#analytics').count(),0)
    await page.setViewportSize({width:1280,height:390})
    await page.waitForFunction(()=>document.querySelector('#game').classList.contains('wide'))
    await page.waitForLoadState('networkidle')
    const network = requests.filter(url=>/^https?:/.test(url))
    assert.ok(network.every(url=>url.startsWith(root)))
    const mp3 = network.filter(url=>new URL(url).pathname.endsWith('.mp3'))
    assert.equal(new Set(mp3).size,entry==='' ? 11 : 0)
    if(entry==='playable.html') assert.deepEqual(network,[root+entry])
    assert.deepEqual(errors,[])
    console.log('Pages preview passed',base+entry,total+' pairs')
    await page.close()
  }
} finally {
  await browser?.close()
  await new Promise(resolve=>server.httpServer.close(resolve))
}
