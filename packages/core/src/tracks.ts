import { parseRelease, type Release } from './release'
import type { MediaSource, MediaStream } from './types'

const LANG: Record<string, [code: string, plural: string, singular: string]> = Object.fromEntries(([
  ['pl', ['pol'], 'Polskie', 'Polski'], ['en', ['eng'], 'Angielskie', 'Angielski'], ['tr', ['tur'], 'Tureckie', 'Turecki'],
  ['de', ['deu', 'ger'], 'Niemieckie', 'Niemiecki'], ['fr', ['fra', 'fre'], 'Francuskie', 'Francuski'], ['es', ['spa'], 'Hiszpańskie', 'Hiszpański'],
  ['it', ['ita'], 'Włoskie', 'Włoski'], ['cs', ['ces', 'cze'], 'Czeskie', 'Czeski'], ['sk', ['slk', 'slo'], 'Słowackie', 'Słowacki'],
  ['uk', ['ukr'], 'Ukraińskie', 'Ukraiński'], ['ru', ['rus'], 'Rosyjskie', 'Rosyjski'], ['pt', ['por'], 'Portugalskie', 'Portugalski'],
  ['nl', ['nld', 'dut'], 'Niderlandzkie', 'Niderlandzki'], ['sv', ['swe'], 'Szwedzkie', 'Szwedzki'], ['no', ['nor', 'nob'], 'Norweskie', 'Norweski'],
  ['da', ['dan'], 'Duńskie', 'Duński'], ['fi', ['fin'], 'Fińskie', 'Fiński'], ['hu', ['hun'], 'Węgierskie', 'Węgierski'],
  ['ro', ['ron', 'rum'], 'Rumuńskie', 'Rumuński'], ['hr', ['hrv'], 'Chorwackie', 'Chorwacki'], ['el', ['ell', 'gre'], 'Greckie', 'Grecki'],
  ['ja', ['jpn'], 'Japońskie', 'Japoński'], ['ko', ['kor'], 'Koreańskie', 'Koreański'], ['zh', ['zho', 'chi'], 'Chińskie', 'Chiński'],
  ['ar', ['ara'], 'Arabskie', 'Arabski'], ['he', ['heb'], 'Hebrajskie', 'Hebrajski'],
] as [string, string[], string, string][]).flatMap(([code, alt, pl, sg]) => [code, ...alt].map((k) => [k, [code, pl, sg]])))

const lookup = (raw?: string) => (raw ? LANG[raw.toLowerCase().split('-')[0]!] : undefined)
export const languageCode = (raw?: string) => lookup(raw)?.[0]
const known = (raw?: string) => !!raw && !['und', 'zxx', 'mul', 'mis'].includes(raw.toLowerCase())

export type TrackLabel = { index: number; label: string; exact: string; language?: string; corrected: boolean; graphic: boolean; forced: boolean }

/** `detected` to język rozpoznany po treści przez wtyczkę serwera; ma pierwszeństwo przed opisem w pliku. */
export function describeSubtitle(s: MediaStream, detected?: string): TrackLabel {
  const raw = detected ?? s.Language
  const base = lookup(raw)?.[1] ?? (known(raw) ? raw!.toUpperCase() : 'Nieznany język')
  const title = s.Title ?? ''
  const forced = !!s.IsForced || /\bforced\b|wymuszon/i.test(title)
  const sdh = !!s.IsHearingImpaired || /\b(sdh|cc)\b/i.test(title)
  return {
    index: s.Index, label: base + (forced ? ', tylko obce dialogi' : sdh ? ', dla niesłyszących' : ''), exact: s.DisplayTitle ?? title,
    language: languageCode(raw), graphic: s.IsTextSubtitleStream === false, forced,
    corrected: !!detected && known(s.Language) && languageCode(detected) !== languageCode(s.Language),
  }
}

export function describeAudio(s: MediaStream): TrackLabel {
  const title = s.Title ?? ''
  const base = lookup(s.Language)?.[2] ?? (known(s.Language) ? s.Language!.toUpperCase() : 'Nieznany język')
  const kind = /lektor|voice.?over/i.test(title) ? ', lektor' : /dubb?ing|\bdub\b/i.test(title) ? ', dubbing' : /comment|komentarz/i.test(title) ? ', komentarz twórców' : ''
  return { index: s.Index, label: base + kind, exact: s.DisplayTitle ?? title, language: languageCode(s.Language), corrected: false, graphic: false, forced: false }
}

export function describeVersion(s: MediaSource): Release {
  const v = s.MediaStreams?.find((x) => x.Type === 'Video')
  const file = s.Path?.split(/[\\/]/).pop()
  const r = parseRelease({ name: file ?? s.Name ?? '', width: v?.Width, height: v?.Height, bitrateMbps: s.Bitrate ? s.Bitrate / 1e6 : undefined, hdr: v?.VideoRangeType })
  const atmos = s.MediaStreams?.some((x) => x.Type === 'Audio' && /atmos/i.test(`${x.Profile} ${x.DisplayTitle}`))
  return atmos && !r.tags.includes('Atmos') ? { ...r, tags: [...r.tags.filter((t) => t !== 'Dźwięk bezstratny'), 'Atmos'] } : r
}

/**
 * Numery ścieżek Jellyfina i odtwarzacza różnią się, bo serwer numeruje od nowa i dolicza pliki zewnętrzne.
 * Wspólna jest kolejność w obrębie typu wśród ścieżek zapisanych w filmie.
 */
export function embeddedPosition(streams: MediaStream[], index: number): number | undefined {
  const wanted = streams.find((s) => s.Index === index)
  if (!wanted || wanted.IsExternal) return undefined
  return streams.filter((s) => s.Type === wanted.Type && !s.IsExternal).sort((a, b) => a.Index - b.Index).indexOf(wanted)
}
