import { PlayableManager } from './PlayableManager'
import { playableConfig } from './PlayableConfig'
import './endCard.css'

const instance = new PlayableManager(playableConfig)
if(import.meta.hot) import.meta.hot.dispose(()=>instance.dispose())
