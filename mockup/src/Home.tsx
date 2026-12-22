import { AnimatePresence, motion } from 'motion/react'
import { useEffect } from 'react'
import { go } from './App'
import { Card } from './Card'
import { rows, type Title } from './data'
import { focusEl } from './nav'

let last = 'r0-0' // po powrocie fokus wraca na kartę, z której wyszliśmy

export function Home({ setArt, shown }: { setArt: (id: string) => void; shown: Title }) {
  useEffect(() => { focusEl(document.getElementById(last)) }, [])
  return (
    <motion.main className="home" exit={{ opacity: 0, y: 60 }} transition={{ duration: 0.22 }}>
      <section className="hero">
        <AnimatePresence mode="wait">
          <motion.div key={shown.id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.12 } }}>
            <h1>{shown.title}</h1>
            <Meta item={shown} />
            <p>{shown.text}</p>
          </motion.div>
        </AnimatePresence>
      </section>
      <div className="rows" data-vscroll>
        {rows.map((row, r) => (
          <section key={row.name} data-block>
            <h2>{row.name}</h2>
            <div className="row" data-row data-hscroll>
              {row.items.map((item, i) => {
                const id = `r${r}-${i}`
                return (
                  <Card key={id} id={id} item={item} wide={row.wide} order={r * 2 + i}
                    onFocus={() => { last = id; setArt(item.id) }}
                    onOpen={() => { last = id; go('film/' + item.id) }} />
                )
              })}
            </div>
          </section>
        ))}
      </div>
    </motion.main>
  )
}

export function Meta({ item }: { item: Title }) {
  return (
    <ul className="meta">
      {item.episode && <li>{item.episode}</li>}
      <li>{item.year}</li><li>{item.min} min</li><li>{item.genres}</li>
    </ul>
  )
}
