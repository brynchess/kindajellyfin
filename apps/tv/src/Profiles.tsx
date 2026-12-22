import { useState } from 'react'
import { Image, StyleSheet, Text, View } from 'react-native'
import { Plus } from './icons'
import { forgetProfile, type Profile } from './store'
import { dark, edge, glass, ink, text, u } from './theme'
import { Button, Focusable, Rise, useTone } from './ui'

export function Profiles({ list, onPick, onAdd, onChange }: { list: Profile[]; onPick: (p: Profile) => void; onAdd: () => void; onChange: () => void }) {
  const [removing, setRemoving] = useState<Profile>()
  if (removing) {
    return (
      <Rise style={s.page}>
        <Text style={text.title}>Usunąć profil {removing.user.Name} z tego telewizora?</Text>
        <Text style={text.body}>Konto na serwerze zostaje bez zmian.</Text>
        <View style={s.row}>
          <Button title="Zostaw" autoFocus onPress={() => setRemoving(undefined)} />
          <Button title="Usuń profil" onPress={async () => { await forgetProfile(removing.key); setRemoving(undefined); onChange() }} />
        </View>
      </Rise>
    )
  }
  return (
    <View style={s.page}>
      <Rise><Text style={text.hero}>Kto ogląda?</Text></Rise>
      <View style={s.row}>
        {list.map((p, i) => (
          <Rise key={p.key} delay={i * 60}>
            <Focusable autoFocus={i === 0} label={p.user.Name} onPress={() => onPick(p)} onLongPress={() => setRemoving(p)} scale={1.1}>
              {(on) => <Face name={p.user.Name} on={on} uri={p.user.PrimaryImageTag && `${p.server}/Users/${p.user.Id}/Images/Primary?tag=${p.user.PrimaryImageTag}`} />}
            </Focusable>
          </Rise>
        ))}
        <Rise delay={list.length * 60}><Focusable label="Dodaj profil" onPress={onAdd} scale={1.1}>{(on) => <Face name="Dodaj" sign on={on} />}</Focusable></Rise>
      </View>
      <Text style={text.small}>Przytrzymaj OK na profilu, aby go usunąć.</Text>
    </View>
  )
}
function Face({ name, sign, uri, on }: { name: string; sign?: boolean; uri?: string; on: boolean }) {
  const { glow } = useTone()
  return (
    <View style={{ alignItems: 'center', gap: u(20), width: u(230) }}>
      <View style={[s.face, { backgroundColor: on ? ink : sign ? glass : glow }]}>
        {uri ? <Image source={{ uri }} style={s.photo} /> : sign ? <Plus size={u(80)} color={on ? dark : ink} /> : <Text style={[text.hero, { color: dark }]}>{name[0]?.toUpperCase()}</Text>}
      </View>
      <Text numberOfLines={1} style={[text.strong, { opacity: on ? 1 : 0.75 }]}>{name}</Text>
    </View>
  )
}
const s = StyleSheet.create({
  page: { flex: 1, justifyContent: 'center', gap: u(56), padding: edge },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: u(44) },
  face: { width: u(210), height: u(210), borderRadius: u(105), padding: u(6), alignItems: 'center', justifyContent: 'center' },
  photo: { width: u(198), height: u(198), borderRadius: u(99) },
})
