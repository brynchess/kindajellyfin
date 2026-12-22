import { createRoot } from 'react-dom/client'
import '@fontsource-variable/bricolage-grotesque/standard.css'
import '@fontsource-variable/figtree'
import './style.css'
import { App } from './App'

createRoot(document.getElementById('root')!).render(<App />)
