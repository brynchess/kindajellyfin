import type { Item, Jellyfin } from '@kinda/core'
import { Image } from 'expo-image'
import { memo } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { cardImage, episodeLabel, heading, left } from './media'
import { glass, ink, text, u } from './theme'
import { Focusable, type FocusTarget } from './ui'

type Props = {
  jf: Jellyfin; item: Item; index: number; width: number; height: number; wide?: boolean; caption?: boolean; autoFocus?: boolean
  onFocus?: (item: Item, index: number) => void; onOpen: (item: Item) => void; onTarget?: (t: FocusTarget) => void
}

/** Funkcje dostają tytuł w argumencie, żeby były stałe: dzięki temu ruch fokusu nie rysuje od nowa pozostałych kart. */
export const Card = memo(function Card({ jf, item, index, width, height, wide = false, caption, autoFocus, onFocus, onOpen, onTarget }: Props) {
  const uri = cardImage(jf, item, wide)
  const done = item.UserData?.PlayedPercentage
  return (
    <Focusable autoFocus={autoFocus} label={[heading(item), episodeLabel(item)].filter(Boolean).join(', ')} onPress={() => onOpen(item)} onFocus={() => onFocus?.(item, index)} onTarget={onTarget}>
      {(on) => (
        <View style={{ width, gap: u(14) }}>
          <View style={[s.pic, { height }, on && s.on]}>
            {uri
              ? <Image source={{ uri }} recyclingKey={item.Id} cachePolicy="memory-disk" contentFit="cover" transition={150} style={s.image} />
              : <Text style={[text.strong, { padding: u(20) }]}>{heading(item)}</Text>}
            {!!done && <View style={s.track}><View style={[s.fill, { width: `${done}%` }]} /></View>}
            {!wide && item.UserData?.Played && <Text style={s.seen}>✓</Text>}
          </View>
          {wide && (
            <View style={s.under}>
              <Text numberOfLines={1} style={[text.small, { flex: 1 }, on && { color: ink }]}>{episodeLabel(item) ?? item.Name}</Text>
              {!!done && <Text style={text.small}>zostało {left(item)} min</Text>}
            </View>
          )}
          {caption && <Text numberOfLines={1} style={[text.small, on && { color: ink }]}>{item.Name}</Text>}
        </View>
      )}
    </Focusable>
  )
})
const s = StyleSheet.create({
  pic: { borderRadius: u(16), overflow: 'hidden', backgroundColor: glass, borderWidth: u(4), borderColor: 'transparent' },
  on: { borderColor: ink },
  image: { width: '100%', height: '100%', borderRadius: u(12) },
  track: { position: 'absolute', left: 0, right: 0, bottom: 0, height: u(7), backgroundColor: 'rgba(255,255,255,0.3)' },
  fill: { height: '100%', backgroundColor: ink },
  under: { flexDirection: 'row', gap: u(16), paddingHorizontal: u(4) },
  seen: { ...text.small, color: ink, position: 'absolute', top: u(10), right: u(10), paddingHorizontal: u(12), borderRadius: u(16), overflow: 'hidden', backgroundColor: 'rgba(0,0,0,0.6)' },
})
