import type { ReactNode } from 'react'
import { ScrollView, StyleSheet, Text, TVFocusGuideView, View } from 'react-native'
import { dark, ink, text, u } from './theme'
import { Focusable, Rise } from './ui'

export type Choice = { key: string; label: string; tags?: string[]; exact?: string; note?: string; on: boolean; pick: () => void }

/** Panel z prawej. Przewodnik zamyka fokus w środku, żeby strzałka nie uciekła na ekran pod spodem. */
export function Sheet({ title, choices, footer }: { title: string; choices: Choice[]; footer?: ReactNode }) {
  const start = Math.max(0, choices.findIndex((c) => c.on))
  return (
    <View style={s.scrim}>
      <Rise axis="x" from={u(200)} style={s.sheet}>
        <TVFocusGuideView autoFocus trapFocusUp trapFocusDown trapFocusLeft trapFocusRight style={{ flex: 1 }}>
          <Text style={[text.title, { paddingHorizontal: u(36), paddingBottom: u(24) }]}>{title}</Text>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: u(12), paddingBottom: u(60) }}>
            {choices.map((c, i) => (
              <Focusable key={c.key} autoFocus={i === start} scale={1} onPress={c.pick} label={`${c.label}${c.on ? ', wybrane' : ''}`}>
                {(on) => {
                  const color = on ? { color: dark } : null
                  return (
                    <View style={[s.option, on && { backgroundColor: ink }]}>
                      <Text style={[text.strong, { width: u(40) }, color]}>{c.on ? '✓' : ''}</Text>
                      <View style={{ flex: 1 }}>
                        <Text style={[text.strong, color]}>{c.label}{!!c.tags?.length && <Text style={[text.small, color]}>   {c.tags.join('   ')}</Text>}</Text>
                        {!!c.exact && <Text style={[text.small, { fontSize: u(20) }, color]}>({c.exact})</Text>}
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
  scrim: { ...StyleSheet.absoluteFill, zIndex: 10, backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: { position: 'absolute', top: 0, bottom: 0, right: 0, width: u(740), paddingTop: u(60), paddingHorizontal: u(16), backgroundColor: '#262024' },
  option: { flexDirection: 'row', borderRadius: u(18), paddingVertical: u(18), paddingHorizontal: u(20) },
})
