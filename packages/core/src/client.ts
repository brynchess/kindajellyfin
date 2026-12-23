import { cleanCue, type Cue } from './cues'
import { subtitleFormat } from './playback'
import { toSeconds, toTicks, type Item, type MediaSource, type MediaStream, type PlaybackInfo, type Segment, type Trickplay, type User, type UserConfig } from './types'

export type Device = { app: string; version: string; name: string; id: string }
export type Session = { server: string; serverName?: string; token: string; user: User }
export class ApiError extends Error {
  constructor(readonly status: number, path: string) { super(`Serwer odpowiedział ${status} na ${path}`) }
}
export type Query = Record<string, string | number | boolean | undefined>

/** Ile pracy bierze na siebie serwer: 0 nic, jeśli się da, 1 przepakowanie, 2 pełne przeliczenie. */
export type ServerHelp = 0 | 1 | 2

/** Dopuszcza adres bez protokołu i z końcowym ukośnikiem; ścieżka bazowa zostaje. */
export const normalizeServer = (raw: string) => {
  const s = raw.trim().replace(/\/+$/, '').replace(/\/web(\/.*)?$/, '')
  return /^https?:\/\//i.test(s) ? s : `http://${s}`
}

/** Kolejność prób przy łączeniu z serwerem bez wpisanego protokołu: domeny najpierw po HTTPS, lokalne IP / port 8096 po HTTP. */
export const serverCandidates = (raw: string): string[] => {
  const s = raw.trim().replace(/\/+$/, '').replace(/\/web(\/.*)?$/i, '')
  if (!s) return []
  if (/^https?:\/\//i.test(s)) return [s]
  const httpFirst = /:8096(\/|$)/i.test(s) || (/^(\d{1,3}(\.\d{1,3}){3}|localhost)(:\d+)?(\/|$)/i.test(s) && !/:(443|8920)(\/|$)/.test(s))
  return httpFirst ? [`http://${s}`, `https://${s}`] : [`https://${s}`, `http://${s}`]
}

// Tak odpowiada proxy, któremu znudziło się czekanie; sam Jellyfin pracuje wtedy dalej.
const TIRED = new Set([502, 503, 504, 524])
const PATIENCE = 15 * 60_000

// Listy bez MediaSources: opis plików wielokrotnie powiększa odpowiedź, a czyta go dopiero ekran szczegółów.
const LIST = { fields: 'Overview,Genres', imageTypeLimit: 1, enableImageTypes: 'Primary,Backdrop' }

export class Jellyfin {
  constructor(readonly server: string, readonly device: Device, readonly session?: Session) {}

  static resume(session: Session, device: Device) { return new Jellyfin(session.server, device, session) }

  /** Łączy się z serwerem (próbuje HTTPS i HTTP) i zapamiętuje docelowy adres po przekierowaniu, żeby kolejne POST-y nie wpadały w 301 → GET (405). */
  static async connect(raw: string, device: Device) {
    let lastError: unknown
    for (const candidate of serverCandidates(raw)) {
      const probe = new Jellyfin(candidate, device)
      try {
        const res = await fetch(probe.url('/System/Info/Public'), { headers: probe.headers })
        if (!res.ok) throw new ApiError(res.status, '/System/Info/Public')
        const info = JSON.parse(await res.text()) as { ServerName: string; Version: string; Id: string }
        const finalUrl = res.url && /\/System\/Info\/Public\/?(\?.*)?$/i.test(res.url)
          ? res.url.replace(/\/System\/Info\/Public\/?(\?.*)?$/i, '').replace(/\/+$/, '')
          : candidate
        return { client: new Jellyfin(finalUrl || candidate, device), info }
      } catch (e) {
        lastError = e
      }
    }
    throw lastError ?? new Error('Nieprawidłowy adres serwera')
  }

  get headers(): Record<string, string> {
    const q = (v: string) => `"${encodeURIComponent(v)}"`
    const d = this.device
    const token = this.session ? `, Token=${q(this.session.token)}` : ''
    return { Authorization: `MediaBrowser Client=${q(d.app)}, Device=${q(d.name)}, DeviceId=${q(d.id)}, Version=${q(d.version)}${token}` }
  }

  url(path: string, query: Query = {}) {
    const q = Object.entries(query).filter(([, v]) => v !== undefined).map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`).join('&')
    return this.server + path + (q ? (path.includes('?') ? '&' : '?') + q : '')
  }

  private async call<T>(method: 'GET' | 'POST' | 'DELETE', path: string, query?: Query, body?: unknown, keepalive?: boolean, signal?: AbortSignal): Promise<T> {
    const res = await fetch(this.url(path, query), {
      method,
      headers: { ...this.headers, ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
      body: body === undefined ? undefined : JSON.stringify(body),
      ...(keepalive ? { keepalive } : {}),
      ...(signal ? { signal } : {}),
    })
    if (!res.ok) throw new ApiError(res.status, path)
    const text = await res.text()
    return (text ? JSON.parse(text) : undefined) as T
  }
  private get uid() {
    if (!this.session) throw new Error('Brak zalogowanego profilu')
    return this.session.user.Id
  }
  private signedIn(r: { AccessToken: string; User: User }) {
    return new Jellyfin(this.server, this.device, { server: this.server, token: r.AccessToken, user: r.User })
  }

  // Logowanie
  info() { return this.call<{ ServerName: string; Version: string; Id: string }>('GET', '/System/Info/Public') }
  publicUsers() { return this.call<User[]>('GET', '/Users/Public') }
  async login(name: string, password: string) {
    return this.signedIn(await this.call('POST', '/Users/AuthenticateByName', {}, { Username: name, Pw: password }))
  }
  quickConnectEnabled() { return this.call<boolean>('GET', '/QuickConnect/Enabled') }
  quickConnectStart() { return this.call<{ Code: string; Secret: string }>('POST', '/QuickConnect/Initiate') }
  /** Zwraca zalogowanego klienta albo undefined, gdy kod czeka na zatwierdzenie. */
  async quickConnectFinish(secret: string) {
    const { Authenticated } = await this.call<{ Authenticated: boolean }>('GET', '/QuickConnect/Connect', { secret })
    return Authenticated ? this.signedIn(await this.call('POST', '/Users/AuthenticateWithQuickConnect', {}, { Secret: secret })) : undefined
  }

  // Biblioteka
  async views() { return (await this.call<{ Items: Item[] }>('GET', '/UserViews', { userId: this.uid })).Items }
  async resumable(limit = 16) {
    return (await this.call<{ Items: Item[] }>('GET', '/UserItems/Resume', { userId: this.uid, limit, mediaTypes: 'Video', ...LIST })).Items
  }
  async nextUp(limit = 16, seriesId?: string) {
    return (await this.call<{ Items: Item[] }>('GET', '/Shows/NextUp', { userId: this.uid, limit, seriesId, ...LIST, enableResumable: !!seriesId })).Items
  }
  latest(parentId: string, limit = 20) { return this.call<Item[]>('GET', '/Items/Latest', { userId: this.uid, parentId, limit, ...LIST }) }
  /** Ogólne zapytanie o listę; `fields` dopisuje się do domyślnych pól. */
  items(query: Query) {
    const { fields, ...rest } = query
    return this.call<{ Items: Item[]; TotalRecordCount: number }>('GET', '/Items', { userId: this.uid, ...LIST, ...rest, ...(fields ? { fields: `${LIST.fields},${fields}` } : {}) })
  }
  async genres(parentId: string) {
    return (await this.call<{ Items: Item[] }>('GET', '/Genres', { userId: this.uid, parentId, sortBy: 'SortName' })).Items.map((g) => g.Name)
  }
  setFavorite(id: string, on: boolean) { return this.call<NonNullable<Item['UserData']>>(on ? 'POST' : 'DELETE', `/UserFavoriteItems/${id}`, { userId: this.uid }) }
  setPlayed(id: string, on: boolean) { return this.call<NonNullable<Item['UserData']>>(on ? 'POST' : 'DELETE', `/UserPlayedItems/${id}`, { userId: this.uid }) }
  item(id: string) { return this.call<Item>('GET', `/Items/${id}`, { userId: this.uid }) }
  async similar(id: string, limit = 12) {
    return (await this.call<{ Items: Item[] }>('GET', `/Items/${id}/Similar`, { userId: this.uid, limit, ...LIST })).Items
  }
  async episodes(seriesId: string, seasonId?: string) {
    return (await this.call<{ Items: Item[] }>('GET', `/Shows/${seriesId}/Episodes`, { userId: this.uid, seasonId, ...LIST })).Items
  }
  async seasons(seriesId: string) { return (await this.call<{ Items: Item[] }>('GET', `/Shows/${seriesId}/Seasons`, { userId: this.uid, ...LIST })).Items }
  async inCollection(id: string) { return (await this.items({ parentId: id, sortBy: 'PremiereDate,SortName' })).Items }
  async favorites(limit = 20) {
    return (await this.items({ recursive: true, isFavorite: true, includeItemTypes: 'Movie,Series', sortBy: 'SortName', limit })).Items
  }
  image(id: string, kind: 'Primary' | 'Backdrop' | 'Logo', tag?: string, maxWidth = 1920) {
    return this.url(`/Items/${id}/Images/${kind}`, { tag, maxWidth, quality: 85 })
  }

  // Ustawienia konta
  async config() { return (await this.call<User>('GET', '/Users/Me')).Configuration ?? {} }
  /** Serwer zastępuje cały zestaw, więc najpierw czytamy bieżący, żeby nie skasować ustawień z innych klientów. */
  async saveConfig(change: UserConfig) {
    const next: UserConfig = { ...(await this.config()), ...change }
    await this.call<void>('POST', '/Users/Configuration', { userId: this.uid }, next)
    return next
  }

  // Odtwarzanie
  trickplayUrl(itemId: string, sourceId: string, t: Trickplay, sheet: number) { return this.url(`/Videos/${itemId}/Trickplay/${t.Width}/${sheet}.jpg`, { mediaSourceId: sourceId }) }
  subtitleUrl(itemId: string, sourceId: string, s: MediaStream) { return this.url(`/Videos/${itemId}/${sourceId}/Subtitles/${s.Index}/0/Stream.${subtitleFormat(s)}`) }
  async segments(id: string) { return (await this.call<{ Items: Segment[] }>('GET', `/MediaSegments/${id}`)).Items }
  playbackInfo(id: string, profile: unknown, opts: { sourceId?: string; audio?: number; subtitle?: number; startSeconds?: number; maxBitrate?: number; help?: ServerHelp } = {}) {
    const help = opts.help ?? 0
    return this.call<PlaybackInfo>('POST', `/Items/${id}/PlaybackInfo`, { userId: this.uid }, {
      UserId: this.uid, DeviceProfile: profile, MediaSourceId: opts.sourceId, AudioStreamIndex: opts.audio, SubtitleStreamIndex: opts.subtitle,
      StartTimeTicks: toTicks(opts.startSeconds ?? 0), EnableDirectPlay: help < 1, EnableDirectStream: help < 2, EnableTranscoding: true,
      MaxStreamingBitrate: opts.maxBitrate, ...(help > 1 ? { AllowVideoStreamCopy: false, AllowAudioStreamCopy: false } : {}),
    })
  }
  /** Oryginalny plik, gdy urządzenie go obsłuży; w przeciwnym razie strumień przygotowany przez serwer. */
  streamUrl(itemId: string, source: MediaSource, playSessionId: string) {
    if (source.SupportsDirectPlay) return this.url(`/Videos/${itemId}/stream`, { static: true, mediaSourceId: source.Id, playSessionId })
    return source.TranscodingUrl ? this.server + source.TranscodingUrl : undefined
  }
  report(event: 'start' | 'progress' | 'stop', s: { itemId: string; sourceId: string; playSessionId: string; seconds: number; paused?: boolean; audio?: number; subtitle?: number; direct?: boolean }) {
    const path = { start: '/Sessions/Playing', progress: '/Sessions/Playing/Progress', stop: '/Sessions/Playing/Stopped' }[event]
    return this.call<void>('POST', path, {}, {
      ItemId: s.itemId, MediaSourceId: s.sourceId, PlaySessionId: s.playSessionId, PositionTicks: toTicks(s.seconds), IsPaused: !!s.paused,
      AudioStreamIndex: s.audio, SubtitleStreamIndex: s.subtitle, CanSeek: true, PlayMethod: s.direct === false ? 'Transcode' : 'DirectPlay',
    }, event === 'stop') // zamykana karta przeglądarki ma jeszcze zdążyć zapisać postęp
  }
  /** Kończy przygotowywanie strumienia, żeby serwer nie przeliczał filmu, którego nikt nie ogląda. */
  stopEncoding(playSessionId: string) { return this.call<void>('DELETE', '/Videos/ActiveEncodings', { deviceId: this.device.id, playSessionId }, undefined, true) }
  /** Adres z tokenem, dla miejsc, w których przeglądarka nie pozwala dodać nagłówka, np. obrazków. */
  signed(url: string) { return this.session ? `${url}${url.includes('?') ? '&' : '?'}ApiKey=${encodeURIComponent(this.session.token)}` : url }
  /**
   * Pierwsza prośba o napisy z filmu każe Jellyfinowi przeczytać cały plik, co trwa nawet kilka minut. Gdy proxy po drodze
   * przerwie czekanie, prosimy ponownie: serwer nie zaczyna od nowa, tylko odpowiada po skończeniu poprzedniej pracy.
   */
  private async patiently<T>(ask: () => Promise<T>, signal?: AbortSignal): Promise<T> {
    const until = Date.now() + PATIENCE
    for (;;) {
      try { return await ask() } catch (e) {
        if (!(e instanceof ApiError) || !TIRED.has(e.status) || signal?.aborted || Date.now() > until) throw e
      }
      await new Promise((done) => setTimeout(done, 2000))
      signal?.throwIfAborted()
    }
  }
  /** Napisy tekstowe dowolnego formatu, zamienione przez serwer na listę kwestii. */
  async cues(itemId: string, sourceId: string, index: number, signal?: AbortSignal): Promise<Cue[]> {
    // „json”, a nie równoważne „js”: proxy biorą .js za plik strony i czekają na niego krócej.
    const path = `/Videos/${itemId}/${sourceId}/Subtitles/${index}/0/Stream.json`
    const r = await this.patiently(() => this.call<{ TrackEvents?: { StartPositionTicks: number; EndPositionTicks: number; Text: string }[] }>('GET', path, undefined, undefined, undefined, signal), signal)
    return (r.TrackEvents ?? []).map((e) => ({ start: toSeconds(e.StartPositionTicks), end: toSeconds(e.EndPositionTicks), ...cleanCue(e.Text) })).filter((c) => c.text).sort((a, b) => a.start - b.start)
  }
  /** Czeka, aż serwer wyciągnie napisy PGS; bierze tylko pierwszy bajt, bo resztę pobiera rysujący je moduł. */
  pgsReady(itemId: string, sourceId: string, index: number, signal?: AbortSignal): Promise<void> {
    const url = this.pgsUrl(itemId, sourceId, index)
    return this.patiently(async () => {
      const res = await fetch(url, { headers: { ...this.headers, Range: 'bytes=0-0' }, signal })
      void res.body?.cancel().catch(() => {})
      if (!res.ok) throw new ApiError(res.status, url)
    }, signal)
  }
  pgsUrl(itemId: string, sourceId: string, index: number) { return this.url(`/Videos/${itemId}/${sourceId}/Subtitles/${index}/0/Stream.pgssub`) }
}
