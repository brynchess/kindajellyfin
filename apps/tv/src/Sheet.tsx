import { LinearGradient } from 'expo-linear-gradient'
import type { ReactNode } from 'react'
import { ScrollView, StyleSheet, Text, TVFocusGuideView, View } from 'react-native'
import { Check } from './icons'
import { dark, ink, text, u } from './theme'
import { Focusable, panelColor, Rise, useTone } from './ui'

export type Choice = { key: string; label: string; tags?: string[]; exact?: string; note?: string; on: boolean; pick: () => void }

/** Panel z prawej. Przewodnik zamyka fokus w środku, żeby strzałka nie uciekła na ekran pod spodem. */
export function Sheet({ title, choices, footer }: { title: string; choices: Choice[]; footer?: ReactNode }) {
  const tone = useTone()
  const start = Math.max(0, choices.findIndex((c) => c.on))
  return (
    <View style={s.scrim}>
      <LinearGradient colors={['rgba(0,0,0,0.3)', 'rgba(0,0,0,0.75)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
      <Rise axis="x" from={u(320)} style={[s.sheet, { backgroundColor: panelColor(tone) }]}>
        <TVFocusGuideView autoFocus trapFocusUp trapFocusDown trapFocusLeft trapFocusRight style={{ flex: 1 }}>
          <Text style={[text.title, { paddingHorizontal: u(46), paddingBottom: u(22) }]}>{title}</Text>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: u(25), paddingBottom: u(60), gap: u(6) }}>
            {choices.map((c, i) => (
              <Focusable key={c.key} autoFocus={i === start} scale={1} onPress={c.pick} label={[c.label, ...(c.tags ?? []), c.note, c.on && 'wybrane'].filter(Boolean).join(', ')}>
                {(on) => {
                  const color = on ? { color: dark } : null
                  return (
                    <View style={[s.option, on && { backgroundColor: ink }]}>
                      <View style={{ width: u(30), paddingTop: u(5) }}>{c.on && <Check size={u(28)} color={on ? dark : tone.glow} strokeWidth={3} />}</View>
                      <View style={{ flex: 1 }}>
                        <Text style={[text.strong, { fontSize: u(27) }, color]}>{c.label}{!!c.tags?.length && <Text style={[text.small, color]}>    {c.tags.join('   ')}</Text>}</Text>
                        {!!c.exact && <Text style={[text.small, { fontSize: u(19), lineHeight: u(26) }, color]}>({c.exact})</Text>}
                        {!!c.note && <Text style={[text.small, color]}>{c.note}</Text>}
                      </View>
                    </View>
                  )
                }}
              </Focusable>
            ))}
            {footer}
          </ScrollView>
        </TVFocusGuideView>
      </Rise>
    </View>
  )
}
const s = StyleSheet.create({
  scrim: { ...StyleSheet.absoluteFill, zIndex: 10 },
  // Szerszy o zapas za krawędzią, żeby sprężyna przy wejściu nie odsłoniła tła.
  sheet: { position: 'absolute', top: 0, bottom: 0, right: -u(60), width: u(800), paddingRight: u(60), paddingTop: u(56) },
  option: { flexDirection: 'row', gap: u(18), borderRadius: u(19), paddingVertical: u(18), paddingHorizontal: u(21) },
})
