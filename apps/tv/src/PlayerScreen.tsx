import { activeSegment, AUDIO_DELAYS, cardImage, carryTracks, chapterChoices, choicesFor, clock, defaults, embeddedPosition, episodeLabel, heading, labelOf, nativePlayerProfile, panelTitle, playable, RATES, segmentLabel, SIZES, SUBTITLE_DELAYS, subtitleColor, subtitleFormat, subtitleMargin, subtitleScale, toSeconds, trickplayFor, valueChoices, type Choice, type Item, type Jellyfin, type MediaSource, type Panel, type Picked, type Segment, type Settings } from '@kinda/core'
import { Image } from 'expo-image'
import { useKeepAwake } from 'expo-keep-awake'
import { LinearGradient } from 'expo-linear-gradient'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Animated, AppState, BackHandler, Platform, StyleSheet, Text, useTVEventHandler, View } from 'react-native'
import { KindaPlayer, type PlayerHandle, type PlayerState } from '../modules/kinda-player/src'
import { AudioLines, Back, Captions, Forward, Layers, ListVideo, Next, Pause, Play, Sliders } from './icons'
import { Scrubber } from './Scrubber'
import { Sheet } from './Sheet'
import { dark, edge, ink, mix, soft, text, u } from './theme'
import { Button, Focusable, Message, panelColor, Rise, Round, useTone } from './ui'

/** `auto` liczy odcinki włączone bez udziału widza. */
export type PlayRequest = { item: Item; picked: Picked; startSeconds: number; queue: Item[]; rate?: number; auto?: number }
type Ready = { source: MediaSource; url: string; session: string; start: number }
type AnyPanel = Panel | 'chapters' | 'more' | 'rate' | 'subtitleDelay' | 'audioDelay' | 'size'
const TITLES: Record<AnyPanel, string> = { ...panelTitle, chapters: 'Rozdziały', more: 'Więcej', rate: 'Tempo', subtitleDelay: 'Opóźnienie napisów', audioDelay: 'Opóźnienie dźwięku', size: 'Rozmiar napisów' }
const FORMATS: Record<string, string> = { dolbyVision: 'Dolby Vision', hdr10: 'HDR10', hdr10Plus: 'HDR10+', hlg: 'HLG' }
// Po błędzie dekodera prosimy Jellyfin o zgodny strumień HLS z wybraną ścieżką i wtopionymi napisami.
const compatibleProfile = {
  ...nativePlayerProfile, DirectPlayProfiles: [],
  TranscodingProfiles: nativePlayerProfile.TranscodingProfiles.map((p) => ({
    ...p, VideoCodec: 'h264', AudioCodec: 'aac', MaxAudioChannels: '2',
  })),
  SubtitleProfiles: [],
}
type Props = {
  jf: Jellyfin; request: PlayRequest; settings: Settings; autoNext: boolean
  onSettings: (s: Settings) => void; onExit: () => void; onNext: (p: PlayRequest) => void
}

