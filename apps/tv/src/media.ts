import { toneFromBlurhash, toSeconds, type Item, type Jellyfin } from '@kinda/core'
import type { Art } from './App'

export function artOf(jf: Jellyfin, item: Item): Art {
  const own = item.BackdropImageTags?.[0]
  const id = own ? item.Id : item.ParentBackdropItemId
  const tag = own ?? item.ParentBackdropImageTags?.[0]
  const kind = tag && id ? 'Backdrop' as const : 'Primary' as const
  const t = tag ?? item.ImageTags?.Primary
  return { uri: t ? jf.image(tag && id ? id : item.Id, kind, t, 1920) : undefined, tone: toneFromBlurhash(t && item.ImageBlurHashes?.[kind]?.[t]) }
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
