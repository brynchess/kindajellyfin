import { describeAudio, describeSubtitle } from './tracks'
import { toSeconds, type Chapter, type Item, type MediaSource, type MediaStream, type Trickplay } from './types'

/** Położenie miniatury na arkuszu, w pikselach arkusza. */
export type Thumb = { sheet: number; x: number; y: number; width: number; height: number; sheetWidth: number; sheetHeight: number }

export function trickplayThumb(t: Trickplay, seconds: number): Thumb {
  const n = Math.max(0, Math.min(t.ThumbnailCount - 1, Math.floor((seconds * 1000) / t.Interval)))
  const per = t.TileWidth * t.TileHeight
  const cell = n % per
  return {
    sheet: Math.floor(n / per), x: (cell % t.TileWidth) * t.Width, y: Math.floor(cell / t.TileWidth) * t.Height,
    width: t.Width, height: t.Height, sheetWidth: t.Width * t.TileWidth, sheetHeight: t.Height * t.TileHeight,
  }
}
/** Miniatury są liczone osobno dla każdej wersji; bierzemy rozmiar najbliższy 320 px, żeby arkusze były lekkie. */
export function trickplayFor(item: Item, sourceId: string): Trickplay | undefined {
  const sizes = Object.values(item.Trickplay?.[sourceId] ?? {}).filter((t) => t.ThumbnailCount > 0 && t.Interval > 0)
  return sizes.sort((a, b) => Math.abs(a.Width - 320) - Math.abs(b.Width - 320))[0]
}

export function chapterAt(chapters: Chapter[], seconds: number) {
  return chapters.findLastIndex((c) => toSeconds(c.StartPositionTicks) <= seconds)
}

export type Tracks = { audio?: number; subtitle?: number }
const streams = (s: MediaSource, type: MediaStream['Type']) => (s.MediaStreams ?? []).filter((x) => x.Type === type)

/** Przenosi wybór widza na inny plik (następny odcinek, inna wersja): najpierw taki sam opis, potem sam język. Bez odpowiednika zostaje wybór serwera. */
export function carryTracks(from: MediaSource, picked: Tracks, to: MediaSource): Tracks {
  const out: Tracks = { audio: to.DefaultAudioStreamIndex, subtitle: to.DefaultSubtitleStreamIndex }
  const match = (type: 'Audio' | 'Subtitle', index: number) => {
    const describe = type === 'Audio' ? describeAudio : (s: MediaStream) => describeSubtitle(s)
    const old = streams(from, type).find((s) => s.Index === index)
    if (!old) return undefined
    const want = describe(old)
    const all = streams(to, type).filter(playable).map(describe)
    return (all.find((t) => t.label === want.label) ?? all.find((t) => !!want.language && t.language === want.language && t.forced === want.forced))?.index
  }
  if (picked.audio !== undefined) out.audio = match('Audio', picked.audio) ?? out.audio
  if (picked.subtitle !== undefined) out.subtitle = picked.subtitle < 0 ? -1 : match('Subtitle', picked.subtitle) ?? out.subtitle
  return out
}

/** Graficzne napisy z osobnego pliku wymagałyby przetworzenia przez serwer, więc ich nie proponujemy. */
export const playable = (s: MediaStream) => s.Type !== 'Subtitle' || !s.IsExternal || s.IsTextSubtitleStream !== false
export const subtitleFormat = (s: MediaStream) => (/^(ass|ssa)$/i.test(s.Codec ?? '') ? 'ass' : 'srt')
