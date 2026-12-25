import { readdir, copyFile, readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { build } from 'vite'
import { runtimeNotices } from './runtime-notices.mjs'

const root = fileURLToPath(new URL('../',import.meta.url))
const result = await build({root,mode:'portfolio'})
const moduleIds = result.output.filter(file=>file.type==='chunk').flatMap(file=>Object.keys(file.modules))
const assetsDir = new URL('../dist-pages/assets/',import.meta.url)
const audioDir = new URL('../src/assets/audio/',import.meta.url)
const reveals = await readdir(new URL('reveal/',audioDir))
const originalTracks = ['music.mp3',...reveals.filter(name=>name.endsWith('.mp3')).map(name=>'reveal/'+name)]
const emittedTracks = (await readdir(assetsDir)).filter(name=>name.endsWith('.mp3'))
const hashes = async (directory,files)=>(await Promise.all(files.map(async file=>
  createHash('sha256').update(await readFile(new URL(file,directory))).digest('hex')))).sort()
if(JSON.stringify(await hashes(assetsDir,emittedTracks))!==JSON.stringify(await hashes(audioDir,originalTracks))) {
  throw new Error('Pages must preserve exactly the original game’s existing MP3 assets')
}
execFileSync(process.execPath,['scripts/build-playable.mjs'],{cwd:root,stdio:'inherit'})
await copyFile(new URL('../dist-playable/playable.html',import.meta.url),
  new URL('../dist-pages/playable.html',import.meta.url))
await writeFile(new URL('../dist-pages/THIRD_PARTY_NOTICES.txt',import.meta.url),
  await runtimeNotices(root,moduleIds))
console.log('Pages package: dist-pages/index.html, playable.html and playable-demo.html')
