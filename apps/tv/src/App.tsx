import { defaultSettings, defaultTone, Jellyfin, readShelfLink, toSeconds, type Device, type Item, type Settings, type ShelfLink, type Tone, type UserConfig } from '@kinda/core'
import { useFonts } from 'expo-font'
import { useCallback, useEffect, useRef, useState } from 'react'
import { AppState, BackHandler, Linking, StyleSheet, TVEventControl, View } from 'react-native'
import { Details } from './Details'
import { Home } from './Home'
import { Library } from './Library'
import { Login } from './Login'
import { PlayerScreen, type PlayRequest } from './PlayerScreen'
import { defaults } from './pickers'
import { Profiles } from './Profiles'
import { SettingsScreen } from './SettingsScreen'
import { device as loadDevice, loadSettings, openProfile, profileKey, profiles as loadProfiles, refreshShelf, saveProfile, saveSettings, saveShelf, type Profile } from './store'
import { fonts, topBar } from './theme'
import { TopBar, type Tab } from './TopBar'
import { Backdrop, ToneContext } from './ui'

type Route = { name: 'library'; view?: Item; person?: Item } | { name: 'settings' } | { name: 'details'; id: string } | { name: 'player'; play: PlayRequest }
export type Art = { uri?: string; tone: Tone }