export function PlayerScreen({ jf, request, settings, autoNext, onSettings, onExit, onNext }: Props) {
  useKeepAwake()
  const { item } = request
  const player = useRef<PlayerHandle>(null)
  const time = useRef(request.startSeconds)
  const [shownTime, setShownTime] = useState(request.startSeconds)
  const [picked, setPicked] = useState(request.picked)
  const [failedSource, setFailedSource] = useState<string>()
  const fallback = failedSource !== undefined && failedSource === picked.sourceId
  const serverAudio = fallback ? picked.audio : undefined
  const serverSubtitle = fallback ? picked.subtitle : undefined
  const [ready, setReady] = useState<Ready>()
  const [segments, setSegments] = useState<Segment[]>([])
  const [state, setState] = useState<PlayerState>('loading')
  const [error, setError] = useState('')
  const [paused, setPaused] = useState(false)
  const [format, setFormat] = useState('sdr')
  const [duration, setDuration] = useState(toSeconds(item.RunTimeTicks))
  const [visible, setVisible] = useState(true)
  const [panel, setPanel] = useState<AnyPanel>()
  const [stay, setStay] = useState(false)
  const [asking, setAsking] = useState(false)
  const [queue, setQueue] = useState(request.queue)
  const [rate, setRate] = useState(request.rate ?? 1)
  const [subtitleDelay, setSubtitleDelay] = useState(0)
  const [audioDelay, setAudioDelay] = useState(0)
  const [target, setTarget] = useState<number>()
  const [toBar, setToBar] = useState(false)
  const aim = useRef<number>(undefined)
  const onBar = useRef(false)
  const byButton = useRef(false) // skok przyciskiem: strzałki dalej przesuwają fokus
  const touched = useRef(false)
  const idle = useRef<ReturnType<typeof setTimeout>>(undefined)
  const commit = useRef<ReturnType<typeof setTimeout>>(undefined)
  const hold = useRef<ReturnType<typeof setInterval>>(undefined)
  const fade = useRef(new Animated.Value(1)).current
  const { glow, base } = useTone()

  const at = queue.findIndex((q) => q.Id === item.Id)
  const next = at >= 0 ? queue[at + 1] : undefined
  const segment = activeSegment(segments, shownTime, settings.segments)
  const offerNext = !!next && !stay && segment?.type === 'Outro'
  // Do startu obrazu panel zostaje, żeby widz widział tytuł i „wczytuję…”, a nie czarny ekran.
  const loading = state === 'loading'
  const hud = visible || paused || !!panel || target !== undefined || loading
  // Przyciski zostają na czas zanikania, dzięki czemu panel gaśnie, a nie znika.
  const [controls, setControls] = useState(true)
  useEffect(() => {
    if (hud) { setControls(true); return }
    const t = setTimeout(() => setControls(false), 260)
    return () => clearTimeout(t)
  }, [hud])
  const chapters = item.Chapters ?? []
  const trickplay = useMemo(() => (ready ? trickplayFor(item, ready.source.Id) : undefined), [item, ready])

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

  // Kilka naciśnięć z rzędu to jeden skok: film rusza dopiero, gdy widz przestanie wybierać.
  const land = useCallback(() => {
    clearTimeout(commit.current)
    if (aim.current !== undefined) seek(aim.current)
    aim.current = undefined
    setTarget(undefined)
  }, [seek])
  const nudge = useCallback((by: number, button = false) => {
    byButton.current = button
    const t = Math.max(0, Math.min((aim.current ?? time.current) + by, duration ? duration - 1 : Infinity))
    aim.current = t
    setTarget(t)
    wake()
    clearTimeout(commit.current)
    commit.current = setTimeout(land, 900)
  }, [duration, land, wake])
  const release = () => { clearInterval(hold.current); hold.current = undefined }
  useEffect(() => () => { release(); clearTimeout(commit.current); clearTimeout(idle.current) }, [])

  // Zmiana wersji ładuje inny plik od bieżącej chwili; dźwięk i napisy przełącza sam odtwarzacz.
  useEffect(() => {
    let live = true
    setReady(undefined); setError('')
    setState('loading')
    jf.playbackInfo(item.Id, fallback ? compatibleProfile : nativePlayerProfile, { help: fallback ? 2 : 0, sourceId: picked.sourceId, audio: picked.audio, subtitle: picked.subtitle, startSeconds: time.current }).then((info) => {
      const source = info.MediaSources.find((s) => s.Id === picked.sourceId) ?? info.MediaSources[0]
      const url = source && jf.streamUrl(item.Id, source, info.PlaySessionId)
      if (!live) return
      if (url) setReady({ source, url, session: info.PlaySessionId, start: time.current })
      else setError('Serwer nie znalazł sposobu na odtworzenie tego pliku.')
    }).catch((e: Error) => { if (live) setError(e.message) })
    return () => { live = false }
  }, [jf, item.Id, picked.sourceId, fallback, serverAudio, serverSubtitle])

  useEffect(() => { jf.segments(item.Id).then(setSegments).catch(() => {}) }, [jf, item.Id])
  useEffect(() => { wake() }, [item.Id, loading, wake])
  // Lista ze szczegółów kończy się na sezonie; na jego końcu dobieramy cały serial, bez odcinków specjalnych.
  useEffect(() => {
    if (next || !item.SeriesId || item.Type !== 'Episode') return
    let live = true
    jf.episodes(item.SeriesId).then((all) => { if (live) setQueue(all.filter((e) => e.ParentIndexNumber !== 0 || e.Id === item.Id)) }).catch(() => {})
    return () => { live = false }
  }, [jf, item.Id])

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
    return () => {
      clearInterval(t)
      void send('stop')
      if (Platform.OS === 'android' && !ready.source.SupportsDirectPlay) void jf.stopEncoding(ready.session).catch(() => {})
    }
  }, [jf, item.Id, ready])

  const goNext = useCallback(async (byHand: boolean) => {
    if (!next) return onExit()
    const auto = byHand || touched.current ? 0 : (request.auto ?? 0) + 1
    if (settings.stillWatching && auto >= settings.stillWatching) { setAsking(true); return }
    try {
      const full = await jf.item(next.Id)
      const s = full.MediaSources?.[0]
      if (s) onNext({ item: full, picked: ready ? { sourceId: s.Id, ...carryTracks(ready.source, picked, s) } : defaults(s), startSeconds: 0, queue, rate, auto })
      else setError('Następny odcinek nie ma pliku.')
    } catch (e) { setError(e instanceof Error ? e.message : String(e)) }
  }, [jf, next, onExit, onNext, picked, queue, rate, ready, request.auto, settings.stillWatching])
  useEffect(() => { if (segment?.action === 'skip') seek(segment.end) }, [segment?.action, segment?.end, seek])
  useEffect(() => { Animated.timing(fade, { toValue: hud ? 1 : 0, duration: 280, useNativeDriver: true }).start() }, [fade, hud])

  useEffect(() => {
    if (Platform.OS !== 'android') return
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') setPaused(true)
    })
    return () => sub.remove()
  }, [])

  useTVEventHandler((e) => {
    const type = e?.eventType
    if (!type || type === 'blur' || type === 'focus' || asking) return
    touched.current = true
    if (panel) return
    if (type === 'longLeft' || type === 'longRight') {
      release()
      if (e.eventKeyAction === 0 && (onBar.current || !hud)) {
        setToBar(true)
        const by = (type === 'longLeft' ? -2 : 2) * settings.step
        hold.current = setInterval(() => nudge(by), 160)
      }
      return
    }
    release()
    if (Platform.OS === 'android') {
      if (e.eventKeyAction === 0) return
      if (type === 'stop') return onExit()
      if (type === 'play' || type === 'pause') { setPaused(type === 'pause'); wake(); return }
      if (type === 'rewind' || type === 'fastForward') return nudge((type === 'rewind' ? -1 : 1) * settings.step)
    }
    if (type === 'playPause') { setPaused((p) => !p); wake(); return }
    const side = type === 'left' || type === 'swipeLeft' ? -1 : type === 'right' || type === 'swipeRight' ? 1 : 0
    // Machnięcie po ukrytym ekranie bywa przypadkowe, więc przewija dopiero na pasku. Zaczęte przewijanie trwa,
    // nawet gdy pasek nie zdążył jeszcze przejąć fokusu.
    if (side && (onBar.current || (aim.current !== undefined && !byButton.current) || (!hud && !type.startsWith('swipe')))) {
      if (!hud) setToBar(true)
      nudge(side * settings.step)
      return
    }
    if (!hud) setToBar(false)
    // Wybranie „Pomiń czołówkę” nie ma wywoływać całego panelu.
    if (!hud && segment && type === 'select') return
    wake()
  })
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (asking) onExit()
      else if (panel) setPanel(undefined)
      else if (aim.current !== undefined) { clearTimeout(commit.current); aim.current = undefined; setTarget(undefined) }
      else if (visible && !paused && !loading) setVisible(false)
      else onExit()
      return true
    })
    return () => sub.remove()
  }, [asking, loading, onExit, panel, paused, visible])

  const source = useMemo(() => ready && {
    url: ready.url, headers: jf.headers, startSeconds: ready.start, lossless: settings.lossless,
    externalSubtitles: (fallback ? [] : ready.source.MediaStreams ?? []).filter((s) => s.Type === 'Subtitle' && s.IsExternal && playable(s))
      .map((s) => ({ index: s.Index, url: jf.subtitleUrl(item.Id, ready.source.Id, s), format: subtitleFormat(s) })),
  }, [item.Id, jf, ready, fallback])

  if (error) return <View style={s.black}><Message title="Nie udało się odtworzyć filmu" detail={error} action="Wróć" onPress={onExit} /></View>
  const streams = ready?.source.MediaStreams ?? []
  const position = (n?: number) => (n === undefined || n < 0 ? undefined : embeddedPosition(streams, n))
  const look = settings.subtitles
  const done = <T,>(set: (v: T) => void) => (v: T) => { set(v); setPanel(undefined); wake() }
  const go = (key: AnyPanel, label: string, note: string): Choice => ({ key, label, note, on: false, pick: () => setPanel(key) })
  const choices = (p: AnyPanel): Choice[] => {
    switch (p) {
      case 'chapters': return chapterChoices(chapters, shownTime, done(seek))
      case 'rate': return valueChoices(RATES, rate, done(setRate))
      case 'subtitleDelay': return valueChoices(SUBTITLE_DELAYS, subtitleDelay, done(setSubtitleDelay))
      case 'audioDelay': return valueChoices(AUDIO_DELAYS, audioDelay, done(setAudioDelay))
      case 'size': return valueChoices(SIZES, look.size, done((size) => onSettings({ ...settings, subtitles: { ...look, size } })))
      case 'more': return [
        go('rate', 'Tempo', labelOf(RATES, rate)), go('size', 'Rozmiar napisów', labelOf(SIZES, look.size)),
        ...(Platform.OS === 'ios' ? [go('subtitleDelay', 'Opóźnienie napisów', labelOf(SUBTITLE_DELAYS, subtitleDelay)), go('audioDelay', 'Opóźnienie dźwięku', labelOf(AUDIO_DELAYS, audioDelay))] : []),
      ]
      default: return choicesFor(p, p === 'version' ? item.MediaSources ?? [] : ready ? [ready.source] : [], picked, done(setPicked))
    }
  }
  return (
    <View style={s.black}>
      {source && (
        <KindaPlayer ref={player} style={StyleSheet.absoluteFill} source={source} paused={paused || asking} rate={rate} subtitleDelay={subtitleDelay} audioDelay={audioDelay}
          audioPosition={fallback ? undefined : position(picked.audio)} subtitlePosition={fallback ? undefined : position(picked.subtitle)}
          externalSubtitle={source.externalSubtitles.some((x) => x.index === picked.subtitle) ? picked.subtitle : undefined}
          subtitleStyle={{ scale: subtitleScale[look.size], color: subtitleColor[look.color], box: look.background === 'box', bottom: hud ? 0.28 : subtitleMargin[look.position] }}
          onTime={(e) => { time.current = e.nativeEvent.time; setShownTime(e.nativeEvent.time) }}
          onTracks={(e) => { setFormat(e.nativeEvent.videoFormat); if (e.nativeEvent.duration > 0) setDuration(e.nativeEvent.duration) }}
          onStatus={(e) => {
            setState(e.nativeEvent.state)
            if (e.nativeEvent.state === 'error' && Platform.OS === 'android' && !fallback && /DECOD|FORMAT|PARSING|UNSUPPORTED|AUDIO_TRACK/.test(e.nativeEvent.message ?? '')) {
              setFailedSource(picked.sourceId)
              return
            }
            if (e.nativeEvent.state === 'error') setError(e.nativeEvent.message ?? 'Nieznany błąd odtwarzacza')
            if (e.nativeEvent.state === 'ended') { if (next && autoNext && !stay) void goNext(false); else onExit() }
          }} />
      )}
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: fade }]} pointerEvents={hud ? 'auto' : 'none'}>
        <LinearGradient colors={['rgba(0,0,0,0.6)', 'transparent', 'transparent', 'rgba(0,0,0,0.87)']} locations={[0, 0.22, 0.5, 1]} style={StyleSheet.absoluteFill} />
        <View style={s.head}>
          <Text style={text.title}>{heading(item)}</Text>
          <Text style={text.small}>{[episodeLabel(item), fallback ? 'Tryb zgodności' : FORMATS[format], rate !== 1 ? labelOf(RATES, rate) : undefined, state === 'buffering' || state === 'loading' ? 'wczytuję…' : undefined].filter(Boolean).join('   ')}</Text>
        </View>
        {(hud || controls) && (
          <Animated.View style={[s.bottom, { transform: [{ translateY: fade.interpolate({ inputRange: [0, 1], outputRange: [u(42), 0] }) }] }]}>
            <Scrubber time={shownTime} target={target} duration={duration} chapters={chapters} trickplay={trickplay} headers={jf.headers} autoFocus={toBar}
              sheetUrl={(n) => jf.trickplayUrl(item.Id, ready!.source.Id, trickplay!, n)}
              onFocus={() => { onBar.current = true }} onBlur={() => { onBar.current = false }} onPress={() => { if (aim.current !== undefined) land(); else setPaused(!paused) }} />
            <View style={s.controls}>
              <Round autoFocus={!toBar} size={84} filled icon={paused ? Play : Pause} label={paused ? 'Odtwórz' : 'Pauza'} onPress={() => { setPaused(!paused); wake() }} />
              <Round icon={Back} label={`Cofnij o ${settings.step} sekund`} onPress={() => nudge(-settings.step, true)} />
              <Round icon={Forward} label={`Przewiń o ${settings.step} sekund`} onPress={() => nudge(settings.step, true)} />
              <Text style={s.time}>{clock(target ?? shownTime)} <Text style={{ color: soft }}>/ {clock(duration)}</Text></Text>
              <View style={{ flex: 1 }} />
              {next && <Button kind="quiet" icon={Next} title="Następny" onPress={() => void goNext(true)} />}
              {chapters.length > 1 && <Button kind="quiet" icon={ListVideo} title="Rozdziały" onPress={() => setPanel('chapters')} />}
              <Button kind="quiet" icon={Captions} title="Napisy" onPress={() => setPanel('subtitle')} />
              <Button kind="quiet" icon={AudioLines} title="Dźwięk" onPress={() => setPanel('audio')} />
              {(item.MediaSources?.length ?? 0) > 1 && <Button kind="quiet" icon={Layers} title="Wersja" onPress={() => setPanel('version')} />}
              <Button kind="quiet" icon={Sliders} title="Więcej" onPress={() => setPanel('more')} />
            </View>
          </Animated.View>
        )}
      </Animated.View>
      {segment?.action === 'ask' && !panel && !asking && target === undefined && (offerNext ? (
        <Rise key="next" from={u(60)} style={[s.next, { backgroundColor: panelColor({ base, glow }) }]}>
          <Image source={{ uri: cardImage(jf, next, true) }} cachePolicy="memory-disk" contentFit="cover" style={s.nextPic} />
          <View style={{ width: u(400), gap: u(6), justifyContent: 'center' }}>
            <Text style={text.small}>{autoNext && duration - shownTime <= 60 ? `Następny za ${Math.max(0, Math.ceil(duration - shownTime))} s` : 'Następny odcinek'}</Text>
            <Text numberOfLines={2} style={text.name}>{episodeLabel(next) ?? next.Name}</Text>
            <View style={{ flexDirection: 'row', gap: u(10), marginTop: u(10) }}>
              <Button autoFocus kind="chip" icon={Play} filled title="Odtwórz" onPress={() => void goNext(true)} />
              <Button kind="quiet" title="Zostań" about="Zostań na napisach" onPress={() => setStay(true)} />
            </View>
          </View>
        </Rise>
      ) : (
        <Rise key={segment.type} axis="x" style={s.skip}>
          <Focusable autoFocus label={segmentLabel[segment.type]} onPress={() => seek(segment.end)}>
            {(on) => (
              <View style={[s.pill, { backgroundColor: on ? ink : 'rgba(42,37,35,0.85)' }]}>
                <View style={[s.pillFill, { width: `${segment.progress * 100}%`, backgroundColor: on ? mix(ink, glow, 0.55) : 'rgba(255,255,255,0.19)' }]} />
                <Text style={[text.strong, { color: on ? dark : ink }]}>{segmentLabel[segment.type]}</Text>
                <Next size={u(28)} color={on ? dark : ink} fill={on ? dark : ink} />
              </View>
            )}
          </Focusable>
        </Rise>
      ))}
      {panel && <Sheet key={panel} title={TITLES[panel]} choices={choices(panel)} />}
      {asking && (
        <View style={[s.black, { zIndex: 20 }]}>
          <Message title="Nadal oglądasz?" detail={next ? `Następny odcinek: ${episodeLabel(next) ?? next.Name}` : undefined} action="Oglądaj dalej" onPress={() => { setAsking(false); void goNext(true) }}>
            <Button title="Wystarczy" onPress={onExit} />
          </Message>
        </View>
      )}
    </View>
  )
}
const s = StyleSheet.create({
  black: { ...StyleSheet.absoluteFill, backgroundColor: '#000' },
  head: { paddingHorizontal: edge, paddingTop: u(48), gap: u(4) },
  bottom: { position: 'absolute', left: edge, right: edge, bottom: u(46), gap: u(14) },
  controls: { flexDirection: 'row', alignItems: 'center', gap: u(15) },
  time: { ...text.strong, marginLeft: u(17), fontVariant: ['tabular-nums'] },
  skip: { position: 'absolute', right: edge, bottom: u(262) },
  pill: { flexDirection: 'row', alignItems: 'center', gap: u(17), paddingVertical: u(22), paddingHorizontal: u(34), borderRadius: u(40), overflow: 'hidden' },
  pillFill: { position: 'absolute', left: 0, top: 0, bottom: 0 },
  next: { position: 'absolute', right: edge, bottom: u(262), flexDirection: 'row', gap: u(30), padding: u(21), borderRadius: u(25) },
  nextPic: { width: u(357), height: u(201), borderRadius: u(15) },
})
