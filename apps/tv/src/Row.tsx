import type { Item, Jellyfin } from '@kinda/core'
import { useRef } from 'react'
import { FlatList, Image, StyleSheet, Text, TVFocusGuideView, View } from 'react-native'
import { cardImage, episodeLabel, heading, left } from './media'
import { edge, glass, ink, text, u } from './theme'
import { Focusable } from './ui'

const GAP = u(28)
export type RowData = { key: string; name: string; wide: boolean; items: Item[] }

/** Rząd pamięta ostatnią kartę (autoFocus przewodnika), więc góra i dół wracają tam, gdzie byliśmy. */
export function Row({ jf, row, first, onFocus, onOpen }: { jf: Jellyfin; row: RowData; first?: boolean; onFocus: (i: Item) => void; onOpen: (i: Item) => void }) {
  const list = useRef<FlatList<Item>>(null)
  const width = row.wide ? u(450) : u(244)
  const height = row.wide ? u(253) : u(366)
  return (
    <TVFocusGuideView autoFocus>
      <Text style={[text.row, { paddingHorizontal: edge }]}>{row.name}</Text>
      <FlatList ref={list} horizontal data={row.items} keyExtractor={(i) => i.Id} showsHorizontalScrollIndicator={false} contentContainerStyle={s.list} style={{ overflow: 'visible' }}
        getItemLayout={(_, index) => ({ length: width + GAP, offset: edge + (width + GAP) * index, index })} initialNumToRender={7} windowSize={5}
        renderItem={({ item, index }) => {
          const uri = cardImage(jf, item, row.wide)
          const done = item.UserData?.PlayedPercentage
          return (
            <Focusable autoFocus={first && index === 0} label={[heading(item), episodeLabel(item)].filter(Boolean).join(', ')} onPress={() => onOpen(item)}
              onFocus={() => { onFocus(item); list.current?.scrollToOffset({ offset: Math.max(0, (width + GAP) * (index - (row.wide ? 0 : 1))), animated: true }) }}>
              {(on) => (
                <View style={{ width, gap: u(14) }}>
                  <View style={[s.pic, { height }, on && s.on]}>
                    {uri ? <Image source={{ uri }} style={s.image} /> : <Text style={[text.strong, { padding: u(20) }]}>{heading(item)}</Text>}
                    {!!done && <View style={s.track}><View style={[s.fill, { width: `${done}%` }]} /></View>}
                  </View>
                  {row.wide && (
                    <View style={s.under}>
                      <Text numberOfLines={1} style={[text.small, { flex: 1 }, on && { color: ink }]}>{episodeLabel(item) ?? item.Name}</Text>
                      {!!done && <Text style={text.small}>zostało {left(item)} min</Text>}
                    </View>
                  )}
                </View>
              )}
            </Focusable>
          )
        }} />
    </TVFocusGuideView>
  )
}
const s = StyleSheet.create({
  list: { paddingHorizontal: edge, paddingVertical: u(26), gap: GAP },
  pic: { borderRadius: u(16), overflow: 'hidden', backgroundColor: glass, borderWidth: u(4), borderColor: 'transparent' },
  on: { borderColor: ink },
  image: { width: '100%', height: '100%', borderRadius: u(12) },
  track: { position: 'absolute', left: 0, right: 0, bottom: 0, height: u(7), backgroundColor: 'rgba(255,255,255,0.3)' },
  fill: { height: '100%', backgroundColor: ink },
  under: { flexDirection: 'row', gap: u(16), paddingHorizontal: u(4) },
})
