import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import { layoutEditor } from './vite.layout-editor.js'

export default defineConfig(({command,isPreview})=>{
  const editorEnabled = command==='serve' && !isPreview
  return {
    base:'./',
    plugins:editorEnabled?[layoutEditor()]:[],
    define:{__LAYOUT_EDITOR__:JSON.stringify(editorEnabled)},
    build:{
      assetsInlineLimit:0,
      rollupOptions:{input:{
        game:fileURLToPath(new URL('./index.html',import.meta.url)),
        playable:fileURLToPath(new URL('./playable.html',import.meta.url)),
      }},
    },
  }
})
