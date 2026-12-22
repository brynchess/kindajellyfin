import { ApiError, defaultSettings, defaultTone, Jellyfin, type Art, type Item, type Settings, type UserConfig } from '@kinda/core'
import { Search } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Details } from './Details'
import { Home } from './Home'
import { Library, newShelf, type Shelf } from './Library'
import { Avatar, Login, Profiles } from './Login'
import { installNav } from './nav'
import { Player } from './Player'
import { go, swap, useRoute } from './router'
import { SettingsPage } from './Settings'
import { configuredServer, device as loadDevice, forgetProfile, lastProfile, loadSettings, profileKey, profiles, saveProfile, saveSettings, setLast } from './store'
import { Loading } from './ui'

const device = loadDevice()
const resume = () => { const p = lastProfile(); return p && Jellyfin.resume(p, device) }

export function App() {
  const [jf, setJf] = useState(resume)
  const [people, setPeople] = useState(profiles)
  const [adding, setAdding] = useState(() => !profiles().length)
  const [fixed, setFixed] = useState<string>()
  const [note, setNote] = useState('')
  useEffect(() => installNav(), [])
  useEffect(() => { void configuredServer().then(setFixed) }, [])

  const enter = (c: Jellyfin) => { saveProfile(c.session!); setLast(profileKey(c)); setPeople(profiles()); setAdding(false); setNote(''); setJf(c) }
  const leave = useCallback((forget: boolean, why = '') => {
    setJf((now) => { if (now && forget) forgetProfile(profileKey(now)); return undefined })
    setLast()
    setNote(why)
    // Lista jest czytana po usunięciu profilu, które dzieje się przy zmianie stanu.
    setTimeout(() => { const p = profiles(); setPeople(p); setAdding(!p.length || !!why) })
  }, [])

  if (jf) return <Signed key={profileKey(jf)} jf={jf} onSwitch={() => { swap(''); leave(false) }} onLogout={() => { swap(''); leave(true) }} onExpired={() => leave(true, 'Sesja wygasła. Zaloguj się ponownie.')} />
  return (
    <div className="stage">
      {fixed === undefined ? <Loading /> : adding
        ? <Login device={device} fixed={fixed} note={note} onDone={enter} onCancel={people.length ? () => { setNote(''); setAdding(false) } : undefined} />
        : <Profiles list={people} onAdd={() => setAdding(true)} onPick={(p) => { setLast(p.key); setJf(Jellyfin.resume(p, device)) }}
            onForget={(p) => { forgetProfile(p.key); const rest = profiles(); setPeople(rest); setAdding(!rest.length) }} />}
    </div>
  )
}

