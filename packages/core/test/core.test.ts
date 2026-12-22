import { describe, expect, it } from 'vitest'
import { activeSegment, Browser, carryTracks, chapterAt, defaultSettings, playable, qualitiesOf, readSettings, readShelfLink, shelfFor, trickplayFor, trickplayThumb, defaultSegmentPrefs, defaultTone, describeAudio, describeSubtitle, describeVersion, embeddedPosition, Jellyfin, normalizeServer, parseRelease, serverCandidates, toneFromBlurhash, toTicks, type MediaStream, type Segment } from '../src'

const sub = (Index: number, x: Partial<MediaStream> = {}): MediaStream => ({ Index, Type: 'Subtitle', IsTextSubtitleStream: true, ...x })
const seg = (Type: Segment['Type'], a: number, b: number): Segment => ({ Type, StartTicks: toTicks(a), EndTicks: toTicks(b) })

describe('adres i nagłówki', () => {
  it.each([['tv.dom:8096/', 'http://tv.dom:8096'], ['https://x.pl/jf/', 'https://x.pl/jf'], ['https://x.pl/web/index.html#/home', 'https://x.pl']])('%s', (a, b) => expect(normalizeServer(a)).toBe(b))
  it('dobiera kolejność HTTPS/HTTP dla adresu bez protokołu', () => {
    expect(serverCandidates('jelly.jawba.xyz')).toEqual(['https://jelly.jawba.xyz', 'http://jelly.jawba.xyz'])
    expect(serverCandidates('192.168.0.10:8096/')).toEqual(['http://192.168.0.10:8096', 'https://192.168.0.10:8096'])
    expect(serverCandidates('http://jelly.jawba.xyz/')).toEqual(['http://jelly.jawba.xyz'])
  })
  it('connect zapamiętuje docelowy adres po przekierowaniu 301', async () => {
    const orig = globalThis.fetch
    globalThis.fetch = (async () => ({
      ok: true, status: 200, url: 'https://jelly.jawba.xyz/System/Info/Public',
      text: async () => JSON.stringify({ ServerName: 'Dom', Version: '12.4', Id: '1' }),
    })) as unknown as typeof fetch
    try {
      const { client, info } = await Jellyfin.connect('http://jelly.jawba.xyz', { app: 'k', version: '1', name: 'TV', id: '1' })
      expect(client.server).toBe('https://jelly.jawba.xyz')
      expect(info.ServerName).toBe('Dom')
    } finally { globalThis.fetch = orig }
  })
  it('koduje polskie znaki w nazwie urządzenia', () => {
    const c = new Jellyfin('http://x', { app: 'k', version: '1', name: 'Salon żółty', id: '1' })
    expect(c.headers.Authorization).toMatch(/^[\x20-\x7e]+$/)
  })
})
describe('segmenty', () => {
  const list = [seg('Recap', 0, 20), seg('Intro', 30, 90), seg('Commercial', 200, 260), seg('Preview', 300, 301)]
  it('pokazuje czołówkę tylko w jej czasie', () => {
    expect(activeSegment(list, 29)).toBeUndefined()
    expect(activeSegment(list, 60)).toMatchObject({ type: 'Intro', action: 'ask', progress: 0.5 })
    expect(activeSegment(list, 90)).toBeUndefined()
  })
  it('pomija sam, gdy tak ustawiono', () => expect(activeSegment(list, 210)?.action).toBe('skip'))
  it('ignoruje wyłączone i za krótkie', () => {
    expect(activeSegment(list, 60, { ...defaultSegmentPrefs, Intro: 'ignore' })).toBeUndefined()
    expect(activeSegment(list, 300)).toBeUndefined()
  })
})
describe('ścieżki', () => {
  it('opisuje napisy po polsku', () => {
    expect(describeSubtitle(sub(3, { Language: 'pol', DisplayTitle: 'Polish - SUBRIP' }))).toMatchObject({ label: 'Polskie', exact: 'Polish - SUBRIP', corrected: false })
    expect(describeSubtitle(sub(3, { Language: 'eng', IsHearingImpaired: true })).label).toBe('Angielskie, dla niesłyszących')
    expect(describeSubtitle(sub(3, { Language: 'pl-PL', IsForced: true })).label).toBe('Polskie, tylko obce dialogi')
    expect(describeSubtitle(sub(3)).label).toBe('Nieznany język')
  })
  it('wykryty język wygrywa z opisem pliku', () => expect(describeSubtitle(sub(3, { Language: 'pol' }), 'en')).toMatchObject({ label: 'Angielskie', corrected: true }))
  it('ten sam język w innym zapisie to nie poprawka', () => expect(describeSubtitle(sub(3, { Language: 'ger' }), 'de').corrected).toBe(false))
  it('rozpoznaje lektora', () => expect(describeAudio({ Index: 1, Type: 'Audio', Language: 'pol', Title: 'Lektor PL' }).label).toBe('Polski, lektor'))
  it('przelicza numer na pozycję w pliku', () => {
    const s: MediaStream[] = [{ Index: 0, Type: 'Video' }, { Index: 1, Type: 'Audio' }, sub(2), sub(3), sub(4, { IsExternal: true })]
    expect([2, 3, 4, 9].map((i) => embeddedPosition(s, i))).toEqual([0, 1, undefined, undefined])
  })
})
describe('wersje', () => {
  it('czyta nazwę pliku, HDR i Atmos ze strumieni', () => expect(describeVersion({
    Id: 'a', Path: '/filmy/F (2019)/F.2019.2160p.BluRay.REMUX.mkv',
    MediaStreams: [{ Index: 0, Type: 'Video', Height: 1600, VideoRangeType: 'DOVIWithHDR10' }, { Index: 1, Type: 'Audio', Profile: 'Dolby TrueHD + Dolby Atmos' }],
  })).toMatchObject({ source: 'Remux', tags: ['Dolby Vision', 'Atmos'] }))
  it('nie bierze tytułu za źródło', () => expect(parseRelease({ name: 'Madame.Web.2024.1080p.BluRay.mkv' }).label).toBe('1080p Blu-ray'))
  it.each([[3840, 1600, '4K'], [1920, 800, '1080p'], [1440, 1080, '1080p'], [1280, 536, '720p'], [720, 576, 'SD']])('kadr %ix%i to %s', (Width, Height, want) =>
    expect(describeVersion({ Id: 'a', Path: 'f.mkv', MediaStreams: [{ Index: 0, Type: 'Video', Width, Height }] }).label).toBe(want))
})
describe('barwa', () => {
  it('daje ciemne tło i jasny akcent', () => {
    const t = toneFromBlurhash('LEHV6nWB2yk8pyo0adR*.7kCMdnj')
    expect(t.base).toMatch(/^#[0-3][0-9a-f][0-3][0-9a-f][0-3][0-9a-f]$/)
    expect(t).not.toEqual(defaultTone)
  })
  it('znosi braki', () => expect([toneFromBlurhash(), toneFromBlurhash('""""""""')]).toEqual([defaultTone, defaultTone]))
})
describe('przeglądanie', () => {
  const video = (VideoRangeType: string): MediaStream => ({ Index: 0, Type: 'Video', VideoRangeType })
  it.each([
    ['DOVIWithHDR10', ['dv', 'hdr']], ['DOVIWithELHDR10Plus', ['dv', 'hdr10plus', 'hdr']], ['DOVIWithSDR', ['dv']], ['DOVIInvalid', []], ['HDR10', ['hdr']], ['HLG', ['hdr']], ['SDR', []],
  ])('%s', (range, want) => expect([...qualitiesOf({ Id: 'a', MediaStreams: [video(range)] })]).toEqual(want))
  it('rozpoznaje dźwięk i napisy z pliku', () => expect([...qualitiesOf({ Id: 'a', MediaStreams: [
    { Index: 1, Type: 'Audio', Codec: 'truehd', Profile: 'Dolby TrueHD + Dolby Atmos' }, sub(2, { Codec: 'PGSSUB' }), sub(3, { Codec: 'ass', IsExternal: true }),
  ] })]).toEqual(['atmos', 'truehd', 'pgs']))

  type Q = Record<string, unknown>
  const fake = (answer: (q: Q) => unknown[], total: number) => {
    const calls: Q[] = []
    return { calls, jf: { items: async (q: Q) => { calls.push(q); return { Items: answer(q), TotalRecordCount: total } } } as unknown as Jellyfin }
  }
  const file = (range: string) => [{ Id: 's', MediaStreams: [video('SDR')] }, { Id: 't', MediaStreams: [video(range)] }]
  it('znajduje Dolby Vision także w drugiej wersji i idzie do końca', async () => {
    const all = [0, 1, 2, 3, 4].map((n) => ({ Id: `f${n}`, Name: '', Type: 'Movie', MediaSources: file(n % 2 ? 'DOVI' : 'HDR10') }))
    const { jf, calls } = fake((q) => all.slice(q.startIndex as number, (q.startIndex as number) + (q.limit as number)), 5)
    const b = new Browser(jf, { view: { Id: 'v', CollectionType: 'movies' }, quality: 'dv' }, 2)
    const got = []
    while (!b.done) got.push(...(await b.next()))
    expect(got.map((i) => i.Id)).toEqual(['f1', 'f3'])
    expect(got[0]).not.toHaveProperty('MediaSources')
    expect([b.seen, b.total, calls.length]).toEqual([5, 5, 3])
  })
  it('serial pokazuje raz, choć pasuje kilka sezonów', async () => {
    const { jf } = fake((q) => (q.ids ? String(q.ids).split(',').map((Id) => ({ Id })) : q.startIndex as number < 4 ? [1, 2].map((n) => ({ Id: `e${q.startIndex}${n}`, SeriesId: 'S', MediaSources: file('DOVI') })) : []), 4)
    const b = new Browser(jf, { view: { Id: 'v', CollectionType: 'tvshows' }, quality: 'dv' }, 2)
    const got = []
    while (!b.done) got.push(...(await b.next()))
    expect(got.map((i) => i.Id)).toEqual(['S'])
  })
  it('po błędzie ponawia tę samą stronę', async () => {
    let fail = true
    const { jf, calls } = fake(() => { if (fail) { fail = false; throw new Error('sieć') } return [{ Id: 'a' }] }, 1)
    const b = new Browser(jf, {})
    await expect(b.next()).rejects.toThrow('sieć')
    expect((await b.next()).length).toBe(1)
    expect(calls.map((c) => c.startIndex)).toEqual([0, 0])
  })
})
describe('odtwarzanie', () => {
  const t = { Width: 320, Height: 180, TileWidth: 10, TileHeight: 10, ThumbnailCount: 250, Interval: 10_000 }
  it.each([[0, 0, 0, 0], [115, 0, 320, 180], [1005, 1, 0, 0], [99_999, 2, 2880, 720]])('miniatura w %i s', (s, sheet, x, y) => expect(trickplayThumb(t, s)).toMatchObject({ sheet, x, y }))
  it('bierze miniatury właściwej wersji', () => {
    const item = { Id: 'a', Name: '', Type: 'Movie', Trickplay: { v: { 640: { ...t, Width: 640 }, 320: t } } }
    expect(trickplayFor(item, 'v')?.Width).toBe(320)
    expect(trickplayFor(item, 'inna')).toBeUndefined()
  })
  it('znajduje rozdział', () => {
    const c = [0, 60, 120].map((s) => ({ StartPositionTicks: toTicks(s) }))
    expect([chapterAt(c, 59), chapterAt(c, 60), chapterAt([], 5)]).toEqual([0, 1, -1])
  })
  const audio = (Index: number, Language: string, Title?: string): MediaStream => ({ Index, Type: 'Audio', Language, Title })
  it('przenosi wybór ścieżek na następny odcinek', () => {
    const a = { Id: 'a', MediaStreams: [audio(1, 'eng'), audio(2, 'pol', 'Lektor'), sub(3, { Language: 'pol' })] }
    const b = { Id: 'b', DefaultAudioStreamIndex: 1, DefaultSubtitleStreamIndex: 4, MediaStreams: [audio(1, 'eng'), audio(2, 'pol', 'Dubbing'), audio(3, 'pol', 'Lektor PL'), sub(4, { Language: 'eng' }), sub(5, { Language: 'pol', IsForced: true }), sub(6, { Language: 'pl' })] }
    expect(carryTracks(a, { audio: 2, subtitle: 3 }, b)).toEqual({ audio: 3, subtitle: 6 })
    expect(carryTracks(a, { audio: 1, subtitle: -1 }, b)).toEqual({ audio: 1, subtitle: -1 })
    expect(carryTracks(b, { audio: 3, subtitle: 5 }, { ...a, DefaultAudioStreamIndex: 1 })).toEqual({ audio: 2, subtitle: undefined })
  })
  it('pomija graficzne napisy z osobnego pliku', () => expect([sub(1, { IsExternal: true }), sub(2, { IsExternal: true, IsTextSubtitleStream: false }), sub(3, { IsTextSubtitleStream: false })].map(playable)).toEqual([true, false, true]))
  it('uzupełnia stare i uszkodzone ustawienia', () => {
    expect(readSettings('{"segments":{"Intro":"skip"}}')).toEqual({ ...defaultSettings, segments: { ...defaultSettings.segments, Intro: 'skip' } })
    expect([readSettings('zepsute'), readSettings('null'), readSettings()]).toEqual([defaultSettings, defaultSettings, defaultSettings])
  })
})

describe('ekran główny telewizora', () => {
  const jf = Jellyfin.resume({ server: 'https://x.pl/jf', token: 't', user: { Id: 'u', Name: 'Ala' } }, { app: 'k', version: '1', name: 'TV', id: '1' })
  it('zapisuje gotowe zapytania z tokenem w nagłówku, nie w adresie', () => {
    const shelf = shelfFor(jf, 'u.x', 'carousel')!
    expect(shelf.sections.flatMap((s) => s.urls)).toHaveLength(3)
    expect(shelf.sections[0]!.urls[0]).toMatch(/^https:\/\/x\.pl\/jf\/UserItems\/Resume\?userId=u&limit=10/)
    expect(shelf.headers.Authorization).toContain('Token="t"')
    expect(JSON.stringify(shelf.sections)).not.toContain('oken')
  })
  it('wyłączony nie zostawia danych', () => expect(shelfFor(jf, 'u.x', 'off')).toBeUndefined())
  it('czyta link do filmu', () => {
    expect(readShelfLink('kindajellyfin://play?item=abc&profile=u.https___x.pl')).toEqual({ play: true, item: 'abc', profile: 'u.https___x.pl' })
    expect(readShelfLink('kindajellyfin://open?item=abc&profile=u')?.play).toBe(false)
    expect(readShelfLink('kindajellyfin://open?item=abc')).toBeUndefined()
    expect(readShelfLink(null)).toBeUndefined()
  })
  it('stare ustawienia dostają duże kadry', () => expect(readSettings('{"step":15}').shelf).toBe('carousel'))
})
