import { Browser, defaultTone, qualityLabel, sortLabel, stateLabel, type BrowseQuery, type Item, type Jellyfin, type Quality, type Sort, type Tone, type WatchState } from '@kinda/core'
import { useCallback, useEffect, useRef, useState } from 'react'
import { BackHandler, FlatList, StyleSheet, Text, TextInput, TVFocusGuideView, View } from 'react-native'
import type { Art } from './App'
import { Card } from './Card'
import { toneOf } from './media'
import { Sheet, type Choice } from './Sheet'
import { edge, glass, ink, soft, text, topBar, u, W } from './theme'
import { Button, Message, type FocusTarget } from './ui'

const COLUMNS = 6
const GAP = u(28)
const WIDTH = Math.floor((W - edge * 2 - GAP * (COLUMNS - 1)) / COLUMNS)
const HEIGHT = Math.round(WIDTH * 1.5)
const BATCH = COLUMNS * 4
type Panel = 'sort' | 'quality' | 'genre' | 'state'
const panelTitle: Record<Panel, string> = { sort: 'Kolejność', quality: 'Obraz, dźwięk i napisy', genre: 'Gatunek', state: 'Pokaż' }
type Filters = Pick<BrowseQuery, 'sort' | 'genre' | 'state' | 'quality'>

