import type { SegmentAction } from './segments'
import type { Settings, SubtitleStyle } from './settings'
import type { ShelfLook } from './shelf'
import type { SubtitleMode } from './types'

/** Wartości list wyboru, wspólne dla ustawień i odtwarzacza. */
export const RATES = [[0.75, '0,75×'], [1, 'Normalne'], [1.1, '1,1×'], [1.25, '1,25×'], [1.5, '1,5×'], [2, '2×']] as const
const seconds = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n).toLocaleString('pl')} s`
export const SUBTITLE_DELAYS = [-5, -3, -2, -1.5, -1, -0.5, -0.25, 0, 0.25, 0.5, 1, 1.5, 2, 3, 5].map((n) => [n, n ? seconds(n) : 'Bez zmian'] as const)
export const AUDIO_DELAYS = [-0.5, -0.3, -0.2, -0.1, -0.05, 0, 0.05, 0.1, 0.2, 0.3, 0.5].map((n) => [n, n ? seconds(n) : 'Bez zmian'] as const)
export const SIZES: readonly (readonly [SubtitleStyle['size'], string])[] = [['small', 'Małe'], ['normal', 'Normalne'], ['large', 'Duże'], ['huge', 'Bardzo duże']]
export const COLORS: readonly (readonly [SubtitleStyle['color'], string])[] = [['white', 'Białe'], ['yellow', 'Żółte'], ['gray', 'Szare']]
export const BACKGROUNDS: readonly (readonly [SubtitleStyle['background'], string])[] = [['shadow', 'Cień'], ['box', 'Ciemne tło']]
export const POSITIONS: readonly (readonly [SubtitleStyle['position'], string])[] = [['low', 'Nisko'], ['normal', 'Normalnie'], ['high', 'Wysoko']]
export const ACTIONS: readonly (readonly [SegmentAction, string])[] = [['ask', 'Pokaż przycisk'], ['skip', 'Pomijaj od razu'], ['ignore', 'Nic nie rób']]
export const SEGMENTS: readonly (readonly [keyof Settings['segments'], string])[] = [['Intro', 'Czołówka'], ['Recap', 'Streszczenie'], ['Outro', 'Napisy końcowe'], ['Preview', 'Zapowiedź'], ['Commercial', 'Reklamy']]
export const STILL: readonly (readonly [Settings['stillWatching'], string])[] = [[0, 'Nigdy'], [2, 'Po 2 odcinkach'], [3, 'Po 3 odcinkach'], [5, 'Po 5 odcinkach']]
export const STEPS: readonly (readonly [Settings['step'], string])[] = [[10, '10 s'], [15, '15 s'], [30, '30 s']]
export const MODES: readonly (readonly [SubtitleMode, string])[] = [['Default', 'Według pliku'], ['Smart', 'Gdy dźwięk jest w innym języku'], ['Always', 'Zawsze'], ['OnlyForced', 'Tylko obce dialogi'], ['None', 'Nigdy']]
/** Kody ISO 639-2/B, takie jak w plikach MKV. */
export const LANGUAGES: readonly (readonly [string, string])[] = [
  ['', 'Bez preferencji'], ['pol', 'Polski'], ['eng', 'Angielski'], ['ger', 'Niemiecki'], ['fre', 'Francuski'], ['spa', 'Hiszpański'], ['ita', 'Włoski'], ['cze', 'Czeski'], ['ukr', 'Ukraiński'], ['rus', 'Rosyjski'], ['jpn', 'Japoński'], ['kor', 'Koreański'],
]
export const SHELF: readonly (readonly [ShelfLook, string])[] = [['carousel', 'Duże kadry'], ['rows', 'Rzędy kart'], ['off', 'Tylko logo']]
export const YES_NO = [[true, 'Tak'], [false, 'Nie']] as const
