import { participants } from './participants.js'

const exactKeys = (value, keys) => value && typeof value === 'object' &&
  !Array.isArray(value) && Object.keys(value).length === keys.length &&
  keys.every(key => Object.hasOwn(value,key))

export const modes = ['portrait','landscape']
export const limits = {
  characterScale:[.35,2], itemScale:[.35,2], rotation:[-Math.PI,Math.PI],
}

export function coordinateLimits(mode, kind, axis) {
  if(mode==='landscape' || (kind==='characters' && axis===0)) {
    return kind==='characters' && axis===1 ? [-768,1536] : [-2,3]
  }
  return axis===0 ? [-768,1536] : [-1376,2752]
}

const inRange = (value,[min,max]) => Number.isFinite(value) && value>=min && value<=max

export function validLayout(layout) {
  const hasBrightness = Object.hasOwn(layout ?? {},'idleBrightness')
  const keys = hasBrightness ? [...modes,'idleBrightness'] : modes
  return exactKeys(layout,keys) &&
    (!hasBrightness || inRange(layout.idleBrightness,[0,100])) &&
    modes.every(mode => {
    const layer = layout[mode]
    return exactKeys(layer,['characters','items','characterScale','itemScale']) &&
      ['characterScale','itemScale'].every(key=>inRange(layer[key],limits[key])) &&
      ['characters','items'].every(kind=>{
        const rows = layer[kind]
        const item = kind==='items'
        return Array.isArray(rows) && rows.length===participants.length && rows.every(row=>
          Array.isArray(row) && row.length===(item?4:3) &&
          [0,1].every(axis=>inRange(row[axis],coordinateLimits(mode,kind,axis))) &&
          inRange(row[2],item?(mode==='portrait'?[8,400]:[.03,1.2]):[.1,2]) &&
          (!item || inRange(row[3],limits.rotation)))
      })
  })
}
