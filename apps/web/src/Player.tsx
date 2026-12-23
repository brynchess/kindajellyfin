import { activeSegment, artOf, browserProfile, burned, cardImage, carryTracks, chapterChoices, choicesFor, clock, cuesAt, defaults, episodeLabel, heading, labelOf, panelTitle, RATES, segmentLabel, SIZES, subtitleColor, SUBTITLE_DELAYS, subtitleMargin, subtitleScale, toSeconds, trickplayFor, trickplayThumb, valueChoices, type Art, type Choice, type Cue, type Jellyfin, type MediaSource, type Panel, type Segment, type ServerHelp, type Settings } from '@kinda/core'
import type Hls from 'hls.js'
import { ArrowLeft, AudioLines, Captions, Layers, ListVideo, Maximize, Minimize, Pause, Play, RotateCcw, RotateCw, SkipForward, SlidersHorizontal, Volume2, VolumeX } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type RefObject } from 'react'
import { focusEl } from './nav'
import { browserCan, prepare, requestFor, saved, type PlayRequest } from './play'
import { back, swap } from './router'
import { BITRATES, loadBitrate, loadVolume, saveBitrate, saveVolume } from './store'
import { Loading, Message, message, Sheet } from './ui'

type Props = { jf: Jellyfin; settings: Settings; onSettings: (s: Settings) => void; autoNext: boolean }
type AnyPanel = Panel | 'chapters' | 'more' | 'rate' | 'delay' | 'size' | 'quality'
const TITLES: Record<AnyPanel, string> = { ...panelTitle, chapters: 'Rozdziały', more: 'Więcej', rate: 'Tempo', delay: 'Opóźnienie napisów', size: 'Rozmiar napisów', quality: 'Jakość' }
type Ready = { source: MediaSource; session: string; direct: boolean }

export function Player({ jf, id, setArt, ...rest }: Props & { id: string; setArt: (a: Art) => void }) {
  const [request, setRequest] = useState<PlayRequest>()
  const [error, setError] = useState('')
  useEffect(() => { requestFor(jf, id).then((r) => { setArt(artOf(jf, r.item)); setRequest(r) }).catch((e) => setError(message(e))) }, [jf, id, setArt])
  // Pełny ekran trwa między odcinkami, a kończy się razem z oglądaniem.
  useEffect(() => () => { setTimeout(() => { if (!location.hash.startsWith('#/graj/') && document.fullscreenElement) void document.exitFullscreen() }) }, [])
  if (error) return <div className="player"><Message title="Nie udało się odtworzyć filmu" detail={error} action="Wróć" onAction={back} /></div>
  return request ? <Screen jf={jf} request={request} {...rest} /> : <div className="player"><Loading /></div>
}

