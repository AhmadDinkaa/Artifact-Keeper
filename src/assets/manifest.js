import catalog from './images.json'

const images = import.meta.glob('./**/*.webp',{eager:true,query:'?url',import:'default'})

export const manifest = Object.entries(catalog).map(([id,path])=>({id,url:images['./'+path]}))
