import { PlayableManager } from '../PlayableManager'
import { createPlayableConfig } from '../PlayableConfig'
import { sessionMetrics } from './metrics'
import '../endCard.css'
import './demo.css'

const instance = new PlayableManager(createPlayableConfig())
const panel = document.querySelector('#analytics')
panel.innerHTML = `
  <h2>Playable analytics</h2>
  <p class="analytics-note">Local session data</p>
  <dl class="analytics-ids"><dt>Session</dt><dd id="analytics-session"></dd>
    <dt>Round</dt><dd id="analytics-round"></dd></dl>
  <dl id="analytics-metrics"></dl>
  <div class="analytics-actions"><button type="button" id="analytics-copy">Copy JSON</button>
    <button type="button" id="analytics-download">Download JSON</button></div>
  <output id="analytics-status" aria-live="polite"></output>
  <h3>Event log</h3><ol id="analytics-events"></ol>
`
const find = name=>panel.querySelector('#analytics-'+name)
const seconds = ms=>ms===null ? '—' : (ms/1000).toFixed(2)+' s'
const yes = value=>value ? 'Yes' : 'No'
let rendered = 0

function render() {
  const snapshot = instance.analyticsSnapshot()
  const metrics = sessionMetrics(snapshot)
  find('session').textContent = snapshot.sessionId
  find('round').textContent = snapshot.roundId
  const rows = [
    ['First interaction',seconds(metrics.timeToFirstInteractionMs)],
    ['Active playtime',seconds(metrics.activePlaytimeMs)],
    ['Session duration',seconds(metrics.sessionDurationMs)],
    ['Correct matches',metrics.correctMatches],
    ['Incorrect drops',metrics.incorrectDrops],
    ['Completed',yes(metrics.completed)],
    ['CTA clicked',yes(metrics.ctaClicked)],
    ['Match success',metrics.matchSuccessRate===null ? '—' : Math.round(100*metrics.matchSuccessRate)+'%'],
  ]
  find('metrics').replaceChildren(...rows.flatMap(([label,value])=>{
    const term = document.createElement('dt')
    const description = document.createElement('dd')
    term.textContent = label
    description.textContent = value
    return [term,description]
  }))
  for(const event of snapshot.events.slice(rendered)) {
    const item = document.createElement('li')
    const heading = document.createElement('strong')
    const details = document.createElement('pre')
    heading.textContent = '+'+seconds(event.elapsedMs)+'  '+event.name
    details.textContent = JSON.stringify(event.data,null,2)
    item.append(heading,details)
    find('events').append(item)
  }
  rendered = snapshot.events.length
}

const unsubscribe = instance.analytics.subscribe(render)
const timer = setInterval(render,250)
const json = ()=>JSON.stringify(instance.analyticsSnapshot(),null,2)
find('copy').onclick = async ()=>{
  try {
    await navigator.clipboard.writeText(json())
    find('status').textContent = 'Copied'
  } catch {
    find('status').textContent = 'Clipboard unavailable. Use Download JSON.'
  }
}
find('download').onclick = ()=>{
  const url = URL.createObjectURL(new Blob([json()],{type:'application/json'}))
  const link = document.createElement('a')
  link.href = url
  link.download = 'artifact-keeper-session.json'
  link.click()
  setTimeout(()=>URL.revokeObjectURL(url),0)
}
function dispose() {
  clearInterval(timer)
  unsubscribe()
  instance.dispose()
  window.removeEventListener('pagehide',onPageHide)
}
function onPageHide(event) {if(!event.persisted) dispose()}
window.addEventListener('pagehide',onPageHide)
render()
if(import.meta.hot) import.meta.hot.dispose(dispose)
