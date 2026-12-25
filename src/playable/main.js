import { PlayableManager } from './PlayableManager'
import { createPlayableConfig, playableConfig } from './PlayableConfig'
import './endCard.css'

const instance = new PlayableManager(import.meta.env.PLAYABLE_PROFILE
  ? createPlayableConfig({participantIds:import.meta.env.PLAYABLE_PROFILE})
  : playableConfig)
if(import.meta.hot) import.meta.hot.dispose(()=>instance.dispose())
