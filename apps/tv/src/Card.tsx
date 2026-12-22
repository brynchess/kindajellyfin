import type { Item, Jellyfin } from '@kinda/core'
import { Image } from 'expo-image'
import { LinearGradient } from 'expo-linear-gradient'
import { memo } from 'react'
import { Animated, StyleSheet, Text, View } from 'react-native'
import { Check, Play } from './icons'
import { cardImage, episodeLabel, heading, left, minutes, toneOf } from './media'
import { dark, ink, soft, text, u } from './theme'
import { Focusable, type FocusTarget } from './ui'

type Props = {
  jf: Jellyfin; item: Item; index: number; width: number; height: number; wide?: boolean; caption?: boolean; autoFocus?: boolean
  onFocus?: (item: Item, index: number) => void; onOpen: (item: Item) => void; onTarget?: (t: FocusTarget) => void
}

/** Funkcje dostają tytuł w argumencie, żeby były stałe: dzięki temu ruch fokusu nie rysuje od nowa pozostałych kart. */
export const Card = memo(function Card({ jf, item, index, width, height, wide = false, caption, autoFocus, onFocus, onOpen, onTarget }: Props) {
  const uri = cardImage(jf, item, wide)
  const done = item.UserData?.PlayedPercentage
  const { glow } = toneOf(item)
  return (
    <Focusable autoFocus={autoFocus} scale={1.065} label={[heading(item), episodeLabel(item)].filter(Boolean).join(', ')} onPress={() => onOpen(item)} onFocus={() => onFocus?.(item, index)} onTarget={onTarget}>
      {(on, v) => (
        <View style={{ width }}>
          {/* Cień potrzebuje własnego widoku, bo ten z kadrem przycina zawartość. Poświata ma kolor filmu. */}
          <View style={[s.glow, { height }, on && { shadowColor: glow, shadowOpacity: 0.6, shadowRadius: u(34), shadowOffset: { width: 0, height: u(16) } }]}>
            <View style={s.pic}>
              {uri
                ? <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, 1.06] }) }] }]}>
                    <Image source={{ uri }} recyclingKey={item.Id} cachePolicy="memory-disk" contentFit="cover" transition={150} style={StyleSheet.absoluteFill} />
                  </Animated.View>
                : <Text style={[text.name, { padding: u(20) }]}>{heading(item)}</Text>}
              {wide && !!item.SeriesName && !!uri && (
                <>
                  <LinearGradient colors={['transparent', 'rgba(0,0,0,0.7)']} style={s.shade} />
                  <Text numberOfLines={2} style={[text.name, s.name]}>{item.SeriesName}</Text>
                </>
              )}
              {wide && (
                <Animated.View style={[s.play, { opacity: v, transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] }) }] }]}><Play size={u(24)} color={dark} fill={dark} /></Animated.View>
              )}
              {!!done && <View style={s.track}><View style={{ height: '100%', width: `${done}%`, backgroundColor: glow }} /></View>}
              {!wide && item.UserData?.Played && <View style={s.seen}><Check size={u(22)} color={ink} strokeWidth={3} /></View>}
            </View>
            {on && <View style={s.ring} />}
          </View>
          {wide && (
            <Animated.View style={[s.under, { transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, u(6)] }) }] }]}>
              <Text numberOfLines={1} style={[text.small, { flex: 1 }, on && { color: ink }]}>{episodeLabel(item) ?? item.Name}</Text>
              {!!item.RunTimeTicks && <Text style={[text.small, on && { color: ink }]}>{done ? `zostało ${left(item)} min` : `${minutes(item)} min`}</Text>}
            </Animated.View>
          )}
          {caption && <Text numberOfLines={1} style={[text.small, { marginTop: u(14), color: on ? ink : soft }]}>{item.Name}</Text>}
        </View>
      )}
    </Focusable>
  )
})
const R = u(15)
const s = StyleSheet.create({
  glow: { borderRadius: R, backgroundColor: '#2a2426' },
  pic: { flex: 1, borderRadius: R, overflow: 'hidden' },
  ring: { position: 'absolute', top: -u(4), left: -u(4), right: -u(4), bottom: -u(4), borderRadius: R + u(4), borderWidth: u(4), borderColor: ink },
  shade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '60%' },
  name: { position: 'absolute', left: u(19), right: u(80), bottom: u(19) },
  play: { position: 'absolute', right: u(19), bottom: u(20), width: u(52), height: u(52), borderRadius: u(26), alignItems: 'center', justifyContent: 'center', backgroundColor: ink },
  track: { position: 'absolute', left: 0, right: 0, bottom: 0, height: u(6), backgroundColor: 'rgba(255,255,255,0.27)' },
  under: { flexDirection: 'row', gap: u(20), paddingHorizontal: u(4), paddingTop: u(16) },
  seen: { position: 'absolute', top: u(10), right: u(10), width: u(38), height: u(38), borderRadius: u(19), alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.6)' },
})