function Signed({ jf, onSwitch, onLogout, onExpired }: { jf: Jellyfin; onSwitch: () => void; onLogout: () => void; onExpired: () => void }) {
  const { page, id } = useRoute()
  const [libraries, setLibraries] = useState<Item[]>()
  const [settings, setSettings] = useState<Settings>(() => loadSettings(jf.session!.user.Id) ?? defaultSettings)
  const [config, setConfig] = useState<UserConfig>()
  const [art, setArtNow] = useState<Art>({ tone: defaultTone })
  const timer = useRef(0)
  const shelves = useRef(new Map<string, Shelf>())
  // Szybkie przechodzenie po kartach nie może przeładowywać tła przy każdym kroku.
  const setArt = useCallback((a: Art) => { clearTimeout(timer.current); timer.current = window.setTimeout(() => setArtNow(a), 160) }, [])
  const expired = useRef(onExpired)
  expired.current = onExpired
  const fail = useCallback((e: unknown) => { if (e instanceof ApiError && e.status === 401) expired.current() }, [])

  useEffect(() => { jf.config().then(setConfig).catch(fail) }, [fail, jf])
  // Zakładki są potrzebne także wtedy, gdy ktoś otworzy od razu stronę filmu.
  useEffect(() => {
    document.documentElement.style.setProperty('--tone', art.tone.base)
    document.documentElement.style.setProperty('--glow', art.tone.glow)
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', art.tone.base)
  }, [art])
  const change = useCallback((s: Settings) => { setSettings(s); saveSettings(jf.session!.user.Id, s) }, [jf])

  const home = !['biblioteka', 'szukaj', 'osoba', 'tytul', 'graj', 'ustawienia'].includes(page)
  const view = page === 'biblioteka' ? libraries?.find((l) => l.Id === id) : undefined
  const shelf = () => {
    const key = `${page}/${id}`
    let s = shelves.current.get(key)
    if (!s) shelves.current.set(key, s = newShelf())
    return s
  }
  const tab = (path: string, label: string, on: boolean) => <button key={path} data-f className="tab" aria-current={on ? 'page' : undefined} onClick={() => go(path)}>{label}{on && <motion.i layoutId="tab" />}</button>
  const uri = page === 'graj' ? undefined : art.uri

  return (
    <div className={`stage at-${home ? 'home' : page}`}>
      <div className="backdrop" aria-hidden>
        <AnimatePresence>
          {uri && <motion.img key={uri} src={uri} alt="" initial={{ opacity: 0, scale: 1.07 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.9, ease: [0.2, 0.7, 0.2, 1] }} />}
        </AnimatePresence>
        <div className="veil" />
      </div>
      {page !== 'graj' && page !== 'tytul' && (
        <header className="top">
          <a className="brand" href="#/">kinda<b>jellyfin</b></a>
          <nav data-row aria-label="Główna nawigacja">
            {tab('', 'Główna', home)}
            {libraries?.map((l) => tab('biblioteka/' + l.Id, l.Name, page === 'biblioteka' && l.Id === id))}
            <button data-f className="tab icon" aria-label="Szukaj" aria-current={page === 'szukaj' ? 'page' : undefined} onClick={() => go('szukaj')}><Search />{page === 'szukaj' && <motion.i layoutId="tab" />}</button>
          </nav>
          <div className="who" data-row>
            <button data-f className="tab" aria-current={page === 'ustawienia' ? 'page' : undefined} onClick={() => go('ustawienia')}>Ustawienia</button>
            <button data-f className="me" aria-label={`Zmień profil, teraz ${jf.session!.user.Name}`} title="Zmień profil" onClick={onSwitch}><Avatar profile={jf.session!} /></button>
          </div>
        </header>
      )}
      {/* Strona główna zostaje w drzewie, więc po powrocie nic się nie ładuje od nowa. */}
      <Home jf={jf} active={home} setArt={setArt} onLibraries={setLibraries} onFail={fail} />
      {page === 'biblioteka' && (view ? <Library key={id} jf={jf} view={view} shelf={shelf()} setArt={setArt} onFail={fail} /> : <Libraries jf={jf} onLibraries={setLibraries} onFail={fail} />)}
      {page === 'szukaj' && <Library key="szukaj" jf={jf} shelf={shelf()} setArt={setArt} onFail={fail} />}
      {page === 'osoba' && <Library key={id} jf={jf} personId={id} shelf={shelf()} setArt={setArt} onFail={fail} />}
      {page === 'tytul' && <Details key={id} jf={jf} id={id} setArt={setArt} onFail={fail} />}
      {page === 'graj' && <Player key={id} jf={jf} id={id} settings={settings} onSettings={change} autoNext={config?.EnableNextEpisodeAutoPlay ?? true} setArt={setArt} />}
      {page === 'ustawienia' && <SettingsPage jf={jf} settings={settings} onSettings={change} config={config} onConfig={async (c) => setConfig(await jf.saveConfig(c))} onLogout={onLogout} />}
    </div>
  )
}

/** Wejście od razu na adres biblioteki: najpierw trzeba poznać ich listę. */
function Libraries({ jf, onLibraries, onFail }: { jf: Jellyfin; onLibraries: (l: Item[]) => void; onFail: (e: unknown) => void }) {
  useEffect(() => {
    jf.views().then((all) => {
      const id = decodeURIComponent(location.hash.split('/')[2] ?? '')
      if (all.some((v) => v.Id === id)) onLibraries(all.filter((v) => ['movies', 'tvshows', 'boxsets', undefined].includes(v.CollectionType) || v.Id === id)); else swap('')
    }).catch(onFail)
  }, [jf, onFail, onLibraries])
  return <Loading />
}
