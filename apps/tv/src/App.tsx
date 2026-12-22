import { defaultSettings, defaultTone, Jellyfin, type Device, type Item, type Settings, type Tone, type UserConfig } from '@kinda/core'
import { useCallback, useEffect, useRef, useState } from 'react'
import { BackHandler, StyleSheet, TVEventControl, View } from 'react-native'
import { Details } from './Details'
import { Home } from './Home'
import { Library } from './Library'
import { Login } from './Login'
import { PlayerScreen, type PlayRequest } from './PlayerScreen'
import { Profiles } from './Profiles'
import { SettingsScreen } from './SettingsScreen'
import { device as loadDevice, loadSettings, openProfile, profiles as loadProfiles, saveProfile, saveSettings, type Profile } from './store'
import { Backdrop } from './ui'

type Route = { name: 'library'; view?: Item; person?: Item } | { name: 'settings' } | { name: 'details'; id: string } | { name: 'player'; play: PlayRequest }
export type Art = { uri?: string; tone: Tone }

export function App() {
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
    setConfig(undefined); setSettings(defaultSettings)
    if (!jf) return
    let live = true
    void loadSettings(jf.session!.user.Id).then((s) => { if (live) setSettings(s) })
    jf.config().then((c) => { if (live) setConfig(c) }).catch(() => {}) // bez nich działają ustawienia domyślne serwera
    return () => { live = false }
  }, [jf])
  const changeSettings = useCallback((s: Settings) => { setSettings(s); if (jf) void saveSettings(jf.session!.user.Id, s) }, [jf])

  // Stałe funkcje, żeby zmiana tła nie rysowała od nowa strony głównej.
  const push = useCallback((r: Route) => setStack((st) => [...st, r]), [])
  const openItem = useCallback((id: string) => push({ name: 'details', id }), [push])
  const openLibrary = useCallback((view?: Item) => push({ name: 'library', view }), [push])
  const openPerson = useCallback((person: Item) => push({ name: 'library', person }), [push])
  const openSettings = useCallback(() => { setArt({ tone: defaultTone }); push({ name: 'settings' }) }, [push, setArt])
  const leave = useCallback(() => setJf(undefined), [])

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

  if (!device || !people) return <View style={s.stage} />
  const top = stack.at(-1)

  if (!jf) {
    return (
      <View style={s.stage}>
        <Backdrop tone={art.tone} />
        {adding
          ? <Login device={device} onDone={async (c) => { await saveProfile(c.session!); setPeople(await loadProfiles()); setAdding(false); setJf(c) }} />
          : <Profiles list={people} onAdd={() => setAdding(true)} onChange={async () => { const p = await loadProfiles(); setPeople(p); setAdding(!p.length) }}
              onPick={async (p) => { const session = await openProfile(p); if (session) setJf(Jellyfin.resume(session, device)); else setAdding(true) }} />}
      </View>
    )
  }
  return (
    <View style={s.stage}>
      <Backdrop uri={art.uri} tone={art.tone} />
      {/* Strona główna zostaje w drzewie, więc po powrocie nic się nie ładuje od nowa. */}
      <View style={[StyleSheet.absoluteFill, top && { display: 'none' }]}>
        <Home jf={jf} active={!top} setArt={setArt} onOpen={openItem} onLibrary={openLibrary} onSettings={openSettings} onSwitch={leave} />
      </View>
      {/* Lista też zostaje: długie szukanie Dolby Vision nie może zaczynać się od nowa po obejrzeniu szczegółów. */}
      {stack.map((r, i) => r.name === 'library' && (
        <View key={i} style={[StyleSheet.absoluteFill, r !== top && { display: 'none' }]}>
          <Library jf={jf} view={r.view} person={r.person} active={r === top} setArt={setArt} onOpen={openItem} />
        </View>
      ))}
      {top?.name === 'settings' && <SettingsScreen jf={jf} settings={settings} onSettings={changeSettings} config={config} onConfig={async (c) => setConfig(await jf.saveConfig(c))} />}
      {top?.name === 'details' && <Details key={top.id} jf={jf} id={top.id} setArt={setArt} onOpen={openItem} onPerson={openPerson} onPlay={(play) => push({ name: 'player', play })} />}
      {top?.name === 'player' && <PlayerScreen key={top.play.item.Id} jf={jf} request={top.play} settings={settings} autoNext={config?.EnableNextEpisodeAutoPlay ?? true} onSettings={changeSettings} onExit={back} onNext={(play) => setStack((st) => [...st.slice(0, -1), { name: 'player', play }])} />}
    </View>
  )
}
const s = StyleSheet.create({ stage: { flex: 1, backgroundColor: defaultTone.base, overflow: 'hidden' } })
