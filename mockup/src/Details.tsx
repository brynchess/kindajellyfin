import { motion } from 'motion/react'
import { AudioLines, Captions, Check, Heart, Layers, Play } from 'lucide-react'
import { useEffect, useState } from 'react'
import { go } from './App'
import { Card } from './Card'
import { audioTracks, episodes, titles, type Title } from './data'
import { Meta } from './Home'
import { focusEl } from './nav'
import { choice, Pickers, subs, useVersions, type Panel } from './Pickers'

const rise = { hidden: { opacity: 0, y: 26 }, show: { opacity: 1, y: 0 } }

export function Details({ item, setArt }: { item: Title; setArt: (id: string, now?: boolean) => void }) {
  const [panel, setPanel] = useState<Panel>(null)
  const [value, setValue] = useState(choice.current)
  const [fav, setFav] = useState(false)
  const [seen, setSeen] = useState(false)
  const version = useVersions(item).find((v) => v.id === value.version)!
  const sub = subs.find((s) => s.index === value.sub)
  useEffect(() => { setArt(item.id, true); focusEl(document.getElementById('play')) }, [item, setArt])

  const related = item.episode ? episodes : titles.filter((x) => x.id !== item.id && x.genres.split(', ').some((g) => item.genres.toLowerCase().includes(g.toLowerCase()))).concat(titles.filter((x) => x.id !== item.id)).filter((x, i, a) => a.indexOf(x) === i).slice(0, 8)

  return (
    <motion.main className="details" data-vscroll initial="hidden" animate="show" exit={{ opacity: 0 }} transition={{ duration: 0.18 }} variants={{ show: { transition: { staggerChildren: 0.06, delayChildren: 0.08 } } }}>
      <section className="lead" data-block>
        <motion.h1 variants={rise}>{item.title}</motion.h1>
        <motion.div variants={rise}><Meta item={item} /></motion.div>
        <motion.p variants={rise}>{item.text}</motion.p>
        <motion.div className="actions" data-row variants={rise}>
          <button data-f id="play" className="primary" onClick={() => go('graj/' + item.id)}>
            <Play fill="currentColor" />{item.progress ? 'Wznów' : 'Odtwórz'}
            {item.progress && <span className="mini"><i style={{ width: `${item.progress * 100}%` }} /></span>}
          </button>
          <button data-f className="round" aria-pressed={fav} aria-label="Ulubione" onClick={() => setFav(!fav)}><Heart fill={fav ? 'currentColor' : 'none'} /></button>
          <button data-f className="round" aria-pressed={seen} aria-label="Obejrzane" onClick={() => setSeen(!seen)}><Check /></button>
        </motion.div>
        <motion.div className="setup" data-row variants={rise}>
          <button data-f onClick={() => setPanel('version')}><Layers /><span><small>Wersja</small>{version.release.label}</span></button>
          <button data-f onClick={() => setPanel('audio')}><AudioLines /><span><small>Dźwięk</small>{audioTracks.find((a) => a.id === value.audio)!.label}</span></button>
          <button data-f onClick={() => setPanel('subs')}><Captions /><span><small>Napisy</small>{sub?.label ?? 'Wyłączone'}</span></button>
        </motion.div>
      </section>
      <motion.section variants={rise} data-block className="more">
        <h2>{item.episode ? 'Odcinki' : 'Podobne'}</h2>
        <div className="row" data-row data-hscroll>
          {related.map((x, i) => <Card key={x.id} id={'d-' + x.id} item={x} wide={!!item.episode} order={i} onFocus={() => {}} onOpen={() => go('film/' + x.id)} />)}
        </div>
      </motion.section>
      <Pickers item={item} panel={panel} setPanel={setPanel} value={value} onChange={(c) => { choice.current = c; setValue(c) }} />
    </motion.main>
  )
}
