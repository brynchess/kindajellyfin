import { carryTracks, chapterAt, playable } from './playback'
import { describeAudio, describeSubtitle, describeVersion } from './tracks'
import { toSeconds, type Chapter, type MediaSource } from './types'

/** Pozycja na liście wyboru. */
export type Choice = { key: string; label: string; exact?: string; note?: string; tags?: string[]; on: boolean; pick: () => void }

export type Picked = { sourceId: string; audio?: number; subtitle?: number }
export type Panel = 'version' | 'audio' | 'subtitle'
export const panelTitle: Record<Panel, string> = { version: 'Wersja', audio: 'Dźwięk', subtitle: 'Napisy' }
const gb = (n?: number) => (n ? `${(n / 1e9).toLocaleString('pl', { maximumFractionDigits: 1 })} GB` : undefined)
export const clock = (s: number) => {
  const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, sec = String(Math.floor(s % 60)).padStart(2, '0')
  return h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`
}

/** Ustawienia startowe serwera dla danej wersji. Napisy −1 oznaczają wyłączone. */
export const defaults = (s: MediaSource): Picked => ({ sourceId: s.Id, audio: s.DefaultAudioStreamIndex, subtitle: s.DefaultSubtitleStreamIndex })

export function choicesFor(panel: Panel, sources: MediaSource[], now: Picked, set: (p: Picked) => void): Choice[] {
  const source = sources.find((s) => s.Id === now.sourceId) ?? sources[0]
  if (panel === 'version') {
    return sources.map((s) => {
      const r = describeVersion(s)
      return { key: s.Id, label: r.label + (r.guessed ? ' (prawdopodobnie)' : ''), exact: r.exact, tags: [...r.tags, gb(s.Size)].filter((x): x is string => !!x), on: s.Id === source?.Id, pick: () => set({ sourceId: s.Id, ...(source ? carryTracks(source, now, s) : defaults(s)) }) }
    })
  }
  const streams = source?.MediaStreams ?? []
  if (panel === 'audio') {
    return streams.filter((s) => s.Type === 'Audio').map(describeAudio).map((t) => ({ key: String(t.index), label: t.label, exact: t.exact, on: t.index === now.audio, pick: () => set({ ...now, audio: t.index }) }))
  }
  return [
    { key: 'off', label: 'Wyłączone', on: now.subtitle === undefined || now.subtitle < 0, pick: () => set({ ...now, subtitle: -1 }) },
    ...streams.filter((s) => s.Type === 'Subtitle' && playable(s)).map((s) => ({ s, t: describeSubtitle(s) })).map(({ s, t }) => ({
      key: String(t.index), label: t.label, exact: t.exact, tags: s.IsExternal ? ['osobny plik'] : [], on: t.index === now.subtitle, pick: () => set({ ...now, subtitle: t.index }),
    })),
  ]
}
export function chapterChoices(chapters: Chapter[], time: number, go: (seconds: number) => void): Choice[] {
  const now = chapterAt(chapters, time)
  return chapters.map((c, i) => {
    const at = toSeconds(c.StartPositionTicks)
    return { key: String(i), label: c.Name || `Rozdział ${i + 1}`, tags: [clock(at)], on: i === now, pick: () => go(at) }
  })
}
/** Lista gotowych wartości, np. tempo albo opóźnienie. */
export const valueChoices = <T,>(values: readonly (readonly [T, string])[], now: T, set: (v: T) => void): Choice[] =>
  values.map(([v, label]) => ({ key: String(v), label, on: v === now, pick: () => set(v) }))
export const labelOf = <T,>(values: readonly (readonly [T, string])[], now: T) => values.find(([v]) => v === now)?.[1] ?? String(now)
