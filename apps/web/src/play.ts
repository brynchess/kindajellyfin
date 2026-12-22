import { defaults, toSeconds, type BrowserCan, type Item, type Jellyfin, type Picked } from '@kinda/core'

/** `auto` liczy odcinki włączone bez udziału widza. */
export type PlayRequest = { item: Item; picked: Picked; start: number; queue: Item[]; rate?: number; auto?: number }
// Adres zna tylko tytuł. Wybór ścieżek i kolejka idą obok, a po odświeżeniu strony wracają wartości domyślne.
let pending: PlayRequest | undefined
export const prepare = (r: PlayRequest) => { pending = r }
let saving: Promise<unknown> = Promise.resolve()
/** Zapis postępu po wyjściu z odtwarzacza. Kolejny ekran czeka na niego chwilę, żeby pokazać „Wznów” z dobrym czasem. */
export const saved = (p: Promise<unknown>) => { saving = p }
export const settled = () => Promise.race([saving, new Promise((r) => setTimeout(r, 1500))])
export async function requestFor(jf: Jellyfin, id: string): Promise<PlayRequest> {
  if (pending?.item.Id === id) return pending
  const item = await jf.item(id)
  const source = item.MediaSources?.[0]
  if (!source) throw new Error('Ten tytuł nie ma pliku.')
  return { item, picked: defaults(source), start: toSeconds(item.UserData?.PlaybackPositionTicks), queue: [] }
}

/** Pyta przeglądarkę, co umie odtworzyć. */
export function browserCan(): BrowserCan {
  const v = document.createElement('video')
  const plays = (type: string) => v.canPlayType(type) !== ''
  const some = (list: Record<string, string>) => Object.keys(list).filter((k) => plays(list[k]!))
  let channels = 2
  try { const c = new AudioContext(); channels = c.destination.maxChannelCount; void c.close() } catch { /* zostaje stereo */ }
  return {
    video: some({ h264: 'video/mp4; codecs="avc1.640028"', hevc: 'video/mp4; codecs="hvc1.2.4.L153.B0"', av1: 'video/mp4; codecs="av01.0.13M.10"', vp9: 'video/mp4; codecs="vp09.00.50.08"', vp8: 'video/webm; codecs="vp8"' }),
    audio: some({ aac: 'audio/mp4; codecs="mp4a.40.2"', mp3: 'audio/mpeg', ac3: 'audio/mp4; codecs="ac-3"', eac3: 'audio/mp4; codecs="ec-3"', flac: 'audio/mp4; codecs="flac"', opus: 'audio/mp4; codecs="opus"', vorbis: 'audio/webm; codecs="vorbis"' }),
    mkv: plays('video/x-matroska; codecs="avc1.640028"') || plays('video/matroska; codecs="avc1.640028"'),
    webm: plays('video/webm; codecs="vp9, opus"'),
    channels,
  }
}
