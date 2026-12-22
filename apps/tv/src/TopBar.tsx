import type { Item, Jellyfin } from '@kinda/core'
import { Image } from 'expo-image'
import { useEffect, useState } from 'react'
import { ScrollView, StyleSheet, Text, TVFocusGuideView, View } from 'react-native'
import { Search, Settings, type Icon } from './icons'
import { dark, edge, ink, soft, text, topBar, u } from './theme'
import { Focusable, useTone } from './ui'

export type Tab = 'home' | 'search' | (string & {})
type Props = { jf: Jellyfin; libraries: Item[]; current: Tab; onTab: (t: Tab) => void; onSettings: () => void; onSwitch: () => void }

export function TopBar({ jf, libraries, current, onTab, onSettings, onSwitch }: Props) {
  const user = jf.session!.user
  const tab = (key: Tab, title: string, icon?: Icon) => <TabButton key={key} title={title} icon={icon} current={current === key} onPress={() => onTab(key)} />
  return (
    <TVFocusGuideView autoFocus style={s.bar}>
      <Text style={s.brand}>kinda<Text style={{ fontFamily: 'KindaDisplay' }}>jellyfin</Text></Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flex: 1 }} contentContainerStyle={s.tabs}>
        {tab('home', 'Główna')}
        {libraries.map((v) => tab(v.Id, v.Name))}
        {tab('search', 'Szukaj', Search)}
      </ScrollView>
      <TabButton title="Ustawienia" icon={Settings} current={false} onPress={onSettings} />
      <Clock />
      <Focusable label={`Profil ${user.Name}, zmień`} scale={1.15} onPress={onSwitch}>
        {(on) => <Avatar name={user.Name} on={on} uri={user.PrimaryImageTag && `${jf.server}/Users/${user.Id}/Images/Primary?tag=${user.PrimaryImageTag}&maxWidth=120`} />}
      </Focusable>
    </TVFocusGuideView>
  )
}

function TabButton({ title, icon: Glyph, current, onPress }: { title: string; icon?: Icon; current: boolean; onPress: () => void }) {
  const { glow } = useTone()
  return (
    <Focusable label={title + (current ? ', otwarte' : '')} scale={1.05} onPress={onPress}>
      {(on) => {
        const color = on ? dark : current ? ink : soft
        return (
          <View style={[s.tab, on && { backgroundColor: ink }]}>
            {Glyph ? <Glyph size={u(28)} color={color} /> : <Text style={[text.strong, { color }]}>{title}</Text>}
            {current && !on && <View style={[s.line, { backgroundColor: glow }]} />}
          </View>
        )
      }}
    </Focusable>
  )
}

function Avatar({ name, uri, on }: { name: string; uri?: string; on: boolean }) {
  const { glow } = useTone()
  return (
    <View style={[s.avatar, { backgroundColor: glow, borderColor: on ? ink : 'transparent' }]}>
      {uri ? <Image source={{ uri }} style={{ width: '100%', height: '100%' }} /> : <Text style={[text.strong, { color: dark }]}>{name[0]?.toUpperCase()}</Text>}
    </View>
  )
}

function Clock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 10_000); return () => clearInterval(t) }, [])
  return <Text style={[text.strong, { color: soft, fontVariant: ['tabular-nums'] }]}>{now.getHours()}:{String(now.getMinutes()).padStart(2, '0')}</Text>
}
const s = StyleSheet.create({
  bar: { position: 'absolute', zIndex: 5, top: 0, left: 0, right: 0, height: topBar, paddingHorizontal: edge, flexDirection: 'row', alignItems: 'center', gap: u(24) },
  brand: { fontFamily: 'KindaBody', fontSize: u(30), letterSpacing: -u(1), color: ink, marginRight: u(16) },
  tabs: { alignItems: 'center', gap: u(6), paddingHorizontal: u(8) },
  tab: { height: u(56), paddingHorizontal: u(21), borderRadius: u(28), justifyContent: 'center' },
  line: { position: 'absolute', bottom: u(3), left: u(21), right: u(21), height: u(4), borderRadius: u(2) },
  avatar: { width: u(54), height: u(54), borderRadius: u(27), borderWidth: u(3), alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
})
