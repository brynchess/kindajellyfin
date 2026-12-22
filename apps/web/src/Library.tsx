import { Browser, defaultTone, qualityLabel, sortLabel, stateLabel, toneOf, type Art, type BrowseQuery, type Choice, type Item, type Jellyfin, type Tone } from '@kinda/core'
import { useCallback, useEffect, useLayoutEffect, useReducer, useRef, useState } from 'react'
import { Card } from './Card'
import { focusEl } from './nav'
import { go } from './router'
import { Message, message, Sheet } from './ui'

const BATCH = 36
type Panel = 'sort' | 'quality' | 'genre' | 'state'
const panelTitle: Record<Panel, string> = { sort: 'Kolejność', quality: 'Obraz, dźwięk i napisy', genre: 'Gatunek', state: 'Pokaż' }
type Filters = Pick<BrowseQuery, 'sort' | 'genre' | 'state' | 'quality'>
/** Stan listy. Przeżywa wejście w szczegóły, bo długie szukanie Dolby Vision nie może zaczynać się od nowa. */
export type Shelf = { filters: Filters; search: string; key?: string; run?: Browser; items: Item[]; loading?: Browser; error: string; changed: () => void; scroll: number; focus: string; tone: Tone }
export const newShelf = (): Shelf => ({ filters: { sort: 'name' }, search: '', items: [], error: '', changed: () => {}, scroll: 0, focus: '', tone: defaultTone })

type Props = { jf: Jellyfin; shelf: Shelf; view?: Item; personId?: string; setArt: (a: Art) => void; onFail: (e: unknown) => void }

