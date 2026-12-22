/** Sprawdza klienta na prawdziwym serwerze; domyślnie na publicznym demo Jellyfina. Zmienne: JELLYFIN_URL, JELLYFIN_USER, JELLYFIN_PASSWORD. */
import { beforeAll, expect, it } from 'vitest'
import { Browser, describeVersion, Jellyfin, nativePlayerProfile, toneFromBlurhash, trickplayFor, type Item } from '../src'

declare const process: { env: Record<string, string | undefined> }
const { JELLYFIN_URL = 'https://demo.jellyfin.org/stable', JELLYFIN_USER = 'demo', JELLYFIN_PASSWORD = '' } = process.env
const guest = new Jellyfin(JELLYFIN_URL, { app: 'kindajellyfin', version: '0.1.0', name: 'Test żółty', id: 'kinda-live-test' })
let jf: Jellyfin
let movie: Item

beforeAll(async () => {
  jf = await guest.login(JELLYFIN_USER, JELLYFIN_PASSWORD)
  const views = await jf.views()
  const movies = views.find((v) => v.CollectionType === 'movies')!
  movie = (await jf.latest(movies.Id))[0]!
}, 30_000)

it('czyta dane serwera i profile', async () => {
  expect((await guest.info()).Version).toMatch(/^\d+\.\d+/)
  expect(Array.isArray(await guest.publicUsers())).toBe(true)
}, 20_000)
it('odrzuca złe hasło', async () => { await expect(guest.login('nie-ma-takiego', 'x')).rejects.toMatchObject({ status: 401 }) }, 20_000)
it('Quick Connect wydaje kod i czeka', async () => {
  if (!(await guest.quickConnectEnabled())) return
  const { Code, Secret } = await guest.quickConnectStart()
  expect(Code).toMatch(/^\d{6}$/)
  expect(await guest.quickConnectFinish(Secret)).toBeUndefined()
}, 20_000)
it('pobiera rzędy strony głównej', async () => {
  const [a, b] = await Promise.all([jf.resumable(), jf.nextUp()])
  expect([Array.isArray(a), Array.isArray(b)]).toEqual([true, true])
}, 20_000)
it('daje film z opisem wersji, barwą i segmentami', async () => {
  const full = await jf.item(movie.Id)
  expect(describeVersion(full.MediaSources![0]!).label).not.toBe('')
  const tag = full.BackdropImageTags?.[0] ?? full.ImageTags!.Primary!
  const kind = full.BackdropImageTags?.[0] ? 'Backdrop' : 'Primary'
  expect(full.ImageBlurHashes?.[kind]?.[tag]).toBeTruthy()
  expect(toneFromBlurhash(full.ImageBlurHashes?.[kind]?.[tag]).glow).toMatch(/^#[0-9a-f]{6}$/)
  expect((await fetch(jf.image(full.Id, kind, tag, 320))).headers.get('content-type')).toMatch(/^image\//)
  expect(Array.isArray(await jf.segments(full.Id))).toBe(true)
}, 20_000)
it('serwer oddaje oryginalny plik z przewijaniem i zapisuje pozycję', async () => {
  const info = await jf.playbackInfo(movie.Id, nativePlayerProfile)
  const source = info.MediaSources[0]!
  expect(source.SupportsDirectPlay).toBe(true)
  const res = await fetch(jf.streamUrl(movie.Id, source, info.PlaySessionId)!, { headers: { ...jf.headers, Range: 'bytes=1000-1999' } })
  expect([res.status, (await res.arrayBuffer()).byteLength]).toEqual([206, 1000])
  const s = { itemId: movie.Id, sourceId: source.Id, playSessionId: info.PlaySessionId }
  await jf.report('start', { ...s, seconds: 0 })
  await jf.report('progress', { ...s, seconds: 5 })
  await jf.report('stop', { ...s, seconds: 5 })
}, 30_000)
it('przegląda, filtruje i szuka', async () => {
  const views = await jf.views()
  const movies = views.find((v) => v.CollectionType === 'movies')!, shows = views.find((v) => v.CollectionType === 'tvshows')
  const all = new Browser(jf, { view: movies, sort: 'year' }, 5)
  const first = await all.next()
  expect(first).toHaveLength(Math.min(5, all.total!))
  const genre = (await jf.genres(movies.Id))[0]!
  const some = await new Browser(jf, { view: movies, genre }).next()
  expect(some.length).toBeGreaterThan(0)
  expect(some.every((i) => i.Genres?.includes(genre))).toBe(true)
  expect((await new Browser(jf, { search: movie.Name }).next()).map((i) => i.Id)).toContain(movie.Id)
  const dv = new Browser(jf, { view: movies, quality: 'dv' })
  while (!dv.done) await dv.next()
  expect(dv.seen).toBe(dv.total)
  if (shows) await expect(new Browser(jf, { view: shows, quality: 'hdr' }).next()).resolves.toBeInstanceOf(Array)
}, 30_000)
// Oznaczenie jako nieobejrzane kasuje miejsce wznowienia, więc nie robimy tego na prywatnym serwerze.
it.skipIf(!!process.env.JELLYFIN_URL)('zmienia ulubione i obejrzane', async () => {
  expect((await jf.setFavorite(movie.Id, true)).IsFavorite).toBe(true)
  expect((await new Browser(jf, { state: 'favorite' }).next()).map((i) => i.Id)).toContain(movie.Id)
  expect((await jf.setFavorite(movie.Id, false)).IsFavorite).toBe(false)
  expect((await jf.setPlayed(movie.Id, true)).Played).toBe(true)
  expect((await jf.setPlayed(movie.Id, false)).Played).toBe(false)
}, 30_000)
it('czyta sezony, miniatury i ustawienia konta', async () => {
  const shows = (await jf.views()).find((v) => v.CollectionType === 'tvshows')
  const series = shows && (await new Browser(jf, { view: shows }).next())[0]
  if (series) {
    const seasons = await jf.seasons(series.Id)
    expect((await jf.episodes(series.Id, seasons[0]!.Id)).length).toBeGreaterThan(0)
    await expect(jf.nextUp(1, series.Id)).resolves.toBeInstanceOf(Array)
  }
  const full = await jf.item(movie.Id)
  const source = full.MediaSources![0]!, t = trickplayFor(full, source.Id)
  if (t) expect((await fetch(jf.trickplayUrl(full.Id, source.Id, t, 0), { headers: jf.headers })).headers.get('content-type')).toBe('image/jpeg')
  const person = full.People?.[0]
  if (person) expect((await new Browser(jf, { person: person.Id }).next()).map((i) => i.Id)).toContain(movie.Id)
  expect(await jf.config()).toHaveProperty('SubtitleMode')
}, 30_000)
