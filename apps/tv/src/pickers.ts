import { describeAudio, describeSubtitle, describeVersion, type MediaSource } from '@kinda/core'
import type { Choice } from './Sheet'

export type Picked = { sourceId: string; audio?: number; subtitle?: number }
export type Panel = 'version' | 'audio' | 'subtitle'
export const panelTitle: Record<Panel, string> = { version: 'Wersja', audio: 'Dźwięk', subtitle: 'Napisy' }
const gb = (n?: number) => (n ? `${(n / 1e9).toLocaleString('pl', { maximumFractionDigits: 1 })} GB` : undefined)

/** Ustawienia startowe serwera dla danej wersji. Napisy −1 oznaczają wyłączone. */
export const defaults = (s: MediaSource): Picked => ({ sourceId: s.Id, audio: s.DefaultAudioStreamIndex, subtitle: s.DefaultSubtitleStreamIndex })

export function choicesFor(panel: Panel, sources: MediaSource[], now: Picked, set: (p: Picked) => void): Choice[] {
  const source = sources.find((s) => s.Id === now.sourceId) ?? sources[0]
  if (panel === 'version') {
    return sources.map((s) => {
      const r = describeVersion(s)
      return { key: s.Id, label: r.label + (r.guessed ? ' (prawdopodobnie)' : ''), exact: r.exact, tags: [...r.tags, gb(s.Size)].filter((x): x is string => !!x), on: s.Id === source?.Id, pick: () => set(defaults(s)) }
    })
  }
  const streams = source?.MediaStreams ?? []
  if (panel === 'audio') {
    return streams.filter((s) => s.Type === 'Audio').map(describeAudio).map((t) => ({ key: String(t.index), label: t.label, exact: t.exact, on: t.index === now.audio, pick: () => set({ ...now, audio: t.index }) }))
  }
  // Osobne pliki napisów dojdą razem z obsługą zewnętrznych ścieżek w module odtwarzacza.
  return [
    { key: 'off', label: 'Wyłączone', on: now.subtitle === undefined || now.subtitle < 0, pick: () => set({ ...now, subtitle: -1 }) },
    ...streams.filter((s) => s.Type === 'Subtitle' && !s.IsExternal).map((s) => describeSubtitle(s)).map((t) => ({
      key: String(t.index), label: t.label, exact: t.exact, on: t.index === now.subtitle, pick: () => set({ ...now, subtitle: t.index }),
    })),
  ]
}
