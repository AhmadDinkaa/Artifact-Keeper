import { defineConfig } from 'vite'
import { layoutEditor } from './vite.layout-editor.js'

export default defineConfig(({command,isPreview})=>{
  const editorEnabled = command==='serve' && !isPreview
  return {
    base:'./',
    plugins:editorEnabled?[layoutEditor()]:[],
    define:{__LAYOUT_EDITOR__:JSON.stringify(editorEnabled)},
    build:{assetsInlineLimit:0},
  }
})
