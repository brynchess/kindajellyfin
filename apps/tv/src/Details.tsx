import { describeAudio, describeSubtitle, describeVersion, toSeconds, type Item, type Jellyfin } from '@kinda/core'
import { useEffect, useState } from 'react'
import { BackHandler, ScrollView, StyleSheet, Text, View } from 'react-native'
import type { Art } from './App'
import { artOf, facts, heading } from './media'
import { choicesFor, defaults, panelTitle, type Panel, type Picked } from './pickers'
import type { PlayRequest } from './PlayerScreen'
import { Row, type RowData } from './Row'
import { Sheet } from './Sheet'
import { edge, H, text, u } from './theme'
import { Button, Message, Rise } from './ui'

type Props = { jf: Jellyfin; id: string; setArt: (a: Art) => void; onOpen: (id: string) => void; onPlay: (p: PlayRequest) => void }

export function Details({ jf, id, setArt, onOpen, onPlay }: Props) {
  const [item, setItem] = useState<Item>()
  const [more, setMore] = useState<RowData>()
  const [picked, setPicked] = useState<Picked>()
  const [panel, setPanel] = useState<Panel>()
  const [error, setError] = useState('')

  const load = async () => {
    setError('')
    try {
      const i = await jf.item(id)
      setItem(i)
      setArt(artOf(jf, i))
      if (i.MediaSources?.[0]) setPicked(defaults(i.MediaSources[0]))
      const series = i.Type === 'Series' ? i.Id : i.SeriesId
      const items = series ? await jf.episodes(series, i.SeasonId) : await jf.similar(id)
      setMore({ key: 'more', name: series ? 'Odcinki' : 'Podobne', wide: !!series, items })
    } catch (e) { setError(e instanceof Error ? e.message : String(e)) }
  }
  useEffect(() => { void load() }, [id])
  useEffect(() => {
    if (!panel) return
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { setPanel(undefined); return true })
    return () => sub.remove()
  }, [panel])

  if (error && !item) return <Message title="Nie udało się wczytać tytułu" detail={error} action="Spróbuj ponownie" onPress={load} />
  if (!item) return null
  const sources = item.MediaSources ?? []
  const source = sources.find((s) => s.Id === picked?.sourceId)
  const stream = (n?: number) => source?.MediaStreams?.find((s) => s.Index === n)
  const audio = stream(picked?.audio), subtitle = stream(picked?.subtitle)
  const position = toSeconds(item.UserData?.PlaybackPositionTicks)
  const play = (startSeconds: number) => picked && onPlay({ item, picked, startSeconds, queue: more?.name === 'Odcinki' ? more.items : [] })

  return (
    <View style={{ flex: 1 }}>
      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={s.lead}>
          <Rise><Text numberOfLines={2} style={text.hero}>{heading(item)}</Text></Rise>
          <Rise delay={50}><Text style={text.strong}>{facts(item).join('   ')}</Text></Rise>
          <Rise delay={100}><Text numberOfLines={5} style={[text.body, { maxWidth: u(950) }]}>{item.Overview}</Text></Rise>
          {source && (
            <Rise delay={150} style={{ gap: u(26) }}>
              <View style={s.row}>
                <Button autoFocus title={position > 0 ? 'Wznów' : 'Odtwórz'} onPress={() => play(position)} />
                {position > 0 && <Button title="Od początku" onPress={() => play(0)} />}
              </View>
              <View style={s.row}>
                <Button detail="Wersja" title={describeVersion(source).label} onPress={() => setPanel('version')} />
                {audio && <Button detail="Dźwięk" title={describeAudio(audio).label} onPress={() => setPanel('audio')} />}
                <Button detail="Napisy" title={subtitle ? describeSubtitle(subtitle).label : 'Wyłączone'} onPress={() => setPanel('subtitle')} />
              </View>
            </Rise>
          )}
        </View>
        {!!more?.items.length && <Row jf={jf} row={more} first={!source} onFocus={() => {}} onOpen={(i) => onOpen(i.Id)} />}
        <View style={{ height: u(80) }} />
      </ScrollView>
      {panel && picked && <Sheet title={panelTitle[panel]} choices={choicesFor(panel, sources, picked, (p) => { setPicked(p); setPanel(undefined) })} />}
    </View>
  )
}
const s = StyleSheet.create({
  lead: { minHeight: H * 0.82, justifyContent: 'flex-end', gap: u(24), paddingHorizontal: edge, paddingBottom: u(44), paddingTop: u(120) },
  row: { flexDirection: 'row', gap: u(22) },
})
