import '@fontsource-variable/bricolage-grotesque/standard.css'
import '@fontsource-variable/figtree'
import { MotionConfig } from 'motion/react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import './style.css'

createRoot(document.getElementById('root')!).render(
  <MotionConfig reducedMotion="user" transition={{ type: 'spring', stiffness: 260, damping: 32 }}><App /></MotionConfig>,
)
