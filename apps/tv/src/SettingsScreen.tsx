import { ACTIONS, BACKGROUNDS, COLORS, labelOf, languageCode, LANGUAGES, MODES, POSITIONS, SEGMENTS, SHELF, SIZES, STEPS, STILL, subtitleColor, subtitleScale, valueChoices, YES_NO, type Choice, type Jellyfin, type Settings, type UserConfig } from '@kinda/core'
import { useEffect, useRef, useState } from 'react'
import { BackHandler, Platform, ScrollView, StyleSheet, Text, View } from 'react-native'
import { Sheet } from './Sheet'
import { version } from './store'
import { dark, edge, glass, ink, text, u } from './theme'
import { Focusable, Rise, type FocusTarget } from './ui'

type Line = { label: string; note?: string; value: string; choices: () => Choice[] }
type Props = { jf: Jellyfin; settings: Settings; onSettings: (s: Settings) => void; config?: UserConfig; onConfig: (change: UserConfig) => Promise<void> }

export function SettingsScreen({ jf, settings, onSettings, config, onConfig }: Props) {
  const [open, setOpen] = useState<Line>()
  const [error, setError] = useState('')
  const focused = useRef<FocusTarget>(null)
  const close = () => { setOpen(undefined); setTimeout(() => focused.current?.requestTVFocus(), 60) }
  useEffect(() => {
    if (!open) return
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { close(); return true })
    return () => sub.remove()
  }, [open])

  const line = <T,>(label: string, values: readonly (readonly [T, string])[], now: T, set: (v: T) => void, note?: string): Line =>
    ({ label, note, value: labelOf(values, now), choices: () => valueChoices(values, now, (v) => { close(); set(v) }) })
  const account = (change: UserConfig) => { setError(''); onConfig(change).catch((e: Error) => setError(e.message)) }
  const local = (change: Partial<Settings>) => onSettings({ ...settings, ...change })
  const style = settings.subtitles
  const look = (change: Partial<Settings['subtitles']>) => local({ subtitles: { ...style, ...change } })
  // Serwer mógł zapisać ten sam język innym kodem (pl, pol); pokazujemy go jako naszą pozycję z listy.
  const language = (raw?: string) => (raw ? LANGUAGES.find(([c]) => c && languageCode(c) === languageCode(raw))?.[0] ?? raw : '')

  const groups: { title: string; note?: string; lines: Line[] }[] = [
    ...(config ? [{
      title: 'Języki', note: 'Zapisane na koncie Jellyfin, więc działają też w innych aplikacjach.', lines: [
        line('Język dźwięku', LANGUAGES, language(config.AudioLanguagePreference), (v) => account({ AudioLanguagePreference: v })),
        line('Język napisów', LANGUAGES, language(config.SubtitleLanguagePreference), (v) => account({ SubtitleLanguagePreference: v })),
        line('Kiedy włączać napisy', MODES, config.SubtitleMode ?? 'Default', (v) => account({ SubtitleMode: v })),
        line('Następny odcinek sam', YES_NO, config.EnableNextEpisodeAutoPlay ?? true, (v) => account({ EnableNextEpisodeAutoPlay: v })),
      ],
    }] : []),
    { title: 'Wygląd napisów', note: 'Nie dotyczy napisów graficznych PGS.', lines: [
      line('Rozmiar', SIZES, style.size, (size) => look({ size })), line('Kolor', COLORS, style.color, (color) => look({ color })),
      line('Tło', BACKGROUNDS, style.background, (background) => look({ background })), line('Położenie', POSITIONS, style.position, (position) => look({ position })),
    ] },
    { title: 'Pomijanie fragmentów', lines: SEGMENTS.map(([key, name]) => line(name, ACTIONS, settings.segments[key], (v) => local({ segments: { ...settings.segments, [key]: v } }))) },
    { title: 'Odtwarzanie', lines: [
      line('Krok przewijania', STEPS, settings.step, (step) => local({ step })),
      line('„Nadal oglądasz?”', STILL, settings.stillWatching, (stillWatching) => local({ stillWatching })),
      ...(Platform.OS === 'ios' ? [line('Dźwięk bezstratny', YES_NO, settings.lossless, (lossless) => local({ lossless }), 'TrueHD i DTS jako wielokanałowy PCM. Wymaga soundbara z eARC; bez niego dźwięk spadnie do stereo.')] : []),
    ] },
    ...(Platform.OS === 'ios' ? [{ title: 'Ekran główny Apple TV', note: 'Podpowiedzi widać, gdy kindajellyfin stoi w górnym rzędzie aplikacji. Pokazują profil otwarty ostatnio.', lines: [
      line('Podpowiedzi', SHELF, settings.shelf, (shelf) => local({ shelf })),
    ] }] : []),
  ]
  return (
    <View style={{ flex: 1 }}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.page}>
        <Rise style={{ gap: u(12) }}>
          <Text style={text.hero}>Ustawienia</Text>
          <Text style={text.small}>{jf.session!.user.Name}, {jf.session!.serverName ?? jf.server}. Wersja aplikacji {version}.</Text>
          {!!error && <Text style={text.body}>Nie udało się zapisać na serwerze: {error}</Text>}
        </Rise>
        {groups.map((g, gi) => (
          <View key={g.title} style={{ gap: u(12) }}>
            <Text style={text.title}>{g.title}</Text>
            {g.note && <Text style={text.small}>{g.note}</Text>}
            {g.title === 'Wygląd napisów' && (
              <View style={s.sample}>
                <Text style={[text.strong, s.sampleText, { fontSize: u(52 * subtitleScale[style.size]), color: subtitleColor[style.color] }, style.background === 'box' && { backgroundColor: 'rgba(0,0,0,0.7)' }]}>Przykładowy napis</Text>
              </View>
            )}
            {g.lines.map((l, i) => (
              <Focusable key={l.label} autoFocus={!gi && !i} scale={1.015} label={`${l.label}: ${l.value}`} onTarget={(t) => { focused.current = t }} onPress={() => setOpen(l)}>
                {(on) => (
                  <View style={[s.line, on && { backgroundColor: ink }]}>
                    <View style={{ flex: 1 }}>
                      <Text style={[text.strong, on && { color: dark }]}>{l.label}</Text>
                      {l.note && <Text style={[text.small, on && { color: dark }]}>{l.note}</Text>}
                    </View>
                    <Text style={[text.body, on && { color: dark }]}>{l.value}</Text>
                  </View>
                )}
              </Focusable>
            ))}
          </View>
        ))}
      </ScrollView>
      {open && <Sheet title={open.label} choices={open.choices()} />}
    </View>
  )
}
const s = StyleSheet.create({
  page: { width: u(1240), paddingLeft: edge, paddingTop: u(70), paddingBottom: u(120), gap: u(44) },
  line: { flexDirection: 'row', alignItems: 'center', gap: u(30), paddingVertical: u(20), paddingHorizontal: u(30), borderRadius: u(20), backgroundColor: glass },
  sample: { height: u(170), alignItems: 'center', justifyContent: 'center', borderRadius: u(20), backgroundColor: '#5d6b74' },
  sampleText: { paddingHorizontal: u(20), borderRadius: u(8), textShadowColor: '#000', textShadowRadius: 6 },
})
