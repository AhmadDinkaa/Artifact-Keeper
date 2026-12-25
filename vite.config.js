import { fileURLToPath } from 'node:url'
import { defineConfig, loadEnv } from 'vite'
import { layoutEditor } from './vite.layout-editor.js'
import { publicGameUrl } from './scripts/public-game.mjs'

const page = name=>fileURLToPath(new URL('./'+name+'.html',import.meta.url))

export default defineConfig(({command,isPreview,mode})=>{
  const editorEnabled = command==='serve' && !isPreview
  const portfolio = command==='build' && mode==='portfolio'
  const env = portfolio ? loadEnv(mode,process.cwd()) : {}
  return {
    base:'./',
    server:{watch:{ignored:['**/dist-playable/**','**/dist-pages/**']}},
    plugins:editorEnabled ? [layoutEditor()] : [],
    define:{
      __LAYOUT_EDITOR__:JSON.stringify(editorEnabled),
      __PLAYABLE_SINGLE__:'false',
      ...(portfolio ? {'import.meta.env.VITE_PLAYABLE_CTA_URL':
        JSON.stringify(env.VITE_PLAYABLE_CTA_URL ?? publicGameUrl)} : {}),
    },
    build:{
      outDir:portfolio ? 'dist-pages' : 'dist',
      assetsInlineLimit:0,
      rollupOptions:{input:{
        game:page('index'),
        ...(portfolio ? {demo:page('playable-demo')} : {playable:page('playable')}),
      }},
    },
  }
})
