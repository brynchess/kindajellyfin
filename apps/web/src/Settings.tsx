import { ACTIONS, BACKGROUNDS, COLORS, labelOf, languageCode, LANGUAGES, MODES, POSITIONS, SEGMENTS, SIZES, STEPS, STILL, subtitleColor, subtitleScale, valueChoices, YES_NO, type Choice, type Jellyfin, type Settings, type UserConfig } from '@kinda/core'
import { useEffect, useState } from 'react'
import { BITRATES, loadBitrate, saveBitrate, version } from './store'
import { message, Sheet } from './ui'

type Line = { label: string; note?: string; value: string; choices: () => Choice[] }
type Props = { jf: Jellyfin; settings: Settings; onSettings: (s: Settings) => void; config?: UserConfig; onConfig: (change: UserConfig) => Promise<void>; onLogout: () => void }

export function SettingsPage({ jf, settings, onSettings, config, onConfig, onLogout }: Props) {
  const [open, setOpen] = useState<Line>()
  const [error, setError] = useState('')
  const [bitrate, setBitrate] = useState(loadBitrate)
  useEffect(() => { document.querySelector<HTMLElement>('.settings [data-f]')?.focus({ preventScroll: true }) }, [!config])

  const line = <T,>(label: string, values: readonly (readonly [T, string])[], now: T, set: (v: T) => void, note?: string): Line =>
    ({ label, note, value: labelOf(values, now), choices: () => valueChoices(values, now, (v) => { setOpen(undefined); set(v) }) })
  const account = (change: UserConfig) => { setError(''); onConfig(change).catch((e) => setError(message(e))) }
  const local = (change: Partial<Settings>) => onSettings({ ...settings, ...change })
  const style = settings.subtitles
  const look = (change: Partial<Settings['subtitles']>) => local({ subtitles: { ...style, ...change } })
  // Serwer mógł zapisać ten sam język innym kodem (pl, pol); pokazujemy go jako naszą pozycję z listy.
  const language = (raw?: string) => (raw ? LANGUAGES.find(([c]) => c && languageCode(c) === languageCode(raw))?.[0] ?? raw : '')

  const groups: { title: string; note?: string; sample?: boolean; lines: Line[] }[] = [
    ...(config ? [{
      title: 'Języki', note: 'Zapisane na koncie Jellyfin, więc działają też w innych aplikacjach.', lines: [
        line('Język dźwięku', LANGUAGES, language(config.AudioLanguagePreference), (v) => account({ AudioLanguagePreference: v })),
        line('Język napisów', LANGUAGES, language(config.SubtitleLanguagePreference), (v) => account({ SubtitleLanguagePreference: v })),
        line('Kiedy włączać napisy', MODES, config.SubtitleMode ?? 'Default', (v) => account({ SubtitleMode: v })),
        line('Następny odcinek sam', YES_NO, config.EnableNextEpisodeAutoPlay ?? true, (v) => account({ EnableNextEpisodeAutoPlay: v })),
      ],
    }] : []),
    { title: 'Wygląd napisów', note: 'Zapisany w tej przeglądarce. Nie dotyczy napisów graficznych.', sample: true, lines: [
      line('Rozmiar', SIZES, style.size, (size) => look({ size })), line('Kolor', COLORS, style.color, (color) => look({ color })),
      line('Tło', BACKGROUNDS, style.background, (background) => look({ background })), line('Położenie', POSITIONS, style.position, (position) => look({ position })),
    ] },
    { title: 'Pomijanie fragmentów', lines: SEGMENTS.map(([key, name]) => line(name, ACTIONS, settings.segments[key], (v) => local({ segments: { ...settings.segments, [key]: v } }))) },
    { title: 'Odtwarzanie', lines: [
      line('Jakość', BITRATES, bitrate, (n) => { saveBitrate(n); setBitrate(n) }, 'Niższa pomaga poza domem, ale serwer musi wtedy przeliczać film.'),
      line('Krok przewijania', STEPS, settings.step, (step) => local({ step })),
      line('„Nadal oglądasz?”', STILL, settings.stillWatching, (stillWatching) => local({ stillWatching })),
    ] },
  ]
  return (
    <main className="settings" data-vscroll="center">
      <h1>Ustawienia</h1>
      <p>{jf.session!.user.Name}, {jf.session!.serverName ?? jf.server}. Wersja aplikacji {version}.</p>
      {error && <p role="alert">Nie udało się zapisać na serwerze: {error}</p>}
      {groups.map((g) => (
        <section key={g.title}>
          <h2>{g.title}</h2>
          {g.note && <p>{g.note}</p>}
          {g.sample && <div className="sample"><span className="cue-line" data-box={style.background === 'box' || undefined} style={{ fontSize: `${1.9 * subtitleScale[style.size]}rem`, color: subtitleColor[style.color] }}>Przykładowy napis</span></div>}
          {g.lines.map((l) => <button key={l.label} data-f className="line" onClick={() => setOpen(l)}><span><b>{l.label}</b>{l.note && <small>{l.note}</small>}</span><span>{l.value}</span></button>)}
        </section>
      ))}
      <button data-f className="primary" onClick={onLogout}>Wyloguj z tej przeglądarki</button>
      <Sheet title={open?.label ?? ''} choices={open?.choices()} onClose={() => setOpen(undefined)} />
    </main>
  )
}
