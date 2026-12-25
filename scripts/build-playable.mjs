import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build, loadEnv } from 'vite'
import { createPlayableConfig } from '../src/playable/PlayableConfig.js'
import { publicGameUrl } from './public-game.mjs'
import { runtimeNotices } from './runtime-notices.mjs'

const root = fileURLToPath(new URL('../',import.meta.url))
const outDir = join(root,'dist-playable')
const assetsDir = join(root,'src','assets')
const manifestPath = join(assetsDir,'images.json')
const catalog = JSON.parse(await readFile(manifestPath,'utf8'))
const env = {...loadEnv('production',root),...process.env}
const format = env.VITE_PLAYABLE_AUDIO_FORMAT ?? 'opus'
if(!['opus','mp3'].includes(format)) throw new Error('VITE_PLAYABLE_AUDIO_FORMAT must be opus or mp3')
const audioPayload = (await readFile(join(assetsDir,'audio','market-day-loop.'+format))).toString('base64')
const profile = createPlayableConfig({
  participantIds:env.VITE_PLAYABLE_PARTICIPANTS?.split(',').map(id=>id.trim()),
})
const needed = new Set([
  'ui.logo','ui.pointer','ui.sound-on','ui.sound-off','ui.primary','item.witch',
  'background.workshop','background.workshop-landscape','shelf.landscape',
  'background.finale','background.finale-landscape',
])
for(const {id,itemId} of profile.participants) {
  needed.add('character.'+id+'.idle').add('character.'+id+'.equipped').add('item.'+itemId)
}
const selected = Object.entries(catalog).filter(([id])=>needed.has(id))
if(selected.length!==needed.size) throw new Error('Playable profile has missing images')

const virtualManifest = '\0playable-images'
const noRecordedAudio = '\0playable-no-legacy-audio'
const result = await build({
  root, configFile:false, publicDir:false, mode:'production', base:'./',
  define:{
    __LAYOUT_EDITOR__:'false',
    __PLAYABLE_SINGLE__:'true',
    __PLAYABLE_MP3_URL__:format==='mp3' ? JSON.stringify('data:audio/mpeg;base64,'+audioPayload) : 'null',
    'import.meta.env.VITE_PLAYABLE_CTA_URL':JSON.stringify(env.VITE_PLAYABLE_CTA_URL ?? publicGameUrl),
    'import.meta.env.PLAYABLE_PROFILE':JSON.stringify(profile.participantIds),
  },
  esbuild:{legalComments:'inline'},
  plugins:[{
    name:'playable-resources',
    enforce:'pre',
    resolveId(source,importer) {
      if(source==='./assets/manifest' && importer?.endsWith('/src/mount.js')) return virtualManifest
      if(source==='./recordedAudio' && importer?.endsWith('/src/SoundManager.js')) return noRecordedAudio
    },
    load(id) {
      if(id===noRecordedAudio) return 'export const originalMusic = undefined; export const revealSounds = {}'
      if(id!==virtualManifest) return
      return selected.map(([,path],i)=>`import asset${i} from ${JSON.stringify('/src/assets/'+path+'?inline')}`).join('\n')+
        '\nexport const manifest = ['+
        selected.map(([key],i)=>`{id:${JSON.stringify(key)},url:asset${i}}`).join(',')+']'
    },
  }],
  build:{
    write:false, outDir, assetsInlineLimit:()=>true, modulePreload:false,
    cssCodeSplit:false, minify:'esbuild', sourcemap:false,
    rollupOptions:{input:join(root,'playable.html'),output:{inlineDynamicImports:true}},
  },
})
const bundle = result.output
const [script,...extraChunks] = bundle.filter(file=>file.type==='chunk')
const htmlAsset = bundle.find(file=>file.fileName==='playable.html')
const css = bundle.filter(file=>file.fileName.endsWith('.css'))
if(!script || !htmlAsset || css.length!==1 || extraChunks.length ||
  script.imports.length || script.dynamicImports.length || script.referencedFiles.length ||
  bundle.length!==3) throw new Error('Expected only HTML, one script and one stylesheet')

const bytes = value=>Buffer.byteLength(value)
let html = String(htmlAsset.source)
let scripts = 0, styles = 0
html = html.replace(/<script\b[^>]*\bsrc="([^"]+)"[^>]*><\/script>/g,(_,src)=>{
  if(src.replace(/^\.\//,'')!==script.fileName) throw new Error('Unexpected script: '+src)
  scripts++
  // Closing HTML tags must stay escaped even if they occur inside a JS string.
  return '<script type="module">'+script.code.replace(/<\/script/gi,'<\\/script')+'</script>'
})
html = html.replace(/<link\b[^>]*\brel="stylesheet"[^>]*\bhref="([^"]+)"[^>]*>/g,(_,href)=>{
  if(href.replace(/^\.\//,'')!==css[0].fileName) throw new Error('Unexpected stylesheet: '+href)
  styles++
  return '<style>'+css[0].source+'</style>'
})
if(scripts!==1 || styles!==1 || /cta-preview|sourceMappingURL/.test(html)) {
  throw new Error('Standalone HTML contains unexpected output')
}

const modules = Object.entries(script.modules)
const credits = await runtimeNotices(root,modules.map(([id])=>id))
const noticeMarkup = '<template id="runtime-notices"><pre>'+credits.replaceAll('&','&amp;')
  .replaceAll('<','&lt;').replaceAll('>','&gt;')+'</pre></template>\n'
html = html.replace(/<\/body>/i,()=>noticeMarkup+'</body>')

const media = [...script.code.matchAll(/data:(image\/[^;,]+|audio\/[^;,]+);base64,([\w+/=]+)/g)]
const sums = items=>items.reduce((sum,[, ,base64])=>
  ({base64:sum.base64+base64.length,raw:sum.raw+Buffer.from(base64,'base64').length,count:sum.count+1}),
{base64:0,raw:0,count:0})
// Pixi and Howler also ship tiny inline capability probes.
const assets = media.filter(([, ,base64])=>base64.length>=1024)
const images = sums(assets.filter(([,mime])=>mime.startsWith('image/')))
const audio = sums(assets.filter(([,mime])=>mime.startsWith('audio/')))
const runtimeProbes = sums(media.filter(([, ,base64])=>base64.length<1024))
if(images.count!==selected.length || audio.count!==1 ||
  !assets.some(([,mime,data])=>mime.startsWith('audio/') && data===audioPayload)) {
  throw new Error('Unexpected media inventory: '+JSON.stringify({images,audio,expectedImages:selected.length}))
}
await mkdir(outDir,{recursive:true})
for(const entry of await readdir(outDir,{withFileTypes:true})) {
  if(entry.name==='playable.html' && entry.isFile()) continue
  throw new Error('Unexpected existing entry in dist-playable: '+entry.name)
}
await writeFile(join(outDir,'playable.html'),html)
const runtime = Object.fromEntries(['pixi','gsap','howler'].map(name=>[name,
  modules.filter(([id])=>id.includes(name==='pixi' ? '/node_modules/@pixi/' : '/node_modules/'+name+'/'))
    .reduce((sum,[,module])=>sum+module.renderedLength,0)]))
console.log(JSON.stringify({
  profile:profile.participantIds,format,html:bytes(html),images,audio,runtimeProbes,
  javascriptWithoutBase64:bytes(script.code)-images.base64-audio.base64-runtimeProbes.base64,
  css:bytes(css[0].source),notices:bytes(noticeMarkup),runtimeBeforeMinify:runtime,
  includedImages:selected.map(([id])=>id),
},null,2))