function Screen({ jf, request, settings, onSettings, autoNext }: Props & { request: PlayRequest }) {
  const { item } = request
  const video = useRef<HTMLVideoElement>(null)
  const time = useRef(request.start)
  const [shownTime, setShownTime] = useState(request.start)
  const [duration, setDuration] = useState(toSeconds(item.RunTimeTicks))
  const [picked, setPicked] = useState(request.picked)
  const [bitrate, setBitrate] = useState(loadBitrate)
  const [help, setHelp] = useState<ServerHelp>(0)
  const [ready, setReady] = useState<Ready>()
  const [started, setStarted] = useState(false)
  const [waiting, setWaiting] = useState(true)
  const [paused, setPaused] = useState(false)
  const [error, setError] = useState('')
  const [segments, setSegments] = useState<Segment[]>([])
  const [queue, setQueue] = useState(request.queue)
  const [rate, setRate] = useState(request.rate ?? 1)
  const [delay, setDelay] = useState(0)
  const [volume, setVolume] = useState(loadVolume)
  const [muted, setMuted] = useState(false)
  const [visible, setVisible] = useState(true)
  const [panel, setPanel] = useState<AnyPanel>()
  const [stay, setStay] = useState(false)
  const [asking, setAsking] = useState(false)
  const [full, setFull] = useState(!!document.fullscreenElement)
  const [target, setTarget] = useState<number>()
  const [hover, setHover] = useState<number>()
  const aim = useRef<number>(undefined)
  const commit = useRef(0)
  const idle = useRef(0)
  const touched = useRef(false)

  const at = queue.findIndex((q) => q.Id === item.Id)
  const next = at >= 0 ? queue[at + 1] : undefined
  const segment = activeSegment(segments, shownTime, settings.segments)
  const offerNext = !!next && !stay && segment?.type === 'Outro'
  const hud = visible || paused || !!panel || target !== undefined || !started
  const chapters = item.Chapters ?? []
  const planned = (item.MediaSources ?? []).find((s) => s.Id === picked.sourceId)
  const subtitle = (ready?.source ?? planned)?.MediaStreams?.find((s) => s.Type === 'Subtitle' && s.Index === picked.subtitle)
  const baked = burned(subtitle) ? picked.subtitle : undefined
  const trickplay = useMemo(() => (ready ? trickplayFor(item, ready.source.Id) : undefined), [item, ready])

  const wake = useCallback(() => {
    setVisible(true)
    clearTimeout(idle.current)
    idle.current = window.setTimeout(() => { setVisible(false); setHover(undefined) }, 3500)
  }, [])
  const seek = useCallback((to: number) => {
    const t = Math.max(0, Math.min(to, duration ? duration - 1 : to))
    time.current = t
    setShownTime(t)
    const v = video.current
    if (v && v.readyState > 0) v.currentTime = t
  }, [duration])
  // Kilka naciśnięć z rzędu to jeden skok: film rusza dopiero, gdy widz przestanie wybierać.
  const land = useCallback(() => {
    clearTimeout(commit.current)
    if (aim.current !== undefined) seek(aim.current)
    aim.current = undefined
    setTarget(undefined)
  }, [seek])
  const aimAt = useCallback((to: number) => { aim.current = Math.max(0, Math.min(to, duration ? duration - 1 : to)); setTarget(aim.current); wake() }, [duration, wake])
  const nudge = useCallback((by: number) => {
    aimAt((aim.current ?? time.current) + by)
    clearTimeout(commit.current)
    commit.current = window.setTimeout(land, 700)
  }, [aimAt, land])
  const toggle = useCallback(() => { const v = video.current; if (!v) return; if (v.paused) void v.play().catch(() => {}); else v.pause() }, [])
  const fullscreen = useCallback(() => {
    const v = video.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null
    // Cała strona, a nie sam odtwarzacz: panele wyboru leżą poza nim. iPhone zna tylko pełny ekran filmu.
    if (document.fullscreenElement) void document.exitFullscreen()
    else if (document.documentElement.requestFullscreen) void document.documentElement.requestFullscreen().catch(() => {})
    else v?.webkitEnterFullscreen?.()
  }, [])
  useEffect(() => () => { clearTimeout(commit.current); clearTimeout(idle.current) }, [])
  useEffect(() => { wake(); if (started) focusEl(document.getElementById('pp')) }, [started, wake])
  useEffect(() => {
    const f = () => setFull(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', f)
    return () => document.removeEventListener('fullscreenchange', f)
  }, [])

  // Zmiana wersji, dźwięku, jakości albo napisów wtapianych w obraz to nowy strumień od bieżącej chwili.
  useEffect(() => {
    const v = video.current!
    let live = true, hls: Hls | undefined, session = '', recovered = false
    setStarted(false); setWaiting(true); setReady(undefined)
    const from = time.current
    const abort = new AbortController()
    const on = (name: string, f: () => void) => v.addEventListener(name, f, { signal: abort.signal })
    const start = async () => {
      const info = await jf.playbackInfo(item.Id, browserProfile(browserCan()), { sourceId: picked.sourceId, audio: picked.audio, subtitle: picked.subtitle, startSeconds: from, maxBitrate: bitrate || undefined, help })
      const source = info.MediaSources.find((s) => s.Id === picked.sourceId) ?? info.MediaSources[0]
      const url = source && jf.streamUrl(item.Id, source, info.PlaySessionId)
      if (source && !source.SupportsDirectPlay) session = info.PlaySessionId
      if (!live) { if (session) void jf.stopEncoding(session).catch(() => {}); return }
      if (!source || !url) throw new Error('Serwer nie znalazł sposobu na odtworzenie tego pliku.')
      const direct = !!source.SupportsDirectPlay
      // Przeglądarka czasem obiecuje więcej, niż umie. Wtedy prosimy serwer o więcej pracy, a dopiero na końcu się poddajemy.
      const worse = (why: string) => { if (!live) return; if (help < 2) setHelp(direct ? 1 : 2); else setError(why) }
      on('error', () => { if (!hls) worse('Przeglądarka nie potrafi odtworzyć tego filmu.') })
      const jump = () => { if (Math.abs(v.currentTime - from) > 1) v.currentTime = from }
      if (direct) { on('loadedmetadata', jump); v.src = url }
      else {
        const { default: Player } = await import('hls.js')
        if (!live) return
        if (Player.isSupported()) {
          const h = hls = new Player({ startPosition: from, maxBufferLength: 40, maxMaxBufferLength: 90, backBufferLength: 60 })
          h.on(Player.Events.ERROR, (_, d) => {
            if (!d.fatal) return
            if (d.type === Player.ErrorTypes.MEDIA_ERROR && !recovered) { recovered = true; h.recoverMediaError() } else worse(`Strumień z serwera się urwał (${d.details}).`)
          })
          h.loadSource(url)
          h.attachMedia(v)
        } else { on('loadedmetadata', jump); v.src = url }
      }
      setReady({ source, session: info.PlaySessionId, direct })
      // Po odświeżeniu strony przeglądarka może nie pozwolić na start z dźwiękiem; wtedy czekamy na widza.
      await v.play().catch((e: DOMException) => { if (live && e.name === 'NotAllowedError') { setPaused(true); setStarted(true); setWaiting(false) } })
    }
    start().catch((e) => { if (live) setError(message(e)) })
    return () => {
      live = false
      abort.abort()
      hls?.destroy()
      v.removeAttribute('src')
      v.load()
      if (session) void jf.stopEncoding(session).catch(() => {})
    }
  }, [jf, item.Id, picked.sourceId, picked.audio, baked, bitrate, help])

  const latest = useRef({ paused, picked })
  latest.current = { paused, picked }
  useEffect(() => {
    if (!ready) return
    const send = (event: 'start' | 'progress' | 'stop') => jf.report(event, {
      itemId: item.Id, sourceId: ready.source.Id, playSessionId: ready.session, seconds: time.current, paused: latest.current.paused,
      audio: latest.current.picked.audio, subtitle: latest.current.picked.subtitle, direct: ready.direct,
    }).catch(() => {}) // brak sieci nie może zatrzymać filmu
    void send('start')
    const t = setInterval(() => void send('progress'), 10_000)
    const bye = () => { void send('stop'); if (!ready.direct) void jf.stopEncoding(ready.session).catch(() => {}) }
    addEventListener('pagehide', bye)
    return () => { clearInterval(t); removeEventListener('pagehide', bye); saved(send('stop')) }
  }, [jf, item.Id, ready])

  useEffect(() => { jf.segments(item.Id).then(setSegments).catch(() => {}) }, [jf, item.Id])
  // Lista ze szczegółów kończy się na sezonie; na jego końcu dobieramy cały serial, bez odcinków specjalnych.
  useEffect(() => {
    if (next || !item.SeriesId || item.Type !== 'Episode') return
    let live = true
    jf.episodes(item.SeriesId).then((all) => { if (live) setQueue(all.filter((e) => e.ParentIndexNumber !== 0 || e.Id === item.Id)) }).catch(() => {})
    return () => { live = false }
  }, [jf, item.Id])
  useEffect(() => { if (video.current) video.current.playbackRate = rate }, [rate, ready])
  useEffect(() => { if (video.current) { video.current.volume = volume; video.current.muted = muted } }, [volume, muted])
  useEffect(() => { if (segment?.action === 'skip') seek(segment.end) }, [segment?.action, segment?.end, seek])

  const goNext = useCallback(async (byHand: boolean) => {
    if (!next) return back()
    const auto = byHand || touched.current ? 0 : (request.auto ?? 0) + 1
    if (settings.stillWatching && auto >= settings.stillWatching) { video.current?.pause(); setAsking(true); return }
    try {
      const whole = await jf.item(next.Id)
      const s = whole.MediaSources?.[0]
      if (!s) return setError('Następny odcinek nie ma pliku.')
      prepare({ item: whole, picked: ready ? { sourceId: s.Id, ...carryTracks(ready.source, picked, s) } : defaults(s), start: 0, queue, rate, auto })
      swap('graj/' + whole.Id)
    } catch (e) { setError(message(e)) }
  }, [jf, next, picked, queue, rate, ready, request.auto, settings.stillWatching])

  // Klawisze multimedialne i panel systemu.
  useEffect(() => {
    const m = navigator.mediaSession
    if (!m) return
    const uri = cardImage(jf, item, true)
    m.metadata = new MediaMetadata({ title: item.SeriesName ? episodeLabel(item) ?? item.Name : item.Name, artist: item.SeriesName, artwork: uri ? [{ src: uri }] : [] })
    const acts: [MediaSessionAction, (() => void) | null][] = [['play', toggle], ['pause', toggle], ['seekbackward', () => nudge(-settings.step)], ['seekforward', () => nudge(settings.step)], ['nexttrack', next ? () => void goNext(true) : null]]
    for (const [a, f] of acts) try { m.setActionHandler(a, f) } catch { /* starsza przeglądarka nie zna tej akcji */ }
    return () => { m.metadata = null; for (const [a] of acts) try { m.setActionHandler(a, null) } catch { /* jak wyżej */ } }
  }, [goNext, item, jf, next, nudge, settings.step, toggle])

  // Ukryty panel: pierwszy klawisz tylko go pokazuje, a strzałki w bok od razu przewijają.
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (panel || asking || error || e.altKey || e.ctrlKey || e.metaKey || e.key === 'Escape' || e.key === 'Backspace') return
      touched.current = true
      const side = e.key === 'ArrowLeft' || e.key === 'j' ? -1 : e.key === 'ArrowRight' || e.key === 'l' ? 1 : 0
      const used = () => { e.preventDefault(); e.stopPropagation() }
      // Na komputerze strzałki od razu przewijają; pilot telewizora chodzi nimi po przyciskach.
      const desk = matchMedia('(hover: hover) and (pointer: fine)').matches && (document.activeElement === document.body || document.activeElement?.id === 'pp')
      const offer = document.activeElement?.closest('.skip, .next')
      if (e.key === 'f') { used(); fullscreen() }
      else if (e.key === 'm') { used(); setMuted((m) => !m) }
      else if (e.key === 'k') { used(); toggle() }
      else if (e.key === 'j' || e.key === 'l' || (side && hud && desk)) { used(); nudge(side * settings.step) }
      else if (!hud && !offer) {
        used()
        if (side) nudge(side * settings.step)
        else if (e.key === ' ' || e.key === 'Enter') toggle()
        focusEl(document.getElementById(side ? 'scrub' : 'pp'))
      } else if (!hud && offer && e.key === 'Enter') return // „Pomiń czołówkę” nie ma wywoływać całego panelu
      wake()
    }
    addEventListener('keydown', onKey, true)
    return () => removeEventListener('keydown', onKey, true)
  }, [asking, error, fullscreen, hud, nudge, panel, settings.step, toggle, wake])

  const offer = segment?.action === 'ask' && !panel && !asking && target === undefined ? (offerNext ? 'next' : segment.type) : undefined
  useEffect(() => {
    if (offer) document.getElementById(offer === 'next' ? 'next' : 'skip')?.focus({ preventScroll: true })
    // Przycisk znika z animacją, więc fokus przenosimy od razu, zanim przepadnie.
    else if (!panel && !document.activeElement?.matches('[data-f]:not(.skip, .next *)')) document.getElementById('pp')?.focus({ preventScroll: true })
  }, [offer])

  if (error) return <div className="player"><Message title="Nie udało się odtworzyć filmu" detail={error} action="Wróć" onAction={back} /></div>
  const look = settings.subtitles
  const done = <T,>(set: (v: T) => void) => (v: T) => { set(v); setPanel(undefined); wake() }
  const link = (key: AnyPanel, note: string): Choice => ({ key, label: TITLES[key], note, on: false, pick: () => setPanel(key) })
  const choices = (p: AnyPanel): Choice[] => {
    switch (p) {
      case 'chapters': return chapterChoices(chapters, shownTime, done(seek))
      case 'rate': return valueChoices(RATES, rate, done(setRate))
      case 'delay': return valueChoices(SUBTITLE_DELAYS, delay, done(setDelay))
      case 'size': return valueChoices(SIZES, look.size, done((size) => onSettings({ ...settings, subtitles: { ...look, size } })))
      case 'quality': return valueChoices(BITRATES, bitrate, done((n) => { saveBitrate(n); setHelp(0); setBitrate(n) }))
      case 'more': return [link('quality', labelOf(BITRATES, bitrate)), link('rate', labelOf(RATES, rate)), link('size', labelOf(SIZES, look.size)), link('delay', labelOf(SUBTITLE_DELAYS, delay))]
      default: return choicesFor(p, p === 'version' ? item.MediaSources ?? [] : ready ? [ready.source] : planned ? [planned] : [], picked, done((n) => { if (n.sourceId !== picked.sourceId) setHelp(0); setPicked(n) }))
    }
  }
  const pointed = (e: PointerEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    return Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * duration
  }
  const onScrubKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); nudge((e.key === 'ArrowLeft' ? -1 : 1) * settings.step) }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (aim.current !== undefined) land(); else toggle() }
  }
  const peek = target ?? hover
  const share = (t: number) => `${duration ? Math.min(100, (t / duration) * 100) : 0}%`
  const how = !ready || ready.direct ? undefined : help === 2 || /TranscodeReasons=[^&]*(Video|Bitrate|Subtitle)/.test(ready.source.TranscodingUrl ?? '') ? 'serwer przelicza obraz' : undefined

  return (
    <main className="player" data-ui={hud} onPointerMove={(e) => { if (e.pointerType === 'mouse') wake() }}>
      <video ref={video} playsInline
        onPointerUp={(e) => { touched.current = true; if (e.pointerType === 'mouse') { if (e.button === 0) toggle() } else if (hud) setVisible(false); else wake() }}
        onDoubleClick={fullscreen}
        onTimeUpdate={(e) => { if (e.currentTarget.readyState > 1 && started) { time.current = e.currentTarget.currentTime; setShownTime(time.current) } }}
        onDurationChange={(e) => { const d = e.currentTarget.duration; if (Number.isFinite(d) && d > 0) setDuration(d) }}
        onPlay={() => setPaused(false)} onPause={(e) => setPaused(e.currentTarget.currentSrc !== '' && !e.currentTarget.ended && e.currentTarget.readyState > 0)}
        onWaiting={() => setWaiting(true)} onSeeking={() => setWaiting(true)} onSeeked={() => setWaiting(false)} onCanPlay={() => setWaiting(false)}
        onPlaying={() => { setWaiting(false); setStarted(true) }}
        onEnded={() => { if (next && autoNext && !stay) void goNext(false); else back() }} />
      {ready && subtitle && baked === undefined && <Subtitles key={`${ready.source.Id}-${subtitle.Index}`} jf={jf} itemId={item.Id} sourceId={ready.source.Id} index={subtitle.Index} pgs={subtitle.IsTextSubtitleStream === false} video={video} delay={delay}
        style={{ '--size': subtitleScale[look.size], '--low': `${subtitleMargin[look.position] * 100}%`, color: subtitleColor[look.color] } as CSSProperties} box={look.background === 'box'} />}
      {waiting && <Loading />}

      <AnimatePresence>
        {offer === 'next' && next ? (
          <motion.div key="next" className="next" data-row initial={{ opacity: 0, y: 60 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 60 }}>
            <img src={cardImage(jf, next, true)} alt="" />
            <div>
              <small>{autoNext && duration - shownTime <= 60 ? `Następny za ${Math.max(0, Math.ceil(duration - shownTime))} s` : 'Następny odcinek'}</small>
              <b>{episodeLabel(next) ?? next.Name}</b>
              <button data-f id="next" className="primary" onClick={() => void goNext(true)}><Play fill="currentColor" />Odtwórz</button>
              <button data-f className="quiet" onClick={() => setStay(true)}>Zostań na napisach</button>
            </div>
          </motion.div>
        ) : offer && segment ? (
          <motion.button key={offer} data-f id="skip" className="skip" onClick={() => seek(segment.end)} initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 40 }}>
            <i style={{ transform: `scaleX(${segment.progress})` }} /><span>{segmentLabel[segment.type]}</span><SkipForward fill="currentColor" />
          </motion.button>
        ) : null}
      </AnimatePresence>

      <div className="hud" inert={!hud}>
        <div className="hud-top">
          <button data-f className="round" aria-label="Wróć" onClick={back}><ArrowLeft /></button>
          <div><b>{heading(item)}</b><span>{[episodeLabel(item), rate !== 1 ? labelOf(RATES, rate) : undefined, how].filter(Boolean).join(', ')}</span></div>
        </div>
        <div className="hud-bottom">
          <div className="scrub" id="scrub" data-f role="slider" tabIndex={0} aria-label="Pozycja filmu" aria-valuemin={0} aria-valuemax={Math.round(duration)} aria-valuenow={Math.round(target ?? shownTime)} aria-valuetext={clock(target ?? shownTime)}
            onKeyDown={onScrubKey}
            onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); clearTimeout(commit.current); aimAt(pointed(e)) }}
            onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) aimAt(pointed(e)); else if (e.pointerType === 'mouse') setHover(pointed(e)) }}
            onPointerUp={land} onPointerCancel={() => { aim.current = undefined; setTarget(undefined) }} onPointerLeave={() => setHover(undefined)}>
            <div className="track">
              <i style={{ width: share(target ?? shownTime) }} />
              {chapters.slice(1).map((c) => <em key={c.StartPositionTicks} style={{ left: share(toSeconds(c.StartPositionTicks)) }} />)}
              <u style={{ left: share(target ?? shownTime) }} />
            </div>
            <div className="peek" data-on={peek !== undefined} style={{ left: `clamp(var(--half), ${share(peek ?? shownTime)}, 100% - var(--half))` }}>
              {trickplay && ready && peek !== undefined && <Thumb url={(n) => jf.signed(jf.trickplayUrl(item.Id, ready.source.Id, trickplay, n))} {...trickplayThumb(trickplay, peek)} />}
              <span>{clock(peek ?? shownTime)}</span>
            </div>
          </div>
          <div className="controls" data-row>
            <button data-f id="pp" className="round big" aria-label={paused ? 'Odtwórz' : 'Pauza'} onClick={toggle}>{paused ? <Play fill="currentColor" /> : <Pause fill="currentColor" />}</button>
            <button data-f className="round" aria-label={`Cofnij o ${settings.step} sekund`} onClick={() => nudge(-settings.step)}><RotateCcw /></button>
            <button data-f className="round" aria-label={`Przewiń o ${settings.step} sekund`} onClick={() => nudge(settings.step)}><RotateCw /></button>
            <span className="time">{clock(target ?? shownTime)} <span>/ {clock(duration)}</span></span>
            {next && <button data-f className="text" aria-label="Następny odcinek" onClick={() => void goNext(true)}><SkipForward /><span>Następny</span></button>}
            {chapters.length > 1 && <button data-f className="text" aria-label="Rozdziały" onClick={() => setPanel('chapters')}><ListVideo /><span>Rozdziały</span></button>}
            <button data-f className="text" aria-label="Napisy" onClick={() => setPanel('subtitle')}><Captions /><span>Napisy</span></button>
            <button data-f className="text" aria-label="Dźwięk" onClick={() => setPanel('audio')}><AudioLines /><span>Dźwięk</span></button>
            {(item.MediaSources?.length ?? 0) > 1 && <button data-f className="text" aria-label="Wersja" onClick={() => setPanel('version')}><Layers /><span>Wersja</span></button>}
            <button data-f className="text" aria-label="Więcej" onClick={() => setPanel('more')}><SlidersHorizontal /><span>Więcej</span></button>
            <span className="volume">
              <button data-f className="round" aria-label={muted ? 'Włącz dźwięk' : 'Wycisz'} onClick={() => setMuted(!muted)}>{muted || !volume ? <VolumeX /> : <Volume2 />}</button>
              <input type="range" min={0} max={1} step={0.05} tabIndex={-1} aria-label="Głośność" value={muted ? 0 : volume} onChange={(e) => { const n = Number(e.target.value); setMuted(false); setVolume(n); saveVolume(n) }} />
            </span>
            <button data-f className="round" aria-label={full ? 'Zamknij pełny ekran' : 'Pełny ekran'} onClick={fullscreen}>{full ? <Minimize /> : <Maximize />}</button>
          </div>
        </div>
      </div>
      <Sheet title={panel ? TITLES[panel] : ''} choices={panel && choices(panel)} onClose={() => { setPanel(undefined); wake() }} />
      {asking && <div className="asking"><Message title="Nadal oglądasz?" detail={next && `Następny odcinek: ${episodeLabel(next) ?? next.Name}`} action="Oglądaj dalej" onAction={() => { setAsking(false); void goNext(true) }}><button data-f className="primary" onClick={back}>Wystarczy</button></Message></div>}
    </main>
  )
}

