import type { Item, Jellyfin } from '@kinda/core'
import { memo, useCallback, useEffect, useRef, useState } from 'react'
import { ScrollView, StyleSheet, Text, TVFocusGuideView, View } from 'react-native'
import type { Art } from './App'
import { artOf, facts, heading } from './media'
import { Row, type RowData } from './Row'
import { edge, H, text, u } from './theme'
import { Button, Message, Rise } from './ui'

export const Home = memo(function Home({ jf, active, setArt, onOpen, onLibrary, onSettings, onSwitch }: { jf: Jellyfin; active: boolean; setArt: (a: Art) => void; onOpen: (id: string) => void; onLibrary: (view?: Item) => void; onSettings: () => void; onSwitch: () => void }) {
  const [rows, setRows] = useState<RowData[]>()
  const [libraries, setLibraries] = useState<Item[]>([])
  const [error, setError] = useState('')
  const [item, setItem] = useState<Item>()
  const scroll = useRef<ScrollView>(null)
  const tops = useRef<Record<string, number>>({})

  const load = useCallback(async () => {
    try {
      const [resume, next, views, loved] = await Promise.all([jf.resumable(), jf.nextUp(), jf.views(), jf.favorites()])
      const usable = views.filter((v) => v.CollectionType === 'movies' || v.CollectionType === 'tvshows' || v.CollectionType === 'boxsets' || !v.CollectionType)
      setLibraries(usable)
      const latest = await Promise.all(usable.filter((v) => v.CollectionType !== 'boxsets').map(async (v) => ({ key: v.Id, name: `Nowe: ${v.Name}`, wide: false, items: await jf.latest(v.Id) })))
      setRows([{ key: 'resume', name: 'Oglądaj dalej', wide: true, items: resume }, { key: 'next', name: 'Następne odcinki', wide: true, items: next }, ...latest, { key: 'loved', name: 'Ulubione', wide: false, items: loved }].filter((r) => r.items.length))
      setError('')
    } catch (e) { setError(e instanceof Error ? e.message : String(e)) }
  }, [jf])
  // Powrót z odtwarzacza ma od razu pokazać nowy postęp.
  useEffect(() => { if (active) void load() }, [active, load])
  useEffect(() => { if (active && item) setArt(artOf(jf, item)) }, [active, item, jf, setArt])

  const open = useCallback((x: Item) => onOpen(x.Id), [onOpen])
  const focus = useCallback((x: Item, key: string) => { setItem(x); scroll.current?.scrollTo({ y: tops.current[key] ?? 0, animated: true }) }, [])

  if (error && !rows) return <Message title="Nie udało się wczytać biblioteki" detail={error} action="Spróbuj ponownie" onPress={load} />
  if (!rows) return null
  if (!rows.length) return <Message title="Biblioteka jest pusta" detail="Dodaj filmy lub seriale na serwerze, a pojawią się tutaj." action="Odśwież" onPress={load} />
  return (
    <View style={{ flex: 1 }}>
      <TVFocusGuideView autoFocus style={s.top}>
        <Button title="Szukaj" onPress={() => onLibrary()} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flex: 1, overflow: 'visible' }} contentContainerStyle={{ gap: u(18) }}>
          {libraries.map((v) => <Button key={v.Id} title={v.Name} onPress={() => onLibrary(v)} />)}
        </ScrollView>
        <Button title="Ustawienia" onPress={onSettings} />
        <Button title={jf.session!.user.Name} detail="Profil" onPress={onSwitch} />
      </TVFocusGuideView>
      <View style={s.hero}>
        {item && (
          <Rise key={item.Id} from={u(18)} style={{ gap: u(16) }}>
            <Text numberOfLines={2} style={text.hero}>{heading(item)}</Text>
            <Text style={text.strong}>{facts(item).join('   ')}</Text>
            <Text numberOfLines={3} style={[text.body, { maxWidth: u(900) }]}>{item.Overview}</Text>
          </Rise>
        )}
      </View>
      <ScrollView ref={scroll} style={s.rows} scrollEnabled={false} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: u(300) }}>
        {rows.map((r, i) => (
          <View key={r.key} onLayout={(e) => { tops.current[r.key] = e.nativeEvent.layout.y }}>
            <Row jf={jf} row={r} first={i === 0} onOpen={open} onFocus={focus} />
          </View>
        ))}
      </ScrollView>
    </View>
  )
})
const s = StyleSheet.create({
  top: { position: 'absolute', zIndex: 2, top: u(44), left: edge, right: edge, flexDirection: 'row', alignItems: 'center', gap: u(18) },
  hero: { height: H * 0.54, justifyContent: 'flex-end', paddingHorizontal: edge, paddingBottom: u(28), maxWidth: u(1200) },
  rows: { flex: 1 },
})
