import { readFile, readdir } from 'node:fs/promises'
import { join, resolve } from 'node:path'

export async function runtimeNotices(root,moduleIds) {
  const packages = new Set(moduleIds.map(id=>id.match(/\/node_modules\/(@[^/]+\/[^/]+|[^/]+)/)?.[1])
    .filter(Boolean).sort())
  const notices = new Map()
  for(const name of packages) {
    const directory = join(root,'node_modules',name)
    const entries = await readdir(directory)
    const file = entries.find(entry=>/^licen[cs]e(?:\.(?:md|txt))?$/i.test(entry))
    if(!file) continue
    const license = (await readFile(resolve(directory,file),'utf8')).trim()
    if(!notices.has(license)) notices.set(license,[])
    notices.get(license).push(name)
  }
  return [
    'Artifact Keeper — runtime notices',
    'Medieval: Market Day — RandomMind, CC0 1.0. https://opengameart.org/content/medieval-market-day',
    'GSAP — Standard License. https://gsap.com/community/standard-license/ (see also bundled source headers).',
    ...Array.from(notices,([license,names])=>names.join(', ')+'\n'+license),
  ].join('\n\n')
}
