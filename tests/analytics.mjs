import assert from 'node:assert/strict'
import { Analytics } from '../src/playable/analytics/Analytics.js'
import { aggregateMetrics, sessionMetrics } from '../src/playable/analytics/metrics.js'

let clock = 100
let ids = 0
const analytics = new Analytics({now:()=>clock,timestamp:()=>new Date(clock).toISOString(),id:()=>String(++ids)})
const received = []
const unsubscribe = analytics.subscribe(event=>received.push(event.name))
analytics.emit('playable_ready')
clock += 400
analytics.emit('first_interaction')
unsubscribe()
analytics.emit('incorrect_drop')
analytics.emit('pair_completed')
analytics.emit('game_completed')
analytics.emit('endcard_shown')
analytics.emit('cta_click')
const firstRound = analytics.roundId
analytics.emit('replay')
analytics.startRound()
assert.notEqual(analytics.roundId,firstRound)
clock += 2000
analytics.emit('pair_completed')
const exported = JSON.parse(analytics.exportJSON())
assert.ok(exported.events.every(event=>event.sessionId===analytics.sessionId))
assert.equal(exported.events.at(-1).roundId,analytics.roundId)
assert.deepEqual(received,['playable_ready','first_interaction'])
assert.equal(exported.events[1].timestamp,new Date(500).toISOString())
assert.equal(exported.events[1].elapsedMs,400)
const snapshot = {...exported,activePlaytimeMs:1600}
assert.deepEqual(sessionMetrics(snapshot),{
  timeToFirstInteractionMs:400,activePlaytimeMs:1600,sessionDurationMs:2400,
  correctMatches:2,incorrectDrops:1,completed:true,ctaClicked:true,matchSuccessRate:2/3,
})
assert.deepEqual(aggregateMetrics([snapshot,{events:[{name:'playable_ready'}]}]),{
  readySessions:2,endCardSessions:1,engagementRate:.5,completionRate:.5,endCardCtr:1,
})
assert.equal(aggregateMetrics([]).endCardCtr,null)
analytics.dispose()
clock += 1000
analytics.emit('ignored')
assert.deepEqual(analytics.snapshot(),exported)
console.log('Passed Analytics API, clocks, export, subscriptions and aggregate denominators')
