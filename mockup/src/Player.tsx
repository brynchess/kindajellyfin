import { AnimatePresence, motion } from 'motion/react'
import { ArrowLeft, AudioLines, Captions, Layers, Pause, Play, RotateCcw, RotateCw, SkipForward } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { go } from './App'
import { all, cueAt, segments, type Title } from './data'
import { focusEl } from './nav'
import { choice, Pickers, subs, type Panel } from './Pickers'

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

export function Player({ item, setArt }: { item: Title; setArt: (id: string, now?: boolean) => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const thumb = useRef<HTMLVideoElement>(null)
  const idle = useRef(0)
  const [time, setTime] = useState(0)
  const [length, setLength] = useState(52)
  const [paused, setPaused] = useState(true)
  const [visible, setVisible] = useState(true)
  const [scrub, setScrub] = useState<number | null>(null)
  const [panel, setPanel] = useState<Panel>(null)
  const [value, setValue] = useState(choice.current)
  const [stay, setStay] = useState(false)

  const next = all[(all.indexOf(item) + 1) % all.length]
  const inIntro = time >= segments.intro[0] && time < segments.intro[1]
  const inOutro = time >= segments.outro && !stay
  const shown = visible || paused || !!panel
  const cue = cueAt(subs.find((s) => s.index === value.sub)?.language, time)

  const wake = useCallback(() => {
    setVisible(true)
    clearTimeout(idle.current)
    idle.current = window.setTimeout(() => { setVisible(false); setScrub(null) }, 3500)
  }, [])
  const seek = useCallback((to: number) => {
    const v = video.current
    if (v) v.currentTime = Math.max(0, Math.min(to, (v.duration || 52) - 0.2))
  }, [])
  const toggle = () => { const v = video.current!; if (v.paused) void v.play(); else v.pause() }

  useEffect(() => {
    setArt(item.id, true)
    setStay(false)
    const v = video.current!
    v.currentTime = 0
    // Przeglądarka może zablokować start z dźwiękiem, wtedy ruszamy wyciszeni.
    v.play().catch(() => { v.muted = true; void v.play().catch(() => {}) })
    focusEl(document.getElementById('pp'))
    wake()
    return () => clearTimeout(idle.current)
  }, [item, setArt, wake])

  // Ukryty panel: pierwszy klawisz tylko go pokazuje, strzałki w bok od razu przewijają.
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (panel || e.key === 'Escape' || e.key === 'Backspace') return
      const onSkip = document.activeElement?.closest('.skip, .next')
      if (!shown && !onSkip) {
        e.preventDefault()
        e.stopPropagation()
        if (e.key === 'ArrowLeft') seek(video.current!.currentTime - 10)
        if (e.key === 'ArrowRight') seek(video.current!.currentTime + 10)
        if (e.key === ' ' || e.key === 'Enter') toggle()
        focusEl(document.getElementById(e.key.startsWith('ArrowL') || e.key.startsWith('ArrowR') ? 'scrub' : 'pp'))
      }
      wake()
    }
    addEventListener('keydown', onKey, true)
    return () => removeEventListener('keydown', onKey, true)
  }, [panel, seek, shown, wake])

  useEffect(() => { if (inIntro && !panel) document.getElementById('skip')?.focus({ preventScroll: true }) }, [inIntro])
  useEffect(() => { if (inOutro && !panel) document.getElementById('next')?.focus({ preventScroll: true }) }, [inOutro])
  useEffect(() => {
    if (inIntro || inOutro) return
    // Przycisk znika z animacją, więc fokus przenosimy od razu, zanim przepadnie.
    if (!document.activeElement?.matches('[data-f]:not(.skip, .next *)')) document.getElementById('pp')?.focus({ preventScroll: true })
  }, [inIntro, inOutro])
  useEffect(() => { if (scrub !== null && thumb.current) thumb.current.currentTime = scrub }, [scrub])

  const at = scrub ?? time
  const onScrubKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault()
      setScrub(Math.max(0, Math.min(length, at + (e.key === 'ArrowLeft' ? -2 : 2))))
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      if (scrub === null) toggle()
      else { seek(scrub); setScrub(null) }
    }
  }
  const fromPointer = (e: PointerEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    return Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * length
  }

  return (
    <motion.main className="player" data-ui={shown} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.5 }} onPointerMove={wake} onPointerDown={wake}>
      <video ref={video} src="/sintel-trailer.mp4" playsInline preload="auto"
        onClick={() => shown && toggle()}
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setLength(e.currentTarget.duration)}
        onPlay={() => setPaused(false)} onPause={() => setPaused(true)}
        onEnded={() => stay ? history.back() : go('graj/' + next.id)} />
      {cue && scrub === null && <p className="cue"><span>{cue}</span></p>}

      <AnimatePresence>
        {inIntro && (
          <motion.button key="skip" data-f id="skip" className="skip" onClick={() => seek(segments.intro[1])}
            initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 40 }}>
            <i style={{ transform: `scaleX(${(time - segments.intro[0]) / (segments.intro[1] - segments.intro[0])})` }} />
            <span>Pomiń czołówkę</span><SkipForward fill="currentColor" />
          </motion.button>
        )}
        {inOutro && (
          <motion.div key="next" className="next" data-row initial={{ opacity: 0, y: 60 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 60 }}>
            <img src={`/art/${next.id}-s.webp`} alt="" />
            <div>
              <small>Następne za {Math.max(0, Math.ceil(length - time))} s</small>
              <b>{next.episode ?? next.title}</b>
              <button data-f id="next" className="primary" onClick={() => go('graj/' + next.id)}><Play fill="currentColor" />Odtwórz</button>
              <button data-f className="quiet" onClick={() => setStay(true)}>Zostań na napisach</button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="hud" inert={!shown}>
        <div className="hud-top">
          <button data-f className="round" aria-label="Wróć" onClick={() => history.back()}><ArrowLeft /></button>
          <div><b>{item.title}</b>{item.episode && <span>{item.episode}</span>}</div>
        </div>
        <div className="hud-bottom">
          <div className="scrub" id="scrub" data-f role="slider" tabIndex={0} aria-label="Pozycja filmu" aria-valuemin={0} aria-valuemax={Math.round(length)} aria-valuenow={Math.round(at)} aria-valuetext={clock(at)}
            onKeyDown={onScrubKey} onBlur={() => setScrub(null)}
            onPointerMove={(e) => setScrub(fromPointer(e))} onPointerLeave={() => setScrub(null)} onClick={(e) => { seek(fromPointer(e as unknown as PointerEvent<HTMLElement>)); setScrub(null) }}>
            <div className="track">
              <i style={{ width: `${(time / length) * 100}%` }} />
              <em style={{ left: `${(segments.intro[1] / length) * 100}%` }} /><em style={{ left: `${(segments.outro / length) * 100}%` }} />
              <u style={{ left: `${(at / length) * 100}%` }} />
            </div>
            <div className="peek" data-on={scrub !== null} style={{ left: `clamp(8rem, ${(at / length) * 100}%, 100% - 8rem)` }}>
              <video ref={thumb} src="/sintel-trailer.mp4" muted playsInline preload="auto" /><span>{clock(at)}</span>
            </div>
          </div>
          <div className="controls" data-row>
            <button data-f id="pp" className="round big" aria-label={paused ? 'Odtwórz' : 'Pauza'} onClick={toggle}>{paused ? <Play fill="currentColor" /> : <Pause fill="currentColor" />}</button>
            <button data-f className="round" aria-label="Cofnij o 10 sekund" onClick={() => seek(time - 10)}><RotateCcw /></button>
            <button data-f className="round" aria-label="Przewiń o 10 sekund" onClick={() => seek(time + 10)}><RotateCw /></button>
            <span className="time">{clock(time)} <span>/ {clock(length)}</span></span>
            <button data-f className="text" onClick={() => setPanel('subs')}><Captions /><span>Napisy</span></button>
            <button data-f className="text" onClick={() => setPanel('audio')}><AudioLines /><span>Dźwięk</span></button>
            <button data-f className="text" onClick={() => setPanel('version')}><Layers /><span>Wersja</span></button>
          </div>
        </div>
      </div>
      <Pickers item={item} panel={panel} setPanel={(p) => { setPanel(p); wake() }} value={value} onChange={(c) => { choice.current = c; setValue(c) }} />
    </motion.main>
  )
}