/** Miniatura z arkusza. Rozmiar liczymy w procentach, więc skaluje się razem z ekranem. */
function Thumb({ url, sheet, x, y, width, height, sheetWidth, sheetHeight }: { url: (sheet: number) => string } & ReturnType<typeof trickplayThumb>) {
  const spot = (n: number, size: number, all: number) => `${all > size ? (n / (all - size)) * 100 : 0}%`
  return <div className="thumb" style={{ aspectRatio: `${width} / ${height}`, backgroundImage: `url("${url(sheet)}")`, backgroundSize: `${(sheetWidth / width) * 100}% ${(sheetHeight / height) * 100}%`, backgroundPosition: `${spot(x, width, sheetWidth)} ${spot(y, height, sheetHeight)}` }} />
}

type SubtitleProps = { jf: Jellyfin; itemId: string; sourceId: string; index: number; pgs: boolean; video: RefObject<HTMLVideoElement | null>; delay: number; style: CSSProperties; box: boolean }
function Subtitles({ jf, itemId, sourceId, index, pgs, video, delay, style, box }: SubtitleProps) {
  const [now, setNow] = useState<Cue[]>([])
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading')
  const late = useRef(delay)
  late.current = delay
  const canvas = useRef<HTMLDivElement>(null)
  const renderer = useRef<{ timeOffset: number }>(undefined)
  useEffect(() => { if (renderer.current) renderer.current.timeOffset = -delay }, [delay])

  useEffect(() => {
    let live = true, frame = 0, dispose = () => {}
    const abort = new AbortController()
    const fail = () => { if (live) setState('failed') }
    if (pgs) {
      Promise.all([import('libpgs'), import('libpgs/dist/libpgs.worker.js?url')]).then(async ([{ PgsRenderer }, worker]) => {
        await jf.pgsReady(itemId, sourceId, index, abort.signal)
        if (!live) return
        const surface = canvas.current!.appendChild(document.createElement('canvas'))
        const r = new PgsRenderer({ video: video.current!, canvas: surface, workerUrl: worker.default, subUrl: jf.pgsUrl(itemId, sourceId, index), timeOffset: -late.current })
        renderer.current = r
        dispose = () => { r.dispose(); surface.remove(); renderer.current = undefined }
        await r.ready
        if (live) setState('ready')
      }).catch(fail)
    } else {
      jf.cues(itemId, sourceId, index, abort.signal).then((cues) => {
        if (!live) return
        setState('ready')
        let shown = ''
        const tick = () => {
          const list = cuesAt(cues, (video.current?.currentTime ?? 0) - late.current)
          const key = list.map((c) => `${c.start}${c.text}`).join('|')
          if (key !== shown) { shown = key; setNow(list) }
          frame = requestAnimationFrame(tick)
        }
        tick()
      }).catch(fail)
    }
    return () => { live = false; abort.abort(); cancelAnimationFrame(frame); dispose() }
  }, [jf, itemId, sourceId, index, pgs, video])

  const lines = (top: boolean) => now.filter((c) => !!c.top === top)
  return (
    <>
      <div ref={canvas} className="pgs" />
      {[false, true].map((top) => !!lines(top).length && <div key={String(top)} className="cue" data-top={top || undefined} style={style}>{lines(top).map((c) => <p key={`${c.start}${c.text}`}><span className="cue-line" data-box={box || undefined} data-italic={c.italic}>{c.text}</span></p>)}</div>)}
      {state !== 'ready' && <p className="subtitle-state" role="status">{state === 'loading' ? 'Serwer przygotowuje napisy…' : 'Nie udało się wczytać napisów.'}</p>}
    </>
  )
}
