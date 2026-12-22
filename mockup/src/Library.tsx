import { motion } from 'motion/react'
import { useEffect, useMemo, useState } from 'react'
import { go } from './App'
import { Card } from './Card'
import { all, episodes, titles } from './data'
import { focusEl } from './nav'

const plain = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/ł/g, 'l')
const SORTS = { nazwa: 'Alfabetycznie', rok: 'Od najnowszych', czas: 'Od najkrótszych' } as const
type Sort = keyof typeof SORTS

export function Library({ mode, setArt }: { mode: string; setArt: (id: string) => void }) {
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<Sort>('nazwa')
  const search = mode === 'szukaj'
  const list = useMemo(() => {
    const base = search ? all : mode === 'seriale' ? episodes : titles
    return base
      .filter((x) => plain(`${x.title} ${x.episode ?? ''} ${x.genres}`).includes(plain(query)))
      .toSorted((a, b) => (sort === 'rok' ? b.year - a.year : sort === 'czas' ? a.min - b.min : a.title.localeCompare(b.title, 'pl')))
  }, [mode, query, search, sort])
  useEffect(() => { focusEl(document.querySelector<HTMLElement>('main [data-auto]')) }, [])

  return (
    <motion.main className="library" data-vscroll="center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
      <div className="tools" data-row>
        {search
          ? <input data-f data-auto="" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Tytuł albo gatunek" aria-label="Szukaj" />
          : Object.entries(SORTS).map(([k, name]) => (
            <button key={k} data-f className="chip" aria-pressed={sort === k} onClick={() => setSort(k as Sort)}>{name}</button>
          ))}
      </div>
      <div className="grid">
        {list.map((item, i) => (
          <motion.div layout key={item.id}>
            <Card id={'g-' + item.id} item={item} wide={mode === 'seriale'} order={i} auto={!search && i === 0} onFocus={() => setArt(item.id)} onOpen={() => go('film/' + item.id)} />
          </motion.div>
        ))}
      </div>
      {!list.length && <p className="empty">Nic nie pasuje do „{query}”. Spróbuj krótszego słowa albo gatunku, np. „fantasy”.</p>}
    </motion.main>
  )
}
