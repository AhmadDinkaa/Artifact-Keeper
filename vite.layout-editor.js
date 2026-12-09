import { readFile, writeFile, rename, unlink } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { validLayout } from './src/layoutSchema.js'

const layoutPath = fileURLToPath(new URL('./src/layout.json',import.meta.url))
const backupPath = layoutPath+'.bak'
const pendingPath = layoutPath+'.tmp'
const loopback = new Set(['127.0.0.1','::1','::ffff:127.0.0.1'])
const maxBytes = 16384

export function layoutEditor() {
  let saving = false
  return {
    name:'artifact-keeper-layout-editor',
    apply:'serve',
    handleHotUpdate({file}) {
      if(file.replaceAll('\\','/')===layoutPath.replaceAll('\\','/')) return []
    },
    configureServer(server) {
      server.middlewares.use('/__artifact-layout',async(req,res)=>{
        const respond = (status,message)=>{
          res.statusCode = status
          res.setHeader('Content-Type','application/json')
          res.end(JSON.stringify({message}))
        }
        const host = req.headers.host
        if(req.method!=='POST') return respond(405,'Use POST')
        if(!loopback.has(req.socket.remoteAddress) ||
           !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host ?? '') ||
           !['http://'+host,'https://'+host].includes(req.headers.origin) ||
           req.headers['x-artifact-layout']!=='1') return respond(403,'Local editor requests only')
        if(req.headers['content-type']!=='application/json') return respond(415,'Expected JSON')
        if(saving) return respond(409,'Another save is in progress')
        saving = true
        try {
          let bytes = 0
          const chunks = []
          for await(const chunk of req) {
            bytes += chunk.length
            if(bytes<=maxBytes) chunks.push(chunk)
          }
          if(bytes>maxBytes) return respond(413,'Layout exceeds size limit')
          let layout
          try {layout = JSON.parse(Buffer.concat(chunks).toString('utf8'))}
          catch {return respond(400,'Malformed JSON')}
          if(!validLayout(layout)) return respond(400,'Invalid layout values')
          const previous = await readFile(layoutPath)
          await writeFile(pendingPath,JSON.stringify(layout,null,2)+'\n')
          await writeFile(backupPath,previous)
          await rename(pendingPath,layoutPath)
          respond(200,'Saved to src/layout.json')
        } catch(error) {
          server.config.logger.error('Could not save layout: '+error.message)
          respond(500,'Could not save layout')
        } finally {
          await unlink(pendingPath).catch(()=>{})
          saving = false
        }
      })
    },
  }
}
