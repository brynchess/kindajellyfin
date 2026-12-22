import type { Jellyfin } from './client'
import { toneFromBlurhash, type Tone } from './tone'
import { toSeconds, type Item } from './types'

/** Tło ekranu: zdjęcie i pasująca do niego barwa. */
export type Art = { uri?: string; tone: Tone }

type Picture = { id: string; kind: 'Backdrop' | 'Primary'; tag: string }
function picture(item: Item): Picture | undefined {
  const own = item.BackdropImageTags?.[0]
  const id = own ? item.Id : item.ParentBackdropItemId
  const tag = own ?? item.ParentBackdropImageTags?.[0]
  if (tag && id) return { id, kind: 'Backdrop', tag }
  const primary = item.ImageTags?.Primary
  return primary ? { id: item.Id, kind: 'Primary', tag: primary } : undefined
}
// Karty pytają o barwę przy każdym rysowaniu, a rozwinięcie blurhasha to sporo liczenia.
const tones = new WeakMap<Item, Tone>()
export function toneOf(item: Item): Tone {
  let tone = tones.get(item)
  if (!tone) {
    const p = picture(item)
    tone = toneFromBlurhash(p && item.ImageBlurHashes?.[p.kind]?.[p.tag])
    tones.set(item, tone)
  }
  return tone
}
export function artOf(jf: Jellyfin, item: Item): Art {
  const p = picture(item)
  return { uri: p && jf.image(p.id, p.kind, p.tag, 1920), tone: toneOf(item) }
}
export function cardImage(jf: Jellyfin, item: Item, wide: boolean) {
  const primary = item.ImageTags?.Primary
  if (wide) {
    if (item.Type === 'Episode' && primary) return jf.image(item.Id, 'Primary', primary, 900)
    if (item.BackdropImageTags?.[0]) return jf.image(item.Id, 'Backdrop', item.BackdropImageTags[0], 900)
  }
  if (!wide && item.SeriesId && item.SeriesPrimaryImageTag) return jf.image(item.SeriesId, 'Primary', item.SeriesPrimaryImageTag, 540)
  return primary ? jf.image(item.Id, 'Primary', primary, wide ? 900 : 540) : undefined
}
export const heading = (i: Item) => i.SeriesName ?? i.Name
export const episodeLabel = (i: Item) => (i.Type === 'Episode' ? `S${i.ParentIndexNumber ?? '?'} O${i.IndexNumber ?? '?'} ${i.Name}` : undefined)
export const minutes = (i: Item) => Math.max(1, Math.round(toSeconds(i.RunTimeTicks) / 60))
export const left = (i: Item) => Math.max(1, Math.round(toSeconds((i.RunTimeTicks ?? 0) - (i.UserData?.PlaybackPositionTicks ?? 0)) / 60))
export const facts = (i: Item) => [episodeLabel(i), i.ProductionYear, i.RunTimeTicks ? `${minutes(i)} min` : undefined, i.Genres?.slice(0, 3).join(', ')].filter(Boolean).map(String)
