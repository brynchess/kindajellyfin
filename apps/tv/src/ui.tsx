import { defaultTone, type Tone } from '@kinda/core'
import { Image } from 'expo-image'
import { LinearGradient } from 'expo-linear-gradient'
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { Animated, Easing, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native'
import type { Icon } from './icons'
import { dark, edge, glass, ink, mix, text, u } from './theme'

/** Barwa bieżącego tytułu: tło, akcent i poświata całego ekranu. */
export const ToneContext = createContext<Tone>(defaultTone)
export const useTone = () => useContext(ToneContext)
export const panelColor = (t: Tone) => mix(t.base, '#ffffff', 0.08)

/** Element, na który można później oddać fokus. */
export type FocusTarget = View | null
type FocusProps = {
  onPress?: () => void; onFocus?: () => void; onBlur?: () => void; onLongPress?: () => void; autoFocus?: boolean; scale?: number; onTarget?: (t: FocusTarget) => void
  style?: StyleProp<ViewStyle>; label?: string; children: (focused: boolean, progress: Animated.Value) => ReactNode
}

/** Każdy element wybierany pilotem. Ruch liczy wątek natywny, więc nie szarpie przy ładowaniu danych. */
export function Focusable({ onPress, onFocus, onBlur, onLongPress, autoFocus, scale = 1.06, style, label, children, onTarget }: FocusProps) {
  const [focused, setFocused] = useState(false)
  const ref = useRef<View>(null)
  const v = useRef(new Animated.Value(0)).current
  useEffect(() => { Animated.spring(v, { toValue: focused ? 1 : 0, stiffness: 260, damping: 24, mass: 1, useNativeDriver: true }).start() }, [focused, v])
  return (
    <Pressable ref={ref} hasTVPreferredFocus={autoFocus} accessibilityLabel={label} accessibilityRole="button" onPress={onPress} onLongPress={onLongPress}
      onFocus={() => { setFocused(true); onTarget?.(ref.current); onFocus?.() }} onBlur={() => { setFocused(false); onBlur?.() }}>
      <Animated.View style={[style, { transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, scale] }) }] }]}>{children(focused, v)}</Animated.View>
    </Pressable>
  )
}

type ButtonProps = Omit<FocusProps, 'children' | 'style' | 'label'> & {
  title: string; icon?: Icon; filled?: boolean; selected?: boolean
  /** `quiet` nie ma tła, dopóki nie dostanie fokusu; `chip` jest niższy, do filtrów. */
  kind?: 'normal' | 'quiet' | 'chip'
  /** Mała etykieta nad tytułem; przycisk ma wtedy kształt kafelka. */
  detail?: string
  /** Opis dla VoiceOver, gdy sam tytuł nie wystarcza. */
  about?: string
  /** Postęp oglądania od 0 do 1, pokazany w przycisku. */
  progress?: number
}
export function Button({ title, icon: Glyph, filled, selected, kind = 'normal', detail, about, progress, ...rest }: ButtonProps) {
  const tone = useTone()
  const back = selected ? mix(tone.base, tone.glow, 0.4) : kind === 'quiet' ? 'transparent' : detail ? `${tone.base}9e` : glass
  const prefix = about ?? detail
  return (
    <Focusable {...rest} label={(prefix ? `${prefix}: ${title}` : title) + (selected ? ', wybrane' : '')} scale={1.05}>
      {(on) => {
        const color = on ? dark : ink
        return (
          <View style={[s.button, kind === 'chip' && s.chip, !!detail && s.tile, { backgroundColor: on ? ink : back }]}>
            {Glyph && <Glyph size={u(28)} color={color} fill={filled ? color : 'none'} />}
            <View>
              {detail && <Text style={[text.small, s.detail, { color, opacity: 0.75 }]}>{detail}</Text>}
              <Text numberOfLines={1} style={[text.strong, { color }]}>{title}</Text>
            </View>
            {!!progress && <View style={[s.mini, { backgroundColor: on ? 'rgba(21,17,15,0.25)' : 'rgba(251,246,239,0.28)' }]}><View style={{ height: '100%', width: `${progress * 100}%`, backgroundColor: color }} /></View>}
          </View>
        )
      }}
    </Focusable>
  )
}

export function Round({ icon: Glyph, label, active, filled, size = 70, ...rest }: Omit<FocusProps, 'children' | 'style' | 'label'> & { icon: Icon; label: string; active?: boolean; filled?: boolean; size?: number }) {
  const { glow } = useTone()
  return (
    <Focusable {...rest} label={label + (active ? ', włączone' : '')} scale={1.1}>
      {(on) => {
        const color = on ? dark : active ? glow : ink
        return (
          <View style={{ width: u(size), height: u(size), borderRadius: u(size / 2), alignItems: 'center', justifyContent: 'center', backgroundColor: on ? ink : glass }}>
            <Glyph size={u(size * 0.41)} color={color} fill={filled ? color : 'none'} />
          </View>
        )
      }}
    </Focusable>
  )
}

