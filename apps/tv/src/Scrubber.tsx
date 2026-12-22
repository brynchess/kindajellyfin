import { chapterAt, toSeconds, trickplayThumb, type Chapter, type Trickplay } from '@kinda/core'
import { Image } from 'expo-image'
import { StyleSheet, Text, TVFocusGuideView, View } from 'react-native'
import { clock } from './pickers'
import { edge, ink, text, u, W } from './theme'
import { Focusable, useTone } from './ui'

const THUMB = u(400)
const BAR = W - edge * 2
type Props = {
  time: number; target?: number; duration: number; chapters: Chapter[]; trickplay?: Trickplay; sheetUrl: (sheet: number) => string; headers: Record<string, string>
  autoFocus: boolean; onFocus: () => void; onBlur: () => void; onPress: () => void
}

/** Pasek z podglądem. Strzałki przechwytuje ekran odtwarzacza, a przewodnik pilnuje, żeby nie zabrały fokusu na boki. */
export function Scrubber({ time, target, duration, chapters, trickplay, sheetUrl, headers, autoFocus, onFocus, onBlur, onPress }: Props) {
  const { glow } = useTone()
  const at = target ?? time
  const part = (s: number) => (duration ? Math.min(1, Math.max(0, s / duration)) : 0)
  const thumb = trickplay && target !== undefined ? trickplayThumb(trickplay, target) : undefined
  const zoom = thumb ? THUMB / thumb.width : 1
  const chapter = target !== undefined ? chapters[chapterAt(chapters, target)]?.Name : undefined
  return (
    <View>
      {target !== undefined && (
        <View style={[s.preview, { left: Math.max(0, Math.min(BAR - THUMB, part(at) * BAR - THUMB / 2)) }]}>
          {thumb && (
            <View style={{ width: THUMB, height: thumb.height * zoom, borderRadius: u(14), overflow: 'hidden', backgroundColor: '#000', borderWidth: u(3), borderColor: ink }}>
              <Image source={{ uri: sheetUrl(thumb.sheet), headers }} cachePolicy="memory-disk" contentFit="fill"
                style={{ position: 'absolute', width: thumb.sheetWidth * zoom, height: thumb.sheetHeight * zoom, left: -thumb.x * zoom, top: -thumb.y * zoom }} />
            </View>
          )}
          <Text style={s.time}>{clock(target)}</Text>
          {!!chapter && <Text numberOfLines={1} style={text.small}>{chapter}</Text>}
        </View>
      )}
      <TVFocusGuideView trapFocusLeft trapFocusRight>
        <Focusable autoFocus={autoFocus} scale={1} label="Pasek przewijania" onFocus={onFocus} onBlur={onBlur} onPress={onPress}>
          {(on) => (
            <View style={s.hit}>
              <View style={[s.track, on && { height: u(14), borderRadius: u(7) }]}>
                <View style={{ height: '100%', width: `${part(at) * 100}%`, backgroundColor: glow }} />
                {chapters.slice(1).map((c, i) => <View key={i} style={[s.tick, { left: `${part(toSeconds(c.StartPositionTicks)) * 100}%` }]} />)}
              </View>
              {on && <View style={[s.knob, { left: part(at) * BAR - u(14) }]} />}
            </View>
          )}
        </Focusable>
      </TVFocusGuideView>
    </View>
  )
}
const s = StyleSheet.create({
  preview: { position: 'absolute', bottom: u(56), width: THUMB, alignItems: 'center', gap: u(8) },
  hit: { height: u(36), justifyContent: 'center' },
  track: { height: u(9), borderRadius: u(5), overflow: 'hidden', backgroundColor: 'rgba(255,255,255,0.3)' },
  knob: { position: 'absolute', width: u(28), height: u(28), borderRadius: u(14), backgroundColor: ink },
  tick: { position: 'absolute', top: 0, bottom: 0, width: u(4), backgroundColor: 'rgba(0,0,0,0.6)' },
  time: { ...text.strong, fontVariant: ['tabular-nums'] },
})
