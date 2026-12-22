import { detectAll } from 'tinyld'

export type SubtitleTrack = {
  index: number
  /** Język z metadanych pliku (ISO 639-1), czasem błędny. */
  declared?: string
  /** Nazwa ścieżki dokładnie taka, jaką podaje Jellyfin (DisplayTitle). */
  exact: string
  forced?: boolean
  sdh?: boolean
  /** Próbka treści; brak dla napisów graficznych (PGS, VobSub). */
  sample?: string
}
export type SmartSubtitle = SubtitleTrack & {
  label: string
  language?: string
  status: 'zgodny' | 'poprawiony' | 'uzupełniony' | 'niesprawdzony'
}

const NAMES: Record<string, string> = {
  pl: 'Polskie', en: 'Angielskie', tr: 'Tureckie', de: 'Niemieckie', fr: 'Francuskie', es: 'Hiszpańskie',
  it: 'Włoskie', cs: 'Czeskie', sk: 'Słowackie', uk: 'Ukraińskie', ru: 'Rosyjskie', pt: 'Portugalskie',
  nl: 'Niderlandzkie', sv: 'Szwedzkie', no: 'Norweskie', da: 'Duńskie', fi: 'Fińskie', hu: 'Węgierskie',
  ja: 'Japońskie', ko: 'Koreańskie', zh: 'Chińskie', ar: 'Arabskie',
}

/** Usuwa znaczniki, czasy i opisy dźwięków, które zaburzają wykrywanie. */
export const cleanCues = (raw: string) =>
  raw
    .replace(/\{[^}]*\}|<[^>]*>|\[[^\]]*\]|\([^)]*\)|♪/g, ' ')
    .replace(/^\d+$|^.*-->.*$/gm, ' ')
    .replace(/\s+/g, ' ')
    .trim()

export function detectLanguage(raw: string): string | undefined {
  const text = cleanCues(raw)
  if (text.length < 40) return undefined // za mało treści, lepiej nie zgadywać
  const [best, second] = detectAll(text)
  if (!best || (second && best.accuracy - second.accuracy < 0.1)) return undefined
  return best.lang
}

export function describeSubtitle(track: SubtitleTrack): SmartSubtitle {
  const found = track.sample ? detectLanguage(track.sample) : undefined
  const language = found ?? track.declared
  const status = !found ? 'niesprawdzony' : !track.declared ? 'uzupełniony' : found === track.declared ? 'zgodny' : 'poprawiony'
  const base = language ? (NAMES[language] ?? language.toUpperCase()) : 'Nieznany język'
  const suffix = track.forced ? ', tylko obce dialogi' : track.sdh ? ', dla niesłyszących' : ''
  return { ...track, language, status, label: base + suffix }
}