/** Biblioteka z filtrami, filmografia osoby (`personId`) albo, bez nich, szukanie we wszystkich bibliotekach. */
export function Library({ jf, shelf, view, personId, setArt, onFail }: Props) {
  const [filters, setFilters] = useState(shelf.filters)
  const [typed, setTyped] = useState(shelf.search)
  const [search, setSearch] = useState(shelf.search)
  const [person, setPerson] = useState('')
  const [genres, setGenres] = useState<string[]>([])
  const [panel, setPanel] = useState<Panel>()
  const box = useRef<HTMLElement>(null)
  const end = useRef<HTMLDivElement>(null)

  // Wczytywanie należy do listy, nie do ekranu: wyjście w połowie strony niczego nie gubi ani nie dubluje.
  const [, redraw] = useReducer((n: number) => n + 1, 0)
  useEffect(() => { shelf.changed = redraw; redraw(); return () => { shelf.changed = () => {} } }, [shelf])
  const { items, error } = shelf
  const busy = !!shelf.loading

  // Przy rzadkim filtrze strona bywa pusta, dlatego czytamy dalej, aż uzbiera się kilka rzędów.
  const more = useCallback(async () => {
    const r = shelf.run
    if (!r || r.done || shelf.loading === r) return
    shelf.loading = r; shelf.error = ''; shelf.changed()
    try {
      for (let got = 0; !r.done && got < BATCH;) {
        const found = await r.next()
        if (shelf.run !== r) return
        got += found.length
        shelf.items = [...shelf.items, ...found]
        shelf.changed()
      }
    } catch (e) { if (shelf.run === r) { onFail(e); shelf.error = message(e) } }
    if (shelf.run === r) { shelf.loading = undefined; shelf.changed() }
  }, [onFail, shelf])

  useEffect(() => {
    const key = JSON.stringify([view?.Id, personId, search, filters])
    if (shelf.key === key) return // powrót do gotowej listy
    Object.assign(shelf, { key, filters, search, items: [], error: '', loading: undefined, run: view || personId || search ? new Browser(jf, { view, person: personId, search: search || undefined, ...filters }) : undefined })
    if (shelf.run) void more(); else shelf.changed()
  }, [filters, jf, more, personId, search, shelf, view])
  useEffect(() => {
    const t = setTimeout(() => setSearch(typed.trim().length > 1 ? typed.trim() : ''), 400)
    return () => clearTimeout(t)
  }, [typed])
  useEffect(() => { if (view) jf.genres(view.Id).then(setGenres).catch(() => {}) }, [jf, view]) // bez listy gatunków reszta filtrów dalej działa
  useEffect(() => { if (personId) jf.item(personId).then((p) => setPerson(p.Name)).catch(() => {}) }, [jf, personId])

  // Kolejne tytuły, gdy koniec listy zbliża się do ekranu.
  useEffect(() => {
    const o = new IntersectionObserver((e) => { if (!shelf.error && e.some((x) => x.isIntersecting)) void more() }, { root: box.current, rootMargin: '900px' })
    o.observe(end.current!)
    return () => o.disconnect()
  }, [more, items.length, error, shelf])

  useLayoutEffect(() => {
    const el = box.current!
    el.scrollTop = shelf.scroll
    const was = document.getElementById(shelf.focus)
    if (was) was.focus({ preventScroll: true }); else focusEl(el.querySelector<HTMLElement>('[data-auto]'))
    setArt({ tone: shelf.tone })
  }, [setArt, shelf])
  // Sama barwa, bez zdjęcia: przy długiej liście tło nie może odciągać od okładek.
  const focus = useCallback((i: Item, id: string) => { shelf.focus = id; shelf.tone = toneOf(i); setArt({ tone: shelf.tone }) }, [setArt, shelf])
  const open = useCallback((i: Item) => go('tytul/' + i.Id), [])

  const files = !!view && view.CollectionType !== 'boxsets' // kolekcje i osoby nie mają własnych plików
  const bySeason = Browser.bySeason({ view, ...filters })
  const set = (f: Filters) => { shelf.scroll = 0; setFilters((now) => ({ ...now, ...f })); setPanel(undefined) }
  const options = (field: keyof Filters, labels: Record<string, string>, none?: string): Choice[] => [
    ...(none ? [{ key: 'none', label: none, on: !filters[field], pick: () => set({ [field]: undefined }) }] : []),
    ...Object.entries(labels).map(([k, label]) => ({ key: k, label, on: filters[field] === k, pick: () => set({ [field]: k }) })),
  ]
  const choices: Record<Panel, () => Choice[]> = {
    sort: () => options('sort', sortLabel),
    quality: () => options('quality', qualityLabel, 'Wszystko'),
    state: () => options('state', stateLabel, 'Wszystko'),
    genre: () => options('genre', Object.fromEntries(genres.map((g) => [g, g])), 'Wszystkie'),
  }
  const chip = (p: Panel, about: string, title: string, on: boolean) => <button data-f data-auto={p === 'sort' ? '' : undefined} className="chip" aria-label={`${about}: ${title}`} aria-pressed={on} onClick={() => setPanel(p)}>{title}</button>
  const run = shelf.run
  const status = run && ((filters.quality && filters.quality !== '4k') || bySeason)
    ? `Znaleziono: ${items.length}${busy ? `, sprawdzono ${run.seen} z ${run.total ?? '…'}` : ''}`
    : run?.total !== undefined ? `Tytuły: ${run.total}` : busy ? 'Wczytuję…' : ''

  return (
    <main className="library" data-vscroll="center" ref={box} onScroll={(e) => { shelf.scroll = e.currentTarget.scrollTop }}>
      {person && <h1>{person}</h1>}
      <div className="tools" data-row>
        {view || personId ? (
          <>
            {!bySeason && chip('sort', 'Kolejność', sortLabel[filters.sort ?? 'name'], true)}
            {files && chip('quality', 'Jakość', filters.quality ? qualityLabel[filters.quality] : 'Każda jakość', !!filters.quality)}
            {files && !!genres.length && chip('genre', 'Gatunek', filters.genre ?? 'Wszystkie gatunki', !!filters.genre)}
            {chip('state', 'Pokaż', filters.state ? stateLabel[filters.state] : 'Wszystkie tytuły', !!filters.state)}
          </>
        ) : <input data-f data-auto="" type="search" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="Tytuł filmu lub serialu" aria-label="Szukaj" autoComplete="off" />}
        <span className="status" role="status">{status}</span>
      </div>
      <div className="grid">{items.map((item, i) => <Card key={item.Id} jf={jf} id={`g-${item.Id}`} item={item} caption order={i % BATCH} onFocus={focus} onOpen={open} />)}</div>
      {error ? <Message title="Nie udało się wczytać listy" detail={error} action="Spróbuj ponownie" onAction={more} />
        : !busy && !items.length && <p className="empty">{view || personId ? 'Nic nie pasuje do wybranych filtrów.' : search ? `Nic nie pasuje do „${search}”.` : 'Wpisz co najmniej dwie litery.'}</p>}
      <div ref={end} />
      <Sheet title={panel ? panelTitle[panel] : ''} choices={panel && choices[panel]()} onClose={() => setPanel(undefined)} />
    </main>
  )
}