/** Rok albo numer odcinka w kolorze filmu, reszta faktów obok. */
export function Meta({ facts }: { facts: string[] }) {
  const { glow } = useTone()
  return <View style={s.meta}>{facts.map((f, i) => <Text key={f} style={[text.strong, i === 0 && { color: glow }]}>{f}</Text>)}</View>
}

type Layer = { uri?: string; tone: Tone; key: number }

/** Tło z bieżącego tytułu. Każda warstwa ma własną barwę i kadr, więc kolor całego ekranu przechodzi płynnie razem ze zdjęciem. */
export function Backdrop({ uri, tone }: { uri?: string; tone: Tone }) {
  const [layers, setLayers] = useState<Layer[]>([])
  const n = useRef(0)
  const started = useRef(new Set<number>())
  useEffect(() => {
    setLayers((l) => {
      const last = l.at(-1)
      if (last && last.uri === uri && last.tone.base === tone.base) return l
      // Kadry, których widz nie zdążył zobaczyć, wypadają przed wczytaniem.
      return [...l.filter((x) => started.current.has(x.key)), { uri, tone, key: ++n.current }]
    })
  }, [uri, tone])
  const start = useCallback((key: number) => { started.current.add(key) }, [])
  const shown = useCallback((key: number) => setLayers((l) => l.filter((x) => x.key >= key)), [])
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: defaultTone.base }]} pointerEvents="none">
      {layers.map((l) => <FadeLayer key={l.key} layer={l} onStart={start} onShown={shown} />)}
    </View>
  )
}
function FadeLayer({ layer: { uri, tone: { base }, key }, onStart, onShown }: { layer: Layer; onStart: (key: number) => void; onShown: (key: number) => void }) {
  const v = useRef(new Animated.Value(0)).current
  const show = () => {
    onStart(key)
    Animated.timing(v, { toValue: 1, duration: 850, easing: Easing.bezier(0.2, 0.7, 0.2, 1), useNativeDriver: true }).start(({ finished }) => { if (finished) onShown(key) })
  }
  useEffect(() => { if (!uri) show() }, [])
  return (
    <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: base, opacity: v }]}>
      {!!uri && (
        <>
          <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [1.06, 1] }) }] }]}>
            <Image source={{ uri }} cachePolicy="memory-disk" contentFit="cover" onLoad={show} onError={show} style={StyleSheet.absoluteFill} />
          </Animated.View>
          <LinearGradient colors={[base, `${base}b8`, `${base}00`]} locations={[0.04, 0.3, 0.62]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
          <LinearGradient colors={[`${base}b3`, `${base}00`, `${base}00`, `${base}c7`, base]} locations={[0, 0.16, 0.28, 0.62, 0.88]} style={StyleSheet.absoluteFill} />
        </>
      )}
    </Animated.View>
  )
}

/** Wejście ekranu lub panelu. */
export function Rise({ children, from = u(36), axis = 'y', delay = 0, style }: { children: ReactNode; from?: number; axis?: 'x' | 'y'; delay?: number; style?: StyleProp<ViewStyle> }) {
  const v = useRef(new Animated.Value(0)).current
  useEffect(() => { Animated.spring(v, { toValue: 1, stiffness: 220, damping: 28, mass: 1, delay, useNativeDriver: true }).start() }, [delay, v])
  const shift = v.interpolate({ inputRange: [0, 1], outputRange: [from, 0] })
  return <Animated.View style={[style, { opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0, 1], extrapolate: 'clamp' }), transform: [axis === 'x' ? { translateX: shift } : { translateY: shift }] }]}>{children}</Animated.View>
}

export function Message({ title, detail, action, onPress, children }: { children?: ReactNode; title: string; detail?: string; action?: string; onPress?: () => void }) {
  return (
    <Rise style={s.message}>
      <Text style={[text.hero, { maxWidth: u(1300) }]}>{title}</Text>
      {detail && <Text style={[text.body, { maxWidth: u(1100) }]}>{detail}</Text>}
      {action && <View style={{ flexDirection: 'row', gap: u(18), marginTop: u(16) }}><Button title={action} onPress={onPress} autoFocus />{children}</View>}
    </Rise>
  )
}

const s = StyleSheet.create({
  button: { flexDirection: 'row', alignItems: 'center', gap: u(15), minHeight: u(74), paddingVertical: u(16), paddingHorizontal: u(34), borderRadius: u(37) },
  chip: { minHeight: u(58), paddingVertical: u(11), paddingHorizontal: u(25), borderRadius: u(29) },
  tile: { gap: u(18), minHeight: u(88), paddingVertical: u(12), paddingLeft: u(22), paddingRight: u(28), borderRadius: u(19) },
  detail: { fontSize: u(18), lineHeight: u(23) },
  mini: { width: u(84), height: u(6), borderRadius: u(3), overflow: 'hidden' },
  meta: { flexDirection: 'row', flexWrap: 'wrap', columnGap: u(32), rowGap: u(4) },
  message: { flex: 1, justifyContent: 'center', gap: u(24), padding: edge },
})
