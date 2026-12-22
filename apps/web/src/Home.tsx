import { artOf, facts, heading, type Art, type Item, type Jellyfin } from '@kinda/core'
import { AnimatePresence, motion } from 'motion/react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Row, type RowData } from './Card'
import { focusEl } from './nav'
import { settled } from './play'
import { go } from './router'
import { Loading, Message, message, Meta } from './ui'

const usable = ['movies', 'tvshows', 'boxsets', undefined]

export function Home({ jf, active, setArt, onLibraries, onFail }: { jf: Jellyfin; active: boolean; setArt: (a: Art) => void; onLibraries: (l: Item[]) => void; onFail: (e: unknown) => void }) {
  const [rows, setRows] = useState<RowData[]>()
  const [item, setItem] = useState<Item>()
  const [error, setError] = useState('')
  const last = useRef('')

  const load = useCallback(async () => {
    try {
      await settled()
      // Zakładki bibliotek nie czekają na resztę strony głównej.
      const newest = jf.views().then((all) => {
        const views = all.filter((v) => usable.includes(v.CollectionType))
        onLibraries(views)
        return Promise.all(views.filter((v) => v.CollectionType !== 'boxsets').map(async (v): Promise<RowData> => ({ key: v.Id, name: `Nowe: ${v.Name}`, items: await jf.latest(v.Id) })))
      })
      const [resume, next, loved, latest] = await Promise.all([jf.resumable(), jf.nextUp(), jf.favorites(), newest])
      const list = [{ key: 'resume', name: 'Oglądaj dalej', wide: true, items: resume }, { key: 'next', name: 'Następne odcinki', wide: true, items: next }, ...latest, { key: 'loved', name: 'Ulubione', items: loved }].filter((r) => r.items.length)
      setRows(list)
      setItem((now) => now ?? list[0]?.items[0])
      setError('')
    } catch (e) { onFail(e); setError(message(e)) }
  }, [jf, onFail, onLibraries])
  // Powrót z odtwarzacza ma od razu pokazać nowy postęp.
  useEffect(() => { if (active) void load() }, [active, load])
  useEffect(() => { if (active && item) setArt(artOf(jf, item)) }, [active, item, jf, setArt])
  const ready = !!rows
  useEffect(() => { if (active && ready) focusEl(document.getElementById(last.current) ?? document.querySelector<HTMLElement>('.home [data-auto]')) }, [active, ready])
  const focus = useCallback((x: Item, id: string) => { last.current = id; setItem(x) }, [])
  const open = useCallback((x: Item) => go('tytul/' + x.Id), [])

  if (!rows) return active && (error ? <Message title="Nie udało się wczytać biblioteki" detail={error} action="Spróbuj ponownie" onAction={() => { setError(''); void load() }} /> : <Loading />)
  if (!rows.length) return active && <Message title="Biblioteka jest pusta" detail="Dodaj filmy lub seriale na serwerze, a pojawią się tutaj." action="Odśwież" onAction={load} />
  return (
    <main className="home" hidden={!active}>
      <section className="hero">
        <AnimatePresence mode="wait">
          {item && (
            <motion.div key={item.Id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.12 } }}>
              <h1>{heading(item)}</h1>
              <Meta facts={facts(item)} />
              <p>{item.Overview}</p>
            </motion.div>
          )}
        </AnimatePresence>
      </section>
      <div className="rows" data-vscroll>{rows.map((r, i) => <Row key={r.key} jf={jf} row={r} auto={!i} onFocus={focus} onOpen={open} />)}</div>
    </main>
  )
}
