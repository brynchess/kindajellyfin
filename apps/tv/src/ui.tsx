import type { Tone } from '@kinda/core'
import { LinearGradient } from 'expo-linear-gradient'
import { useEffect, useRef, useState, type ReactNode, type Ref } from 'react'
import { Animated, Easing, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native'
import { dark, edge, glass, ink, text, u } from './theme'

type FocusProps = {
  onPress?: () => void; onFocus?: () => void; onLongPress?: () => void; autoFocus?: boolean; scale?: number; ref?: Ref<View>
  style?: StyleProp<ViewStyle>; label?: string; children: (focused: boolean) => ReactNode
}

/** Każdy element wybierany pilotem. Ruch liczy wątek natywny, więc nie szarpie przy ładowaniu danych. */
export function Focusable({ onPress, onFocus, onLongPress, autoFocus, scale = 1.06, style, label, children, ref }: FocusProps) {
  const [focused, setFocused] = useState(false)
  const v = useRef(new Animated.Value(0)).current
  useEffect(() => { Animated.spring(v, { toValue: focused ? 1 : 0, stiffness: 260, damping: 24, mass: 1, useNativeDriver: true }).start() }, [focused, v])
  return (
    <Pressable ref={ref} hasTVPreferredFocus={autoFocus} accessibilityLabel={label} accessibilityRole="button" onPress={onPress} onLongPress={onLongPress}
      onFocus={() => { setFocused(true); onFocus?.() }} onBlur={() => setFocused(false)}>
      <Animated.View style={[style, { transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, scale] }) }] }]}>{children(focused)}</Animated.View>
    </Pressable>
  )
}

export function Button({ title, detail, ...rest }: Omit<FocusProps, 'children' | 'style' | 'label'> & { title: string; detail?: string }) {
  return (
    <Focusable {...rest} label={detail ? `${detail}: ${title}` : title} scale={1.05}>
      {(on) => (
        <View style={[s.button, on && s.on]}>
          {detail && <Text style={[text.small, { opacity: 0.8 }, on && s.onText]}>{detail}</Text>}
          <Text style={[text.strong, on && s.onText]}>{title}</Text>
        </View>
      )}
    </Focusable>
  )
}

/** Tło z bieżącego tytułu. Stary kadr zostaje pod spodem, aż nowy się wczyta i rozjaśni. */
export function Backdrop({ uri, tone, dim = 0 }: { uri?: string; tone: Tone; dim?: number }) {
  const [layers, setLayers] = useState<{ uri: string; key: number }[]>([])
  const n = useRef(0)
  useEffect(() => { if (uri) setLayers((l) => (l.at(-1)?.uri === uri ? l : [...l.slice(-1), { uri, key: ++n.current }])) }, [uri])
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: tone.base }]} pointerEvents="none">
      {layers.map((l) => <FadeImage key={l.key} uri={l.uri} />)}
      <LinearGradient colors={[tone.base, tone.base + 'b0', tone.base + '00']} locations={[0.04, 0.34, 0.68]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
      <LinearGradient colors={[tone.base + '00', tone.base + 'c8', tone.base]} locations={[0.28, 0.62, 0.9]} style={StyleSheet.absoluteFill} />
      {dim > 0 && <View style={[StyleSheet.absoluteFill, { backgroundColor: tone.base, opacity: dim }]} />}
    </View>
  )
}
function FadeImage({ uri }: { uri: string }) {
  const v = useRef(new Animated.Value(0)).current
  const show = () => Animated.timing(v, { toValue: 1, duration: 800, easing: Easing.bezier(0.2, 0.7, 0.2, 1), useNativeDriver: true }).start()
  return <Animated.Image source={{ uri }} onLoad={show} style={[StyleSheet.absoluteFill, { opacity: v, transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [1.06, 1] }) }] }]} />
}

/** Wejście ekranu lub panelu. */
export function Rise({ children, from = u(36), axis = 'y', delay = 0, style }: { children: ReactNode; from?: number; axis?: 'x' | 'y'; delay?: number; style?: StyleProp<ViewStyle> }) {
  const v = useRef(new Animated.Value(0)).current
  useEffect(() => { Animated.spring(v, { toValue: 1, stiffness: 220, damping: 28, mass: 1, delay, useNativeDriver: true }).start() }, [delay, v])
  const shift = v.interpolate({ inputRange: [0, 1], outputRange: [from, 0] })
  return <Animated.View style={[style, { opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0, 1], extrapolate: 'clamp' }), transform: [axis === 'x' ? { translateX: shift } : { translateY: shift }] }]}>{children}</Animated.View>
}

export function Message({ title, detail, action, onPress }: { title: string; detail?: string; action?: string; onPress?: () => void }) {
  return (
    <View style={s.message}>
      <Text style={text.title}>{title}</Text>
      {detail && <Text style={[text.body, { maxWidth: u(1100) }]}>{detail}</Text>}
      {action && <View style={{ flexDirection: 'row' }}><Button title={action} onPress={onPress} autoFocus /></View>}
    </View>
  )
}

const s = StyleSheet.create({
  button: { paddingVertical: u(17), paddingHorizontal: u(34), borderRadius: u(24), backgroundColor: glass },
  on: { backgroundColor: ink },
  onText: { color: dark },
  message: { flex: 1, justifyContent: 'center', gap: u(24), padding: edge },
})