export function App() {
  const [fontsReady, fontsFailed] = useFonts(fonts)
  const [libraries, setLibraries] = useState<Item[]>([])
  const [covered, setCovered] = useState(false)
  const [device, setDevice] = useState<Device>()
  const [people, setPeople] = useState<Profile[]>()
  const [adding, setAdding] = useState(false)
  const [jf, setJf] = useState<Jellyfin>()
  const [stack, setStack] = useState<Route[]>([])
  const [settings, setSettings] = useState<Settings>(defaultSettings)
  const [config, setConfig] = useState<UserConfig>()
  const [art, setArtNow] = useState<Art>({ tone: defaultTone })
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const setArt = useCallback((a: Art) => { clearTimeout(timer.current); timer.current = setTimeout(() => setArtNow(a), 280) }, [])

  useEffect(() => {
    void loadDevice().then(setDevice)
    void loadProfiles().then((p) => { setPeople(p); setAdding(!p.length) })
  }, [])

  useEffect(() => {
    setConfig(undefined); setSettings(defaultSettings); setLibraries([])
    if (!jf) return
    let live = true
    void loadSettings(jf.session!.user.Id).then((s) => { if (live) { setSettings(s); void saveShelf(jf, s.shelf) } })
    jf.config().then((c) => { if (live) setConfig(c) }).catch(() => {}) // bez nich działają ustawienia domyślne serwera
    return () => { live = false }
  }, [jf])
  const changeSettings = useCallback((s: Settings) => {
    setSettings(s)
    if (!jf) return
    void saveSettings(jf.session!.user.Id, s)
    if (s.shelf !== settings.shelf) void saveShelf(jf, s.shelf)
  }, [jf, settings.shelf])
  // Po wyjściu z aplikacji ekran główny ma od razu pokazać nowy postęp.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => { if (state === 'background') refreshShelf() })
    return () => sub.remove()
  }, [])

  // Stałe funkcje, żeby zmiana tła nie rysowała od nowa strony głównej.
  const push = useCallback((r: Route) => setStack((st) => [...st, r]), [])
  const openItem = useCallback((id: string) => push({ name: 'details', id }), [push])
  const openPerson = useCallback((person: Item) => push({ name: 'library', person }), [push])
  const openSettings = useCallback(() => { setArt({ tone: defaultTone }); push({ name: 'settings' }) }, [push, setArt])
  const leave = useCallback(() => { setStack([]); setJf(undefined) }, [])

  // Film wybrany na ekranie głównym telewizora, także wtedy, gdy uruchamia on aplikację.
  const [link, setLink] = useState<ShelfLink>()
  useEffect(() => {
    void Linking.getInitialURL().then((u) => setLink((l) => l ?? readShelfLink(u)))
    const sub = Linking.addEventListener('url', ({ url }) => setLink(readShelfLink(url)))
    return () => sub.remove()
  }, [])
  useEffect(() => {
    if (!link || !device || !people) return
    let live = true
    const follow = async () => {
      let client = jf && profileKey(jf) === link.profile ? jf : undefined
      if (!client) {
        const profile = people.find((p) => p.key === link.profile)
        const session = profile && await openProfile(profile)
        if (!live) return
        if (!session) return setLink(undefined)
        client = Jellyfin.resume(session, device)
      }
      const details: Route = { name: 'details', id: link.item }
      let routes: Route[] = [details]
      if (link.play) {
        try {
          let item = await client.item(link.item)
          if (item.Type === 'Series') { const [next] = await client.nextUp(1, item.Id); if (next) item = await client.item(next.Id) }
          const source = item.MediaSources?.[0]
          if (source) routes = [details, { name: 'player', play: { item, picked: defaults(source), startSeconds: toSeconds(item.UserData?.PlaybackPositionTicks), queue: [] } }]
        } catch { /* szczegóły same pokażą błąd połączenia */ }
      }
      if (!live) return
      setAdding(false); setCovered(false); setJf(client); setStack(routes); setLink(undefined)
    }
    void follow()
    return () => { live = false }
  }, [device, jf, link, people])

  const back = useCallback(() => {
    if (stack.length) setStack((s) => s.slice(0, -1))
    else if (jf) setJf(undefined)
    else if (adding && people?.length) setAdding(false)
    else return false
    return true
  }, [adding, jf, people, stack.length])
  const root = !stack.length && !jf && !(adding && people?.length)
  useEffect(() => {
    // Na ekranie głównym przycisk Wstecz ma wyjść z aplikacji, tak jak wymaga tego tvOS.
    if (root) TVEventControl.disableTVMenuKey(); else TVEventControl.enableTVMenuKey()
  }, [root])
  // Zapis raz, na samym początku: później dodane obsługi (odtwarzacz, panele) mają wtedy pierwszeństwo.
  const backNow = useRef(back)
  backNow.current = back
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => backNow.current())
    return () => sub.remove()
  }, [])

  // Bez krojów aplikacja działa na systemowym, więc błąd wczytania nie blokuje startu.
  if (!device || !people || !(fontsReady || fontsFailed)) return <View style={s.stage} />
  const top = stack.at(-1)
  const listing = top?.name === 'library' && !top.person ? top : undefined
  const tab: Tab = !listing ? 'home' : listing.view?.Id ?? 'search'
  const openTab = (t: Tab) => setStack(t === 'home' ? [] : [{ name: 'library', view: libraries.find((v) => v.Id === t) }])

  if (!jf) {
    return (
      <View style={s.stage}>
        <Backdrop tone={defaultTone} />
        {adding
          ? <Login device={device} onDone={async (c) => { await saveProfile(c.session!); setPeople(await loadProfiles()); setAdding(false); setJf(c) }} />
          : <Profiles list={people} onAdd={() => setAdding(true)} onChange={async () => { const p = await loadProfiles(); setPeople(p); setAdding(!p.length) }}
              onPick={async (p) => { const session = await openProfile(p); if (session) setJf(Jellyfin.resume(session, device)); else setAdding(true) }} />}
      </View>
    )
  }
  return (
    <ToneContext value={art.tone}>
    <View style={s.stage}>
      <Backdrop uri={art.uri} tone={art.tone} />
      {/* Strona główna zostaje w drzewie, więc po powrocie nic się nie ładuje od nowa. */}
      <View style={[StyleSheet.absoluteFill, top && { display: 'none' }]}>
        <Home jf={jf} active={!top} setArt={setArt} onOpen={openItem} onLibraries={setLibraries} />
      </View>
      <View style={[s.top, covered && { zIndex: 0 }, !!top && !listing && { display: 'none' }]}>
        <TopBar jf={jf} libraries={libraries} current={tab} onTab={openTab} onSettings={openSettings} onSwitch={leave} />
      </View>
      {/* Lista też zostaje: długie szukanie Dolby Vision nie może zaczynać się od nowa po obejrzeniu szczegółów. */}
      {stack.map((r, i) => r.name === 'library' && (
        <View key={`${i}-${r.view?.Id ?? r.person?.Id ?? 'search'}`} style={[StyleSheet.absoluteFill, { zIndex: 1 }, r !== top && { display: 'none' }]}>
          <Library jf={jf} view={r.view} person={r.person} active={r === top} setArt={setArt} onOpen={openItem} onCover={setCovered} />
        </View>
      ))}
      {top?.name === 'settings' && <SettingsScreen jf={jf} settings={settings} onSettings={changeSettings} config={config} onConfig={async (c) => setConfig(await jf.saveConfig(c))} />}
      {top?.name === 'details' && <Details key={top.id} jf={jf} id={top.id} setArt={setArt} onOpen={openItem} onPerson={openPerson} onPlay={(play) => push({ name: 'player', play })} />}
      {top?.name === 'player' && <PlayerScreen key={top.play.item.Id} jf={jf} request={top.play} settings={settings} autoNext={config?.EnableNextEpisodeAutoPlay ?? true} onSettings={changeSettings} onExit={back} onNext={(play) => setStack((st) => [...st.slice(0, -1), { name: 'player', play }])} />}
    </View>
    </ToneContext>
  )
}
const s = StyleSheet.create({ top: { position: 'absolute', zIndex: 5, top: 0, left: 0, right: 0, height: topBar }, stage: { flex: 1, backgroundColor: defaultTone.base, overflow: 'hidden' } })
