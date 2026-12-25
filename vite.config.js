import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import { layoutEditor } from './vite.layout-editor.js'

export default defineConfig(({command,isPreview})=>{
  const editorEnabled = command==='serve' && !isPreview
  return {
    base:'./',
    server:{watch:{ignored:['**/dist-playable/**']}},
    plugins:editorEnabled?[layoutEditor()]:[],
    define:{__LAYOUT_EDITOR__:JSON.stringify(editorEnabled),__PLAYABLE_SINGLE__:'false'},
    build:{
      assetsInlineLimit:0,
      rollupOptions:{input:{
        game:fileURLToPath(new URL('./index.html',import.meta.url)),
        playable:fileURLToPath(new URL('./playable.html',import.meta.url)),
      }},
    },
  }
})
