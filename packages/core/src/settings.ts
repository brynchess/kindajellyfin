import { defaultSegmentPrefs, type SegmentPrefs } from './segments'
import type { ShelfLook } from './shelf'

export type SubtitleStyle = { size: 'small' | 'normal' | 'large' | 'huge'; color: 'white' | 'yellow' | 'gray'; background: 'shadow' | 'box'; position: 'low' | 'normal' | 'high' }
/** Ustawienia tego telewizora. Języki i automatyczny następny odcinek trzyma serwer, wspólnie dla wszystkich klientów. */
export type Settings = { segments: SegmentPrefs; subtitles: SubtitleStyle; stillWatching: 0 | 2 | 3 | 5; lossless: boolean; step: 10 | 15 | 30; shelf: ShelfLook }

export const defaultSettings: Settings = {
  segments: defaultSegmentPrefs, subtitles: { size: 'normal', color: 'white', background: 'shadow', position: 'normal' }, stillWatching: 3, lossless: false, step: 10, shelf: 'carousel',
}
/** Zapis ze starszej wersji aplikacji może nie mieć nowych pól. */
export function readSettings(raw?: string | null): Settings {
  let s: Partial<Settings> = {}
  try { s = (JSON.parse(raw || '{}') as Partial<Settings> | null) ?? {} } catch { /* uszkodzony zapis: wracamy do domyślnych */ }
  return { ...defaultSettings, ...s, segments: { ...defaultSettings.segments, ...s.segments }, subtitles: { ...defaultSettings.subtitles, ...s.subtitles } }
}
export const subtitleScale: Record<SubtitleStyle['size'], number> = { small: 0.8, normal: 1, large: 1.25, huge: 1.55 }
export const subtitleColor: Record<SubtitleStyle['color'], string> = { white: '#ffffff', yellow: '#ffe45c', gray: '#c9c9c9' }
/** Dolny margines jako część wysokości ekranu. */
export const subtitleMargin: Record<SubtitleStyle['position'], number> = { low: 0.03, normal: 0.08, high: 0.15 }
