import { describeAudio, describeSubtitle, describeVersion, toSeconds, type Item, type Jellyfin } from '@kinda/core'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { BackHandler, ScrollView, StyleSheet, Text, TVFocusGuideView, View } from 'react-native'
import type { Art } from './App'
import { AudioLines, Back, Captions, Check, Heart, Layers, Play, Tv } from './icons'
import { artOf, episodeLabel, facts, heading } from './media'
import { choicesFor, defaults, panelTitle, type Panel, type Picked } from './pickers'
import type { PlayRequest } from './PlayerScreen'
import { Row, type RowData } from './Row'
import { Sheet } from './Sheet'
import { edge, H, text, u } from './theme'
import { Button, Message, Meta, Rise, Round, type FocusTarget } from './ui'

type Props = { jf: Jellyfin; id: string; setArt: (a: Art) => void; onOpen: (id: string) => void; onPerson: (p: Item) => void; onPlay: (p: PlayRequest) => void }
const share = (i: Item) => (i.UserData?.PlaybackPositionTicks ? (i.UserData.PlayedPercentage ?? 0) / 100 : undefined)
const message = (e: unknown) => (e instanceof Error ? e.message : String(e))

export function Details({ jf, id, setArt, onOpen, onPerson, onPlay }: Props) {
  const [item, setItem] = useState<Item>()
  const [more, setMore] = useState<RowData>()
  const [seasons, setSeasons] = useState<Item[]>([])
  const [season, setSeason] = useState<string>()
  const [upNext, setUpNext] = useState<Item>()
  const [picked, setPicked] = useState<Picked>()
  const [panel, setPanel] = useState<Panel>()
  const [error, setError] = useState('')
  const wanted = useRef<string>(undefined)
  const focused = useRef<FocusTarget>(null)
  const remember = useCallback((t: FocusTarget) => { focused.current = t }, [])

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
      const i = await jf.item(id)
      setItem(i)
      setArt(artOf(jf, i))
      if (i.MediaSources?.[0]) setPicked(defaults(i.MediaSources[0]))
      if (i.Type === 'Series') {
        const [list, [next]] = await Promise.all([jf.seasons(i.Id), jf.nextUp(1, i.Id)])
        setSeasons(list); setUpNext(next)
        await openSeason(i.Id, next?.SeasonId ?? (list.find((s) => s.IndexNumber !== 0) ?? list[0])?.Id)
      } else if (i.SeriesId) await openSeason(i.SeriesId, i.SeasonId)
      else if (i.Type === 'BoxSet') setMore({ key: 'set', name: 'W kolekcji', wide: false, items: await jf.inCollection(i.Id) })
      else setMore({ key: 'similar', name: 'Podobne', wide: false, items: await jf.similar(id) })
    } catch (e) { setError(message(e)) }
  }
  useEffect(() => { void load() }, [id])
  const closePanel = () => { setPanel(undefined); setTimeout(() => focused.current?.requestTVFocus(), 60) }
  useEffect(() => {
    if (!panel) return
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { closePanel(); return true })
    return () => sub.remove()
  }, [panel])

  const open = useCallback((i: Item) => onOpen(i.Id), [onOpen])
  const cast = useMemo<RowData | undefined>(() => {
    const seen = new Set<string>()
    const people = (item?.People ?? []).filter((p) => !seen.has(p.Id) && seen.add(p.Id)).slice(0, 24)
    return people.length ? { key: 'cast', name: 'Obsada i twórcy', wide: false, caption: true, items: people.map((p) => ({ Id: p.Id, Name: p.Name, Type: 'Person', ImageTags: p.PrimaryImageTag ? { Primary: p.PrimaryImageTag } : undefined })) } : undefined
  }, [item?.People])

  if (error && !item) return <Message title="Nie udało się wczytać tytułu" detail={error} action="Spróbuj ponownie" onPress={load} />
  if (!item) return null
  const sources = item.MediaSources ?? []
  const source = sources.find((s) => s.Id === picked?.sourceId)
  const stream = (n?: number) => source?.MediaStreams?.find((s) => s.Index === n)
  const audio = stream(picked?.audio), subtitle = stream(picked?.subtitle)
  const position = toSeconds(item.UserData?.PlaybackPositionTicks)
  const dv = source?.MediaStreams?.find((s) => s.Type === 'Video')?.DvProfile
  const tags = source ? describeVersion(source).tags.map((t) => (t === 'Dolby Vision' && dv ? `${t} (profil ${dv})` : t)) : []
  const rating = item.CommunityRating ? `ocena ${item.CommunityRating.toLocaleString('pl', { maximumFractionDigits: 1 })}` : undefined
  const data = item.UserData
  const queue = more?.wide ? more.items : []
  const mark = async (change: Promise<Item['UserData']>) => {
    try { const UserData = await change; setItem((i) => i && { ...i, UserData }); setError('') } catch (e) { setError(message(e)) }
  }
  const play = (startSeconds: number) => picked && onPlay({ item, picked, startSeconds, queue })
  const playNext = async () => {
    try {
      const full = await jf.item(upNext!.Id)
      const first = full.MediaSources?.[0]
      if (first) onPlay({ item: full, picked: defaults(first), startSeconds: toSeconds(full.UserData?.PlaybackPositionTicks), queue })
      else setError('Ten odcinek nie ma pliku.')
    } catch (e) { setError(message(e)) }
  }

  return (
    <View style={{ flex: 1 }}>
      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={s.lead}>
          <Rise><Text numberOfLines={2} style={[heading(item).length > 18 ? text.hero : text.giant, { maxWidth: u(1250) }]}>{heading(item)}</Text></Rise>
          <Rise delay={50}><Meta facts={[...new Set([...facts(item), item.OfficialRating, rating, ...tags])].filter((x): x is string => !!x)} /></Rise>
          <Rise delay={100}><Text numberOfLines={4} style={[text.body, { maxWidth: u(780) }]}>{item.Overview}</Text></Rise>
          {/* Prowadnice na całą szerokość: z karty po prawej „góra” też trafia w przyciski, które stoją po lewej. */}
          <Rise delay={150}><TVFocusGuideView autoFocus style={s.row}>
            {upNext && <Button autoFocus icon={Play} filled title={`${upNext.UserData?.PlaybackPositionTicks ? 'Wznów' : 'Oglądaj'} ${episodeLabel(upNext) ?? upNext.Name}`} progress={share(upNext)} onPress={playNext} />}
            {source && <Button autoFocus icon={Play} filled title={position > 0 ? 'Wznów' : 'Odtwórz'} progress={share(item)} onPress={() => play(position)} />}
            {source && position > 0 && <Button icon={Back} title="Od początku" onPress={() => play(0)} />}
            {source && item.SeriesId && <Button icon={Tv} title="Cały serial" onPress={() => onOpen(item.SeriesId!)} />}
            <Round icon={Heart} label="Ulubione" active={data?.IsFavorite} filled={data?.IsFavorite} onPress={() => void mark(jf.setFavorite(item.Id, !data?.IsFavorite))} />
            {item.Type !== 'BoxSet' && <Round icon={Check} label="Obejrzane" active={data?.Played} onPress={() => void mark(jf.setPlayed(item.Id, !data?.Played))} />}
          </TVFocusGuideView></Rise>
          {source && (
            <Rise delay={200}><TVFocusGuideView autoFocus style={s.setup}>
              <Button icon={Layers} detail="Wersja" title={describeVersion(source).label} onTarget={remember} onPress={() => setPanel('version')} />
              {audio && <Button icon={AudioLines} detail="Dźwięk" title={describeAudio(audio).label} onTarget={remember} onPress={() => setPanel('audio')} />}
              <Button icon={Captions} detail="Napisy" title={subtitle ? describeSubtitle(subtitle).label : 'Wyłączone'} onTarget={remember} onPress={() => setPanel('subtitle')} />
            </TVFocusGuideView></Rise>
          )}
          {!!error && <Text style={text.small}>Coś się nie udało: {error}</Text>}
        </View>
        {seasons.length > 1 && (
          <TVFocusGuideView autoFocus style={{ paddingBottom: u(30) }}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ overflow: 'visible' }} contentContainerStyle={s.seasons}>
              {seasons.map((x) => <Button key={x.Id} kind="chip" title={x.Name} selected={x.Id === season} onPress={() => { openSeason(item.Id, x.Id).catch((e) => setError(message(e))) }} />)}
            </ScrollView>
          </TVFocusGuideView>
        )}
        {!!more?.items.length && more.key !== 'similar' && <Row key={more.key} jf={jf} row={more} first={!source && !upNext && seasons.length < 2} onOpen={open} />}
        {cast && <Row jf={jf} row={cast} onOpen={onPerson} />}
        {/* Podobne wczytują się później, więc stoją na końcu i niczego nie przesuwają pod fokusem. */}
        {!!more?.items.length && more.key === 'similar' && <Row jf={jf} row={more} onOpen={open} />}
        <View style={{ height: u(80) }} />
      </ScrollView>
      {panel && picked && <Sheet title={panelTitle[panel]} choices={choicesFor(panel, sources, picked, (p) => { setPicked(p); closePanel() })} />}
    </View>
  )
}
const s = StyleSheet.create({
  lead: { minHeight: H * 0.82, justifyContent: 'flex-end', gap: u(20), paddingHorizontal: edge, paddingBottom: u(40), paddingTop: u(120) },
  row: { flexDirection: 'row', alignItems: 'center', gap: u(19), marginTop: u(14) },
  setup: { flexDirection: 'row', gap: u(15) },
  seasons: { paddingHorizontal: edge, paddingVertical: u(10), gap: u(18) },
})
