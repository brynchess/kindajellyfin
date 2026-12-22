import { AnimatePresence, MotionConfig, motion } from 'motion/react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Search, Users } from 'lucide-react'
import { get } from './data'
import { installNav } from './nav'
import { Details } from './Details'
import { Home } from './Home'
import { Library } from './Library'
import { Player } from './Player'

const readHash = () => location.hash.replace(/^#\/?/, '').split('/')
export const go = (path: string) => { location.hash = '/' + path }

const TABS = [['', 'Główna'], ['filmy', 'Filmy'], ['seriale', 'Seriale']] as const

export function App() {
  const [route, setRoute] = useState(readHash)
  const [art, setArtNow] = useState(route[1] || 'spring')
  const timer = useRef(0)
  // Szybkie przewijanie rzędu nie może przeładowywać tła przy każdym kroku.
  const setArt = useCallback((id: string, now = false) => {
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setArtNow(id), now ? 0 : 160)
  }, [])

  useEffect(() => {
    const onHash = () => setRoute(readHash())
    addEventListener('hashchange', onHash)
    const off = installNav()
    return () => { removeEventListener('hashchange', onHash); off() }
  }, [])

  const current = get(art)
  useEffect(() => {
    document.documentElement.style.setProperty('--tone', current.tone)
    document.documentElement.style.setProperty('--glow', current.glow)
  }, [current])

  const [page, id] = route
  const playing = page === 'graj'
  const screen =
    page === 'film' ? <Details key={'film' + id} item={get(id)} setArt={setArt} />
    : playing ? <Player key="graj" item={get(id)} setArt={setArt} />
    : page === 'filmy' || page === 'seriale' || page === 'szukaj' ? <Library key={page} mode={page} setArt={setArt} />
    : <Home key="home" setArt={setArt} shown={current} />

  return (
    <MotionConfig reducedMotion="user" transition={{ type: 'spring', stiffness: 260, damping: 32 }}>
      <div className={`stage at-${page || 'home'}`}>
        <div className="backdrop" aria-hidden>
          <AnimatePresence>
            <motion.img
              key={art}
              src={`/art/${art}.webp`}
              alt=""
              style={{ objectPosition: `${current.focal} 30%` }}
              initial={{ opacity: 0, scale: 1.07 }}
              animate={{ opacity: 1, scale: page === 'film' ? 1.05 : 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.9, ease: [0.2, 0.7, 0.2, 1] }}
            />
          </AnimatePresence>
          <div className="veil" />
        </div>

        {!playing && page !== 'film' && (
          <header className="top">
            <a className="brand" href="#/">kinda<b>jellyfin</b></a>
            <nav data-row aria-label="Główna nawigacja">
              {TABS.map(([path, name]) => (
                <button key={path} data-f className="tab" aria-current={page === path ? 'page' : undefined} onClick={() => go(path)}>
                  {name}
                  {page === path && <motion.i layoutId="tab" />}
                </button>
              ))}
              <button data-f className="tab icon" aria-label="Szukaj" aria-current={page === 'szukaj' ? 'page' : undefined} onClick={() => go('szukaj')}>
                <Search />{page === 'szukaj' && <motion.i layoutId="tab" />}
              </button>
            </nav>
            <div className="who"><Users aria-label="Oglądanie razem" /><Clock /><span className="avatar">B</span></div>
          </header>
        )}

        <AnimatePresence mode="wait">{screen}</AnimatePresence>
      </div>
    </MotionConfig>
  )
}

function Clock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => { const i = setInterval(() => setNow(new Date()), 10_000); return () => clearInterval(i) }, [])
  return <time>{now.toLocaleTimeString('pl', { hour: '2-digit', minute: '2-digit' })}</time>
}
