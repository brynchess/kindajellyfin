import { afterEach, describe, expect, it, vi } from 'vitest'
import { browserProfile, burned, cleanCue, cuesAt, Jellyfin } from '../src'

const device = { app: 'k', version: '1', name: 'Chrome', id: 'd1' }
const jf = new Jellyfin('https://x.pl/jf', device, { server: 'https://x.pl/jf', token: 'a b', user: { Id: 'u', Name: 'U' } })
const chrome = { video: ['h264', 'hevc', 'av1', 'vp9', 'vp8'], audio: ['aac', 'mp3', 'flac', 'opus', 'vorbis'], mkv: false, webm: true, channels: 2 }
const reply = (body: unknown) => {
  const f = vi.fn(async (_url: string, _init?: RequestInit) => ({ ok: true, status: 200, text: async () => (body === undefined ? '' : JSON.stringify(body)) }))
  vi.stubGlobal('fetch', f)
  return f
}
afterEach(() => vi.unstubAllGlobals())

describe('profil przeglądarki', () => {
  it('nie obiecuje MKV, gdy przeglądarka go nie zna', () => {
    expect(browserProfile(chrome).DirectPlayProfiles.map((p) => p.Container)).toEqual(['mp4,m4v', 'webm'])
    expect(browserProfile({ ...chrome, mkv: true }).DirectPlayProfiles.at(-1)!.Container).toBe('mkv')
  })
  it('przelicza do h264 i aac, a resztę najwyżej kopiuje', () => {
    const [hls] = browserProfile(chrome).TranscodingProfiles
    expect(hls).toMatchObject({ VideoCodec: 'h264,hevc,av1', AudioCodec: 'aac,mp3,flac,opus', MaxAudioChannels: '2' })
  })
  it('odrzuca Dolby Vision bez warstwy HDR10', () => {
    const range = browserProfile(chrome).CodecProfiles.find((p) => p.Codec === 'hevc')!.Conditions.at(-1)!.Value.split('|')
    expect(range).toContain('DOVIWithHDR10')
    expect(range).not.toContain('DOVI')
  })
  it('wtapia tylko napisy graficzne inne niż PGS', () => {
    expect(burned({ Codec: 'dvdsub', IsTextSubtitleStream: false })).toBe(true)
    expect(burned({ Codec: 'PGSSUB', IsTextSubtitleStream: false })).toBe(false)
    expect(burned({ Codec: 'subrip', IsTextSubtitleStream: true })).toBe(false)
    expect(burned(undefined)).toBe(false)
  })
})
describe('kwestie', () => {
  it('czyści znaczniki', () => {
    expect(cleanCue('{\\an8}<i>Dawno temu</i>\\Nw lesie')).toEqual({ text: 'Dawno temu\nw lesie', top: true, italic: true })
    expect(cleanCue('{\\p1}m 0 0 l 10 10{\\p0}').text).toBe('')
    expect(cleanCue('2 < 3 i 5 > 4').text).toBe('2 < 3 i 5 > 4')
  })
  it('znajduje także długą kwestię pod krótszymi i nie powtarza kopii', () => {
    const c = (start: number, end: number, text: string) => ({ start, end, text })
    const list = [c(0, 100, 'szyld'), c(5, 6, 'a'), c(10, 12, 'b'), c(10, 12, 'b')]
    expect(cuesAt(list, 11).map((x) => x.text)).toEqual(['szyld', 'b'])
    expect(cuesAt(list, 12).map((x) => x.text)).toEqual(['szyld'])
    expect(cuesAt([], 1)).toEqual([])
  })
  it('czyta odpowiedź serwera', async () => {
    const f = reply({ TrackEvents: [{ StartPositionTicks: 2e7, EndPositionTicks: 3e7, Text: 'Druga' }, { StartPositionTicks: 0, EndPositionTicks: 1e7, Text: 'Pierwsza' }] })
    expect(await jf.cues('i', 's', 3)).toEqual([{ start: 0, end: 1, text: 'Pierwsza' }, { start: 2, end: 3, text: 'Druga' }])
    expect(f.mock.calls[0]![0]).toBe('https://x.pl/jf/Videos/i/s/Subtitles/3/0/Stream.json')
  })
})
describe('pomoc serwera', () => {
  it('kolejne próby zabraniają odtwarzania wprost, potem kopiowania', async () => {
    const f = reply({ PlaySessionId: 'p', MediaSources: [] })
    const body = async (help: 0 | 1 | 2) => { await jf.playbackInfo('i', {}, { help, maxBitrate: 5e6 }); return JSON.parse(String(f.mock.calls.at(-1)![1]!.body)) as Record<string, unknown> }
    expect(await body(0)).toMatchObject({ EnableDirectPlay: true, EnableDirectStream: true, MaxStreamingBitrate: 5e6 })
    expect(await body(1)).toMatchObject({ EnableDirectPlay: false, EnableDirectStream: true })
    expect(await body(2)).toMatchObject({ EnableDirectStream: false, AllowVideoStreamCopy: false })
  })
  it('kończy strumień i podpisuje adresy', async () => {
    const f = reply(undefined)
    await jf.stopEncoding('p1')
    expect(f.mock.calls[0]![0]).toBe('https://x.pl/jf/Videos/ActiveEncodings?deviceId=d1&playSessionId=p1')
    expect(f.mock.calls[0]![1]).toMatchObject({ method: 'DELETE', keepalive: true })
    expect(jf.signed('/a?x=1')).toBe('/a?x=1&ApiKey=a%20b')
  })
})

describe('napisy, na które trzeba poczekać', () => {
  const answers = (...statuses: number[]) => {
    const f = vi.fn(async (_url: string, _init?: RequestInit) => {
      const status = statuses.length > 1 ? statuses.shift()! : statuses[0]!
      return { ok: status < 300, status, text: async () => '{"TrackEvents":[{"StartPositionTicks":0,"EndPositionTicks":10000000,"Text":"A"}]}' }
    })
    vi.stubGlobal('fetch', f)
    vi.useFakeTimers()
    return f
  }
  afterEach(() => { vi.useRealTimers() })

  it('prosi ponownie, gdy proxy przerwie czekanie', async () => {
    const f = answers(504, 504, 200)
    const cues = jf.cues('i', 's', 3)
    await vi.advanceTimersByTimeAsync(5000)
    expect(await cues).toEqual([{ start: 0, end: 1, text: 'A' }])
    expect(f).toHaveBeenCalledTimes(3)
    expect(f.mock.calls[0]![0]).toContain('/Stream.json')
  })
  it('tak samo czeka na PGS', async () => {
    const f = answers(504, 206)
    const ready = jf.pgsReady('i', 's', 3)
    await vi.advanceTimersByTimeAsync(3000)
    await ready
    expect(f).toHaveBeenCalledTimes(2)
  })
  it('nie ponawia prawdziwego błędu', async () => {
    const f = answers(500)
    await expect(jf.cues('i', 's', 3)).rejects.toThrow('500')
    expect(f).toHaveBeenCalledTimes(1)
  })
  it('przestaje po zmianie napisów', async () => {
    const f = answers(504)
    const stop = new AbortController()
    const cues = expect(jf.cues('i', 's', 3, stop.signal)).rejects.toThrow()
    await vi.advanceTimersByTimeAsync(1000)
    stop.abort()
    await vi.advanceTimersByTimeAsync(10_000)
    await cues
    expect(f).toHaveBeenCalledTimes(1)
  })
})
