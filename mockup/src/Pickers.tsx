import { useMemo } from 'react'
import { audioTracks, subtitleTracks, versionsFor, type Title } from './data'
import { Option, Sheet } from './Sheet'
import { parseRelease } from './smart/release'
import { describeSubtitle } from './smart/subtitles'

export type Choice = { version: string; audio: string; sub: number }
export type Panel = 'version' | 'audio' | 'subs' | null
export const subs = subtitleTracks.map(describeSubtitle)
export const choice: { current: Choice } = { current: { version: 'a', audio: 'en', sub: 3 } }

export const useVersions = (item: Title) => useMemo(() => versionsFor(item).map((v) => ({ ...v, release: parseRelease(v) })), [item])

const NOTES = {
  poprawiony: 'Plik podaje inny język. Poprawione po treści.',
  uzupełniony: 'Plik nie podaje języka. Rozpoznane po treści.',
  niesprawdzony: 'Napisy graficzne, język według pliku.',
  zgodny: undefined,
}

export function Pickers({ item, panel, setPanel, value, onChange }: { item: Title; panel: Panel; setPanel: (p: Panel) => void; value: Choice; onChange: (c: Choice) => void }) {
  const versions = useVersions(item)
  const pick = (patch: Partial<Choice>) => { onChange({ ...value, ...patch }); setPanel(null) }
  const bind = (p: Panel) => ({ open: panel === p, onOpenChange: (o: boolean) => setPanel(o ? p : null) })
  return (
    <>
      <Sheet title="Wersja" {...bind('version')}>
        {versions.map((v) => (
          <Option key={v.id} on={value.version === v.id} label={v.release.label + (v.release.guessed ? ' (prawdopodobnie)' : '')} exact={v.release.exact}
            tags={[...v.release.tags, `${v.sizeGb.toLocaleString('pl')} GB`]} note={v.note} warn={!v.direct} onPick={() => pick({ version: v.id })} />
        ))}
      </Sheet>
      <Sheet title="Dźwięk" {...bind('audio')}>
        {audioTracks.map((a) => <Option key={a.id} on={value.audio === a.id} label={a.label} exact={a.exact} onPick={() => pick({ audio: a.id })} />)}
      </Sheet>
      <Sheet title="Napisy" {...bind('subs')}>
        <Option on={value.sub < 0} label="Wyłączone" onPick={() => pick({ sub: -1 })} />
        {subs.map((s) => (
          <Option key={s.index} on={value.sub === s.index} label={s.label} exact={s.exact} note={NOTES[s.status]} warn={s.status === 'poprawiony'} onPick={() => pick({ sub: s.index })} />
        ))}
      </Sheet>
    </>
  )
}
