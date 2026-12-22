import { artOf, choicesFor, defaults, describeAudio, describeSubtitle, describeVersion, episodeLabel, facts, heading, panelTitle, toSeconds, type Art, type Item, type Jellyfin, type Panel, type Picked } from '@kinda/core'
import { AudioLines, Captions, Check, ChevronLeft, Heart, Layers, Play, RotateCcw, Tv } from 'lucide-react'
import { motion } from 'motion/react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Row, type RowData } from './Card'
import { focusEl } from './nav'
import { prepare, settled } from './play'
import { back, go } from './router'
import { Loading, Message, message, Meta, Sheet } from './ui'

const rise = { hidden: { opacity: 0, y: 26 }, show: { opacity: 1, y: 0 } }
const share = (i: Item) => (i.UserData?.PlaybackPositionTicks ? i.UserData.PlayedPercentage : undefined)
const Bar = ({ value }: { value?: number }) => (value ? <span className="mini"><i style={{ width: `${value}%` }} /></span> : null)

export function Details({ jf, id, setArt, onFail }: { jf: Jellyfin; id: string; setArt: (a: Art) => void; onFail: (e: unknown) => void }) {
  const [item, setItem] = useState<Item>()
  const [more, setMore] = useState<RowData>()
  const [seasons, setSeasons] = useState<Item[]>([])
  const [season, setSeason] = useState<string>()
  const [upNext, setUpNext] = useState<Item>()
  const [picked, setPicked] = useState<Picked>()
  const [panel, setPanel] = useState<Panel>()
  const [error, setError] = useState('')
  const wanted = useRef<string>(undefined)
  const fail = (e: unknown) => { onFail(e); setError(message(e)) }

  const openSeason = async (series: string, seasonId?: string) => {
    wanted.current = seasonId
    setSeason(seasonId)
    const items = await jf.episodes(series, seasonId)
    // Szybkie przejście po sezonach: liczy się ostatni wybrany, nie ostatni wczytany.
    if (wanted.current === seasonId) setMore({ key: `season-${seasonId}`, name: 'Odcinki', wide: true, items })
  }
  const load = async () => {
    setError('')
    try {
      await settled()
      const i = await jf.item(id)
      setItem(i)
      setArt(artOf(jf, i))
      if (i.MediaSources?.[0]) setPicked(defaults(i.MediaSources[0]))
      if (i.Type === 'Series') {
        const [list, [next]] = await Promise.all([jf.seasons(i.Id), jf.nextUp(1, i.Id)])
        setSeasons(list); setUpNext(next)
        await openSeason(i.Id, next?.SeasonId ?? (list.find((s) => s.IndexNumber !== 0) ?? list[0])?.Id)
      } else if (i.SeriesId) await openSeason(i.SeriesId, i.SeasonId)
      else if (i.Type === 'BoxSet') setMore({ key: 'set', name: 'W kolekcji', items: await jf.inCollection(i.Id) })
      else setMore({ key: 'similar', name: 'Podobne', items: await jf.similar(id) })
    } catch (e) { fail(e) }
  }
  useEffect(() => { void load() }, [id])
  const main = !item ? '' : item.Type === 'Series' ? (upNext ? 'play' : '') : 'play'
  useEffect(() => { if (item) focusEl(document.getElementById(main || 'fav')) }, [!item, main])

  const cast = useMemo<RowData | undefined>(() => {
    const seen = new Set<string>()
    const people = (item?.People ?? []).filter((p) => !seen.has(p.Id) && seen.add(p.Id)).slice(0, 24)
    return people.length ? { key: 'cast', name: 'Obsada i twórcy', caption: true, items: people.map((p) => ({ Id: p.Id, Name: p.Name, Type: 'Person', ImageTags: p.PrimaryImageTag ? { Primary: p.PrimaryImageTag } : undefined })) } : undefined
  }, [item?.People])
  const open = useCallback((i: Item) => go('tytul/' + i.Id), [])
  const openPerson = useCallback((i: Item) => go('osoba/' + i.Id), [])

  if (!item) return error ? <Message title="Nie udało się wczytać tytułu" detail={error} action="Spróbuj ponownie" onAction={load}><button data-f className="primary" onClick={back}>Wróć</button></Message> : <Loading />
  const sources = item.MediaSources ?? []
  const source = sources.find((s) => s.Id === picked?.sourceId)
  const stream = (n?: number) => source?.MediaStreams?.find((s) => s.Index === n)
  const audio = stream(picked?.audio), subtitle = stream(picked?.subtitle)
  const position = toSeconds(item.UserData?.PlaybackPositionTicks)
  const rating = item.CommunityRating ? `ocena ${item.CommunityRating.toLocaleString('pl', { maximumFractionDigits: 1 })}` : undefined
  const about = [...new Set([...facts(item), item.OfficialRating, rating, ...(source ? describeVersion(source).tags : [])])].filter((x): x is string => !!x)
  const data = item.UserData
  const queue = more?.wide ? more.items : []
  const mark = async (change: Promise<Item['UserData']>) => {
    try { const UserData = await change; setItem((i) => i && { ...i, UserData }); setError('') } catch (e) { fail(e) }
  }
  const play = (start: number) => { if (picked) { prepare({ item, picked, start, queue }); go('graj/' + item.Id) } }
  const playNext = async () => {
    try {
      const full = await jf.item(upNext!.Id)
      const first = full.MediaSources?.[0]
      if (!first) return setError('Ten odcinek nie ma pliku.')
      prepare({ item: full, picked: defaults(first), start: toSeconds(full.UserData?.PlaybackPositionTicks), queue })
      go('graj/' + full.Id)
    } catch (e) { fail(e) }
  }
  const similar = more?.key === 'similar'
  const shelf = !!more?.items.length && <Row key={more.key} jf={jf} row={more} onOpen={open} />

  return (
    <motion.main className="details" data-vscroll initial="hidden" animate="show" variants={{ show: { transition: { staggerChildren: 0.05 } } }}>
      <section className="lead" data-block>
        <motion.h1 variants={rise} data-long={heading(item).length > 18 || undefined}>{heading(item)}</motion.h1>
        <motion.div variants={rise}><Meta facts={about} /></motion.div>
        <motion.p variants={rise}>{item.Overview}</motion.p>
        <motion.div className="actions" data-row variants={rise}>
          {upNext && <button data-f id="play" className="primary" onClick={() => void playNext()}><Play fill="currentColor" />{upNext.UserData?.PlaybackPositionTicks ? 'Wznów' : 'Oglądaj'} {episodeLabel(upNext) ?? upNext.Name}<Bar value={share(upNext)} /></button>}
          {source && <button data-f id="play" className="primary" onClick={() => play(position)}><Play fill="currentColor" />{position > 0 ? 'Wznów' : 'Odtwórz'}<Bar value={share(item)} /></button>}
          {source && position > 0 && <button data-f className="primary" onClick={() => play(0)}><RotateCcw />Od początku</button>}
          {source && item.SeriesId && <button data-f className="primary" onClick={() => go('tytul/' + item.SeriesId)}><Tv />Cały serial</button>}
          <button data-f id="fav" className="round" aria-pressed={!!data?.IsFavorite} aria-label="Ulubione" title="Ulubione" onClick={() => void mark(jf.setFavorite(item.Id, !data?.IsFavorite))}><Heart fill={data?.IsFavorite ? 'currentColor' : 'none'} /></button>
          {item.Type !== 'BoxSet' && <button data-f className="round" aria-pressed={!!data?.Played} aria-label="Obejrzane" title="Obejrzane" onClick={() => void mark(jf.setPlayed(item.Id, !data?.Played))}><Check /></button>}
        </motion.div>
        {source && (
          <motion.div className="setup" data-row variants={rise}>
            <button data-f onClick={() => setPanel('version')}><Layers /><span><small>Wersja</small>{describeVersion(source).label}</span></button>
            {audio && <button data-f onClick={() => setPanel('audio')}><AudioLines /><span><small>Dźwięk</small>{describeAudio(audio).label}</span></button>}
            <button data-f onClick={() => setPanel('subtitle')}><Captions /><span><small>Napisy</small>{subtitle ? describeSubtitle(subtitle).label : 'Wyłączone'}</span></button>
          </motion.div>
        )}
        {error && <p role="alert">Coś się nie udało: {error}</p>}
      </section>
      {seasons.length > 1 && (
        <div className="seasons" data-row data-hscroll>
          {seasons.map((x) => <button key={x.Id} data-f className="chip" aria-pressed={x.Id === season} onClick={() => { openSeason(item.Id, x.Id).catch(fail) }}>{x.Name}</button>)}
        </div>
      )}
      {!similar && shelf}
      {cast && <Row jf={jf} row={cast} onOpen={openPerson} />}
      {/* Podobne wczytują się później, więc stoją na końcu i niczego nie przesuwają pod fokusem. */}
      {similar && shelf}
      <button className="round leave" tabIndex={-1} aria-label="Wróć" onClick={back}><ChevronLeft /></button>
      <Sheet title={panel ? panelTitle[panel] : ''} choices={panel && picked && choicesFor(panel, sources, picked, (p) => { setPicked(p); setPanel(undefined) })} onClose={() => setPanel(undefined)} />
    </motion.main>
  )
}
