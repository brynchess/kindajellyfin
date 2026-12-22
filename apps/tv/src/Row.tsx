import type { Item, Jellyfin } from '@kinda/core'
import { memo, useCallback, useRef } from 'react'
import { FlatList, StyleSheet, Text, TVFocusGuideView } from 'react-native'
import { Card } from './Card'
import { edge, text, u } from './theme'
import type { FocusTarget } from './ui'

const GAP = u(28)
export type RowData = { key: string; name: string; wide: boolean; caption?: boolean; items: Item[] }

/** Rząd pamięta ostatnią kartę (autoFocus przewodnika), więc góra i dół wracają tam, gdzie byliśmy. */
export const Row = memo(function Row({ jf, row, first, onFocus, onOpen, onTarget }: { jf: Jellyfin; row: RowData; first?: boolean; onFocus?: (i: Item, rowKey: string) => void; onOpen: (i: Item) => void; onTarget?: (t: FocusTarget) => void }) {
  const list = useRef<FlatList<Item>>(null)
  const { key, wide } = row
  const width = wide ? u(452) : u(244)
  const height = wide ? u(254) : u(366)
  const focus = useCallback((item: Item, index: number) => {
    onFocus?.(item, key)
    list.current?.scrollToOffset({ offset: Math.max(0, (width + GAP) * (index - (wide ? 0 : 1))), animated: true })
  }, [key, onFocus, wide, width])
  return (
    <TVFocusGuideView autoFocus>
      <Text style={[text.row, { paddingHorizontal: edge }]}>{row.name}</Text>
      <FlatList ref={list} horizontal data={row.items} keyExtractor={(i) => i.Id} showsHorizontalScrollIndicator={false} contentContainerStyle={s.list} style={{ overflow: 'visible' }}
        getItemLayout={(_, index) => ({ length: width + GAP, offset: edge + (width + GAP) * index, index })} initialNumToRender={7} windowSize={5}
        renderItem={({ item, index }) => <Card jf={jf} item={item} index={index} width={width} height={height} wide={wide} caption={row.caption} autoFocus={first && index === 0} onFocus={focus} onOpen={onOpen} onTarget={onTarget} />} />
    </TVFocusGuideView>
  )
})
const s = StyleSheet.create({ list: { paddingHorizontal: edge, paddingTop: u(25), paddingBottom: u(38), gap: GAP } })
