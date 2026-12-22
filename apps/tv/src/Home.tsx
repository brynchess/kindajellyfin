import type { Item, Jellyfin } from '@kinda/core'
import { memo, useCallback, useEffect, useRef, useState } from 'react'
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native'
import type { Art } from './App'
import { artOf, facts, heading } from './media'
import { Row, type RowData } from './Row'
import { edge, H, ink, text, u } from './theme'
import { Message, Meta, Rise, type FocusTarget } from './ui'

export const Home = memo(function Home({ jf, active, setArt, onOpen, onLibraries }: { jf: Jellyfin; active: boolean; setArt: (a: Art) => void; onOpen: (id: string) => void; onLibraries: (l: Item[]) => void }) {
  const [rows, setRows] = useState<RowData[]>()
  const [error, setError] = useState('')
  const [item, setItem] = useState<Item>()
  const scroll = useRef<ScrollView>(null)
  const tops = useRef<Record<string, number>>({})

  const load = useCallback(async () => {
    try {
      // Zakładki bibliotek nie czekają na resztę strony głównej.
      const newest = jf.views().then((views) => {
        const usable = views.filter((v) => v.CollectionType === 'movies' || v.CollectionType === 'tvshows' || v.CollectionType === 'boxsets' || !v.CollectionType)
        onLibraries(usable)
        return Promise.all(usable.filter((v) => v.CollectionType !== 'boxsets').map(async (v) => ({ key: v.Id, name: `Nowe: ${v.Name}`, wide: false, items: await jf.latest(v.Id) })))
      })
      const [resume, next, loved, latest] = await Promise.all([jf.resumable(), jf.nextUp(), jf.favorites(), newest])
      setRows([{ key: 'resume', name: 'Oglądaj dalej', wide: true, items: resume }, { key: 'next', name: 'Następne odcinki', wide: true, items: next }, ...latest, { key: 'loved', name: 'Ulubione', wide: false, items: loved }].filter((r) => r.items.length))
      setError('')
    } catch (e) { setError(e instanceof Error ? e.message : String(e)) }
  }, [jf, onLibraries])
  // Powrót z odtwarzacza ma od razu pokazać nowy postęp.
  useEffect(() => { if (active) void load() }, [active, load])
  useEffect(() => { if (active && item) setArt(artOf(jf, item)) }, [active, item, jf, setArt])

  const target = useRef<FocusTarget>(null)
  const remember = useCallback((t: FocusTarget) => { target.current = t }, [])
  const was = useRef(active)
  useEffect(() => {
    const back = active && !was.current
    was.current = active
    if (!back) return
    const t = setTimeout(() => target.current?.requestTVFocus(), 60)
    return () => clearTimeout(t)
  }, [active])
  const open = useCallback((x: Item) => onOpen(x.Id), [onOpen])
  const focus = useCallback((x: Item, key: string) => { setItem(x); scroll.current?.scrollTo({ y: tops.current[key] ?? 0, animated: true }) }, [])

  if (error && !rows) return <Message title="Nie udało się wczytać biblioteki" detail={error} action="Spróbuj ponownie" onPress={load} />
  if (!rows) return <ActivityIndicator size="large" color={ink} style={{ flex: 1 }} />
  if (!rows.length) return <Message title="Biblioteka jest pusta" detail="Dodaj filmy lub seriale na serwerze, a pojawią się tutaj." action="Odśwież" onPress={load} />
  return (
    <View style={{ flex: 1 }}>
      <View style={s.hero}>
        {item && (
          <Rise key={item.Id} from={u(18)} style={{ gap: u(16) }}>
            <Text numberOfLines={2} style={text.hero}>{heading(item)}</Text>
            <Meta facts={facts(item)} />
            <Text numberOfLines={3} style={[text.body, { maxWidth: u(740) }]}>{item.Overview}</Text>
          </Rise>
        )}
      </View>
      <ScrollView ref={scroll} style={s.rows} scrollEnabled={false} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: u(300) }}>
        {rows.map((r, i) => (
          <View key={r.key} onLayout={(e) => { tops.current[r.key] = e.nativeEvent.layout.y }}>
            <Rise delay={Math.min(i, 3) * 70}><Row jf={jf} row={r} first={i === 0} onOpen={open} onFocus={focus} onTarget={remember} /></Rise>
          </View>
        ))}
      </ScrollView>
    </View>
  )
})
const s = StyleSheet.create({
  hero: { height: H * 0.545, justifyContent: 'flex-end', paddingHorizontal: edge, paddingBottom: u(30), maxWidth: u(1010) },
  rows: { flex: 1 },
})
