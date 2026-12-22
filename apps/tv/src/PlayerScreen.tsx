import { activeSegment, embeddedPosition, nativePlayerProfile, segmentLabel, toSeconds, type Item, type Jellyfin, type MediaSource, type Segment } from '@kinda/core'
import { useKeepAwake } from 'expo-keep-awake'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Animated, BackHandler, StyleSheet, Text, useTVEventHandler, View } from 'react-native'
import { KindaPlayer, type PlayerHandle, type PlayerState } from '../modules/kinda-player/src'
import { episodeLabel, heading } from './media'
import { choicesFor, defaults, panelTitle, type Panel, type Picked } from './pickers'
import { Sheet } from './Sheet'
import { edge, ink, text, u } from './theme'
import { Button, Message, Rise } from './ui'

export type PlayRequest = { item: Item; picked: Picked; startSeconds: number; queue: Item[] }
type Ready = { source: MediaSource; url: string; session: string; start: number }
const clock = (s: number) => {
  const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, sec = String(Math.floor(s % 60)).padStart(2, '0')
  return h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`
}
const FORMATS: Record<string, string> = { dolbyVision: 'Dolby Vision', hdr10: 'HDR10', hdr10Plus: 'HDR10+', hlg: 'HLG' }

export function PlayerScreen({ jf, request, onExit, onNext }: { jf: Jellyfin; request: PlayRequest; onExit: () => void; onNext: (p: PlayRequest) => void }) {
  useKeepAwake()
  const { item, queue } = request
  const player = useRef<PlayerHandle>(null)
  const time = useRef(request.startSeconds)
  const [shownTime, setShownTime] = useState(request.startSeconds)
  const [picked, setPicked] = useState(request.picked)
  const [ready, setReady] = useState<Ready>()
  const [segments, setSegments] = useState<Segment[]>([])
  const [state, setState] = useState<PlayerState>('loading')
  const [error, setError] = useState('')
  const [paused, setPaused] = useState(false)
  const [format, setFormat] = useState('sdr')
  const [duration, setDuration] = useState(toSeconds(item.RunTimeTicks))
  const [visible, setVisible] = useState(true)
  const [panel, setPanel] = useState<Panel>()
  const [stay, setStay] = useState(false)
  const idle = useRef<ReturnType<typeof setTimeout>>(undefined)
  const fade = useRef(new Animated.Value(1)).current

  const next = queue[queue.findIndex((q) => q.Id === item.Id) + 1]
  const hasNext = queue.some((q) => q.Id === item.Id) && !!next
  const segment = activeSegment(segments, shownTime)
  const offerNext = hasNext && !stay && segment?.type === 'Outro'
  const hud = visible || paused || !!panel

  const wake = useCallback(() => {
    setVisible(true)
    clearTimeout(idle.current)
    idle.current = setTimeout(() => setVisible(false), 4000)
  }, [])
  const seek = useCallback((to: number) => {
    const t = Math.max(0, Math.min(to, duration ? duration - 1 : to))
    time.current = t
    setShownTime(t)
    void player.current?.seek(t)
  }, [duration])

  // Zmiana wersji ładuje inny plik od bieżącej chwili; dźwięk i napisy przełącza sam odtwarzacz.
  useEffect(() => {
    let live = true
    setReady(undefined); setError('')
    jf.playbackInfo(item.Id, nativePlayerProfile, { sourceId: picked.sourceId, audio: picked.audio, subtitle: picked.subtitle, startSeconds: time.current }).then((info) => {
      const source = info.MediaSources.find((s) => s.Id === picked.sourceId) ?? info.MediaSources[0]
      const url = source && jf.streamUrl(item.Id, source, info.PlaySessionId)
      if (!live) return
      if (url) setReady({ source, url, session: info.PlaySessionId, start: time.current })
      else setError('Serwer nie znalazł sposobu na odtworzenie tego pliku.')
    }).catch((e: Error) => { if (live) setError(e.message) })
    return () => { live = false }
  }, [jf, item.Id, picked.sourceId])

  useEffect(() => { jf.segments(item.Id).then(setSegments).catch(() => {}); wake(); return () => clearTimeout(idle.current) }, [jf, item.Id, wake])

  const latest = useRef({ paused, picked })
  latest.current = { paused, picked }
  useEffect(() => {
    if (!ready) return
    const send = (event: 'start' | 'progress' | 'stop') => jf.report(event, {
      itemId: item.Id, sourceId: ready.source.Id, playSessionId: ready.session, seconds: time.current, paused: latest.current.paused,
      audio: latest.current.picked.audio, subtitle: latest.current.picked.subtitle, direct: ready.source.SupportsDirectPlay,
    }).catch(() => {}) // brak sieci nie może zatrzymać filmu
    void send('start')
    const t = setInterval(() => void send('progress'), 10_000)
    return () => { clearInterval(t); void send('stop') }
  }, [jf, item.Id, ready])

  const goNext = useCallback(async () => {
    if (!next) return onExit()
    try {
      const full = await jf.item(next.Id)
      if (full.MediaSources?.[0]) onNext({ item: full, picked: defaults(full.MediaSources[0]), startSeconds: 0, queue })
    } catch (e) { setError(e instanceof Error ? e.message : String(e)) }
  }, [jf, next, onExit, onNext, queue])

  useEffect(() => { if (segment?.action === 'skip') seek(segment.end) }, [segment?.action, segment?.end, seek])
  useEffect(() => { Animated.timing(fade, { toValue: hud ? 1 : 0, duration: 280, useNativeDriver: true }).start() }, [fade, hud])

  useTVEventHandler((e) => {
    if (panel || !e?.eventType || e.eventType === 'blur' || e.eventType === 'focus') return
    if (e.eventType === 'playPause') { setPaused((p) => !p); wake(); return }
    if (!hud && !segment) {
      if (e.eventType === 'left') seek(time.current - 10)
      if (e.eventType === 'right') seek(time.current + 10)
    }
    wake()
  })
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (panel) setPanel(undefined)
      else if (visible && !paused) setVisible(false)
      else onExit()
      return true
    })
    return () => sub.remove()
  }, [onExit, panel, paused, visible])

  if (error) return <View style={s.black}><Message title="Nie udało się odtworzyć filmu" detail={error} action="Wróć" onPress={onExit} /></View>
  const streams = ready?.source.MediaStreams ?? []
  const position = (n?: number) => (n === undefined || n < 0 ? undefined : embeddedPosition(streams, n))
  return (
    <View style={s.black}>
      {ready && (
        <KindaPlayer ref={player} style={StyleSheet.absoluteFill} source={{ url: ready.url, headers: jf.headers, startSeconds: ready.start }} paused={paused}
          audioPosition={position(picked.audio)} subtitlePosition={position(picked.subtitle)}
          onTime={(e) => { time.current = e.nativeEvent.time; setShownTime(e.nativeEvent.time) }}
          onTracks={(e) => { setFormat(e.nativeEvent.videoFormat); if (e.nativeEvent.duration > 0) setDuration(e.nativeEvent.duration) }}
          onStatus={(e) => {
            setState(e.nativeEvent.state)
            if (e.nativeEvent.state === 'error') setError(e.nativeEvent.message ?? 'Nieznany błąd odtwarzacza')
            if (e.nativeEvent.state === 'ended') { if (hasNext && !stay) void goNext(); else onExit() }
          }} />
      )}
      <Animated.View style={[s.hud, { opacity: fade }]} pointerEvents={hud ? 'auto' : 'none'}>
        <View>
          <Text style={text.title}>{heading(item)}</Text>
          <Text style={text.small}>{[episodeLabel(item), FORMATS[format], state === 'buffering' || state === 'loading' ? 'wczytuję…' : undefined].filter(Boolean).join('   ')}</Text>
        </View>
        <View style={{ gap: u(26) }}>
          <View style={s.line}>
            <Text style={s.time}>{clock(shownTime)}</Text>
            <View style={s.track}><View style={[s.fill, { width: `${duration ? Math.min(100, (shownTime / duration) * 100) : 0}%` }]} /></View>
            <Text style={s.time}>{clock(duration)}</Text>
          </View>
          {hud && !segment && (
            <View style={s.controls}>
              <Button autoFocus title={paused ? 'Odtwórz' : 'Pauza'} onPress={() => { setPaused(!paused); wake() }} />
              <Button title="−10 s" onPress={() => { seek(time.current - 10); wake() }} />
              <Button title="+30 s" onPress={() => { seek(time.current + 30); wake() }} />
              <View style={{ flex: 1 }} />
              <Button title="Napisy" onPress={() => setPanel('subtitle')} />
              <Button title="Dźwięk" onPress={() => setPanel('audio')} />
              {(item.MediaSources?.length ?? 0) > 1 && <Button title="Wersja" onPress={() => setPanel('version')} />}
            </View>
          )}
        </View>
      </Animated.View>
      {segment?.action === 'ask' && !panel && (
        <Rise key={segment.type} axis="x" style={s.skip}>
          {offerNext
            ? <><Button autoFocus title="Następny odcinek" onPress={goNext} /><Button title="Zostań na napisach" onPress={() => setStay(true)} /></>
            : <Button autoFocus title={segmentLabel[segment.type]} onPress={() => seek(segment.end)} />}
        </Rise>
      )}
      {panel && <Sheet title={panelTitle[panel]} choices={choicesFor(panel, panel === 'version' ? item.MediaSources ?? [] : ready ? [ready.source] : [], picked, (p) => { setPicked(p); setPanel(undefined) })} />}
    </View>
  )
}
const s = StyleSheet.create({
  black: { ...StyleSheet.absoluteFill, backgroundColor: '#000' },
  hud: { ...StyleSheet.absoluteFill, justifyContent: 'space-between', padding: edge, paddingVertical: u(60), backgroundColor: 'rgba(0,0,0,0.38)' },
  line: { flexDirection: 'row', alignItems: 'center', gap: u(26) },
  time: { ...text.strong, fontVariant: ['tabular-nums'] },
  track: { flex: 1, height: u(9), borderRadius: u(5), overflow: 'hidden', backgroundColor: 'rgba(255,255,255,0.3)' },
  fill: { height: '100%', backgroundColor: ink },
  controls: { flexDirection: 'row', gap: u(18) },
  skip: { position: 'absolute', right: edge, bottom: u(230), flexDirection: 'row', gap: u(18) },
})