/** Cała biblioteka z filtrami albo filmografia osoby (`person`), albo, bez nich, szukanie we wszystkich bibliotekach. */
export function Library({ jf, view, person, active, setArt, onOpen, onCover }: { jf: Jellyfin; view?: Item; person?: Item; active: boolean; setArt: (a: Art) => void; onOpen: (id: string) => void; onCover: (covered: boolean) => void }) {
  const [filters, setFilters] = useState<Filters>({ sort: 'name' })
  const [typed, setTyped] = useState('')
  const [search, setSearch] = useState('')
  const [genres, setGenres] = useState<string[]>([])
  const [items, setItems] = useState<Item[]>([])
  const [progress, setProgress] = useState<{ seen: number; total?: number }>({ seen: 0 })
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState('')
  const [panel, setPanel] = useState<Panel>()
  const run = useRef<Browser>(undefined)
  const working = useRef<Browser>(undefined)
  const tone = useRef<Tone>(defaultTone)
  const focused = useRef<FocusTarget>(null)
  const remember = useCallback((t: FocusTarget) => { focused.current = t }, [])

  // Przy rzadkim filtrze strona bywa pusta, dlatego czytamy dalej, aż uzbiera się kilka rzędów.
  const more = useCallback(async () => {
    const r = run.current
    if (!r || r.done || working.current === r) return
    working.current = r
    setBusy(true); setError('')
    try {
      for (let got = 0; !r.done && got < BATCH;) {
        const found = await r.next()
        if (run.current !== r) return
        got += found.length
        if (found.length) setItems((l) => [...l, ...found])
        setProgress({ seen: r.seen, total: r.total })
      }
    } catch (e) { if (run.current === r) setError(e instanceof Error ? e.message : String(e)) }
    if (run.current === r) { working.current = undefined; setBusy(false) }
  }, [])

  useEffect(() => {
    setItems([]); setProgress({ seen: 0 }); setError('')
    working.current = undefined
    run.current = view || person || search ? new Browser(jf, { view, person: person?.Id, search: search || undefined, ...filters }) : undefined
    if (run.current) void more(); else setBusy(false)
    return () => { run.current = undefined }
  }, [filters, jf, more, person, search, view])
  useEffect(() => {
    const t = setTimeout(() => setSearch(typed.trim().length > 1 ? typed.trim() : ''), 400)
    return () => clearTimeout(t)
  }, [typed])
  useEffect(() => { if (view) jf.genres(view.Id).then(setGenres).catch(() => {}) }, [jf, view]) // bez listy gatunków reszta filtrów dalej działa
  // Sama barwa, bez zdjęcia: przy przeglądaniu długiej listy pełne kadry tylko obciążałyby telewizor.
  const focus = useCallback((i: Item) => { tone.current = toneOf(i); setArt({ tone: tone.current }) }, [setArt])
  useEffect(() => { if (active) setArt({ tone: tone.current }) }, [active, setArt])

  // Po powrocie ze szczegółów albo z panelu fokus wraca tam, gdzie był.
  const covered = !active || !!panel
  const was = useRef(covered)
  useEffect(() => {
    const back = was.current && !covered
    was.current = covered
    if (!back) return
    const t = setTimeout(() => focused.current?.requestTVFocus(), 60)
    return () => clearTimeout(t)
  }, [covered])
  useEffect(() => {
    if (!panel) return
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { setPanel(undefined); return true })
    return () => sub.remove()
  }, [panel])

  const files = !!view && view.CollectionType !== 'boxsets' // kolekcje i osoby nie mają własnych plików
  // Panel filtrów ma leżeć nad górną nawigacją, która należy do aplikacji.
  useEffect(() => { onCover(!!panel); return () => onCover(false) }, [onCover, panel])
  const open = useCallback((i: Item) => onOpen(i.Id), [onOpen])
  const bySeason = Browser.bySeason({ view, ...filters })
  const set = (f: Filters) => { setFilters((now) => ({ ...now, ...f })); setPanel(undefined) }
  const options = <K extends string>(field: keyof Filters, labels: Record<K, string>, none?: string): Choice[] => [
    ...(none ? [{ key: 'none', label: none, on: !filters[field], pick: () => set({ [field]: undefined }) }] : []),
    ...(Object.keys(labels) as K[]).map((k) => ({ key: k, label: labels[k], on: filters[field] === k, pick: () => set({ [field]: k }) })),
  ]
  const choices: Record<Panel, () => Choice[]> = {
    sort: () => options<Sort>('sort', sortLabel),
    quality: () => options<Quality>('quality', qualityLabel, 'Wszystko'),
    state: () => options<WatchState>('state', stateLabel, 'Wszystko'),
    genre: () => options('genre', Object.fromEntries(genres.map((g) => [g, g])), 'Wszystkie'),
  }
  const checking = !!filters.quality && filters.quality !== '4k'
  const status = checking || bySeason
    ? `Znaleziono: ${items.length}${busy ? `   Sprawdzono ${progress.seen} z ${progress.total ?? '…'}` : ''}`
    : progress.total !== undefined ? `Tytuły: ${progress.total}` : busy ? 'Wczytuję…' : ''

  return (
    <View style={{ flex: 1 }}>
      <View style={s.head}>
        {person && <Text style={text.title}>{person.Name}</Text>}
        <TVFocusGuideView autoFocus style={s.tools}>
          {view || person ? (
            <>
              {!bySeason && <Button autoFocus kind="chip" about="Kolejność" title={sortLabel[filters.sort ?? 'name']} selected onTarget={remember} onPress={() => setPanel('sort')} />}
              {files && <Button kind="chip" about="Jakość" title={filters.quality ? qualityLabel[filters.quality] : 'Każda jakość'} selected={!!filters.quality} onTarget={remember} onPress={() => setPanel('quality')} />}
              {files && !!genres.length && <Button kind="chip" about="Gatunek" title={filters.genre ?? 'Wszystkie gatunki'} selected={!!filters.genre} onTarget={remember} onPress={() => setPanel('genre')} />}
              <Button kind="chip" about="Pokaż" title={filters.state ? stateLabel[filters.state] : 'Wszystkie tytuły'} selected={!!filters.state} onTarget={remember} onPress={() => setPanel('state')} />
            </>
          ) : <TextInput style={s.input} value={typed} onChangeText={setTyped} placeholder="Tytuł filmu lub serialu" placeholderTextColor={soft} autoCorrect={false} hasTVPreferredFocus />}
          <Text style={[text.small, { marginLeft: 'auto' }]}>{status}</Text>
        </TVFocusGuideView>
      </View>
      {error && !items.length ? <Message title="Nie udało się wczytać listy" detail={error} action="Spróbuj ponownie" onPress={more} />
        : !busy && !items.length ? <Text style={[text.body, s.empty]}>{view || person ? 'Nic nie pasuje do wybranych filtrów.' : search ? `Nic nie pasuje do „${search}”.` : 'Wpisz co najmniej dwie litery.'}</Text>
        : (
          <TVFocusGuideView autoFocus style={{ flex: 1 }}>
            <FlatList data={items} numColumns={COLUMNS} keyExtractor={(i) => i.Id} showsVerticalScrollIndicator={false} contentContainerStyle={s.grid} columnWrapperStyle={{ gap: GAP }}
              initialNumToRender={BATCH} windowSize={7} onEndReached={more} onEndReachedThreshold={1.5}
              ListFooterComponent={error ? <Button title="Wczytaj dalej" detail="Połączenie przerwane" onPress={more} /> : null}
              renderItem={({ item, index }) => <Card jf={jf} item={item} index={index} width={WIDTH} height={HEIGHT} caption onFocus={focus} onTarget={remember} onOpen={open} />} />
          </TVFocusGuideView>
        )}
      {panel && <Sheet title={panelTitle[panel]} choices={choices[panel]()} />}
    </View>
  )
}
const s = StyleSheet.create({
  head: { paddingHorizontal: edge, paddingTop: topBar + u(16), paddingBottom: u(14), gap: u(20), zIndex: 1 },
  tools: { flexDirection: 'row', alignItems: 'center', gap: u(15) },
  input: { fontFamily: 'KindaDisplay', fontSize: u(34), color: ink, backgroundColor: glass, borderRadius: u(19), paddingHorizontal: u(28), height: u(84), width: u(840) },
  grid: { paddingHorizontal: edge, paddingTop: u(24), paddingBottom: u(120), gap: u(34) },
  empty: { paddingHorizontal: edge, paddingTop: u(60) },
})
