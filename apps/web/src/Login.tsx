import { ApiError, Jellyfin, type Device } from '@kinda/core'
import { motion } from 'motion/react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { X } from 'lucide-react'
import type { Profile } from './store'

export function Profiles({ list, onPick, onForget, onAdd }: { list: Profile[]; onPick: (p: Profile) => void; onForget: (p: Profile) => void; onAdd: () => void }) {
  return (
    <motion.main className="gate" initial={{ opacity: 0, y: 26 }} animate={{ opacity: 1, y: 0 }}>
      <h1>Kto ogląda?</h1>
      <div className="people" data-row>
        {list.map((p, i) => (
          <div key={p.key} className="person">
            <button data-f data-auto={i ? undefined : ''} autoFocus={!i} onClick={() => onPick(p)}><Avatar profile={p} /><b>{p.user.Name}</b><small>{p.serverName ?? new URL(p.server).host}</small></button>
            <button className="forget" aria-label={`Usuń profil ${p.user.Name} z tej przeglądarki`} title="Usuń z tej przeglądarki" onClick={() => onForget(p)}><X /></button>
          </div>
        ))}
        <div className="person"><button data-f onClick={onAdd}><span className="avatar">+</span><b>Dodaj profil</b></button></div>
      </div>
    </motion.main>
  )
}
export const Avatar = ({ profile: { server, user } }: { profile: Pick<Profile, 'server' | 'user'> }) => (
  <span className="avatar">{user.PrimaryImageTag ? <img alt="" src={`${server}/UserImage?userId=${user.Id}&tag=${user.PrimaryImageTag}`} /> : user.Name.slice(0, 1).toUpperCase()}</span>
)

type Server = { client: Jellyfin; name: string }
/** `fixed` to adres z wdrożenia; wtedy pytamy tylko o konto. */
export function Login({ device, fixed, note, onDone, onCancel }: { device: Device; fixed: string; note?: string; onDone: (c: Jellyfin) => void; onCancel?: () => void }) {
  const [address, setAddress] = useState('')
  const [server, setServer] = useState<Server>()
  const [code, setCode] = useState<{ Code: string; Secret: string }>()
  const [name, setName] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState(note ?? '')
  const [busy, setBusy] = useState(false)

  const attempt = async (work: () => Promise<void>, on401: string) => {
    setBusy(true); setError('')
    try { await work() } catch (e) {
      const plain = location.protocol === 'https:' && !fixed ? ' Ta strona działa po HTTPS, więc serwer też musi mieć adres https.' : ''
      // Przy złym haśle Jellyfin odpowiada bez nagłówka CORS, więc przeglądarka widzi tylko zerwane połączenie.
      setError(e instanceof ApiError ? (e.status === 401 ? on401 : e.message) : server ? 'Nazwa lub hasło się nie zgadza albo serwer przestał odpowiadać.' : `Nie ma połączenia z serwerem. Sprawdź adres.${plain}`)
    }
    setBusy(false)
  }
  const connect = (to: string) => attempt(async () => {
    const { client, info } = await Jellyfin.connect(to, device)
    const quick = await client.quickConnectEnabled().catch(() => false)
    setCode(quick ? await client.quickConnectStart().catch(() => undefined) : undefined)
    setServer({ client, name: info.ServerName })
  }, 'Serwer odrzucił połączenie.')
  const finish = (c: Jellyfin) => onDone(Jellyfin.resume({ ...c.session!, serverName: server!.name }, device))
  const asked = useRef(false)
  useEffect(() => { if (fixed && !asked.current) { asked.current = true; void connect(fixed) } }, [fixed])

  useEffect(() => {
    if (!server || !code) return
    let live = true
    const tick = setInterval(async () => {
      try {
        const c = await server.client.quickConnectFinish(code.Secret)
        if (c && live) { live = false; clearInterval(tick); finish(c) }
      } catch (e) {
        // 404 oznacza, że kod wygasł; bierzemy nowy bez pytania.
        if (live && e instanceof ApiError && e.status === 404) setCode(await server.client.quickConnectStart().catch(() => undefined))
      }
    }, 3000)
    return () => { live = false; clearInterval(tick) }
  }, [server, code])

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    if (server) void attempt(async () => finish(await server.client.login(name, password)), 'Nazwa lub hasło się nie zgadza.')
    else if (fixed || address.trim()) void connect(fixed || address)
  }
  const cancel = onCancel && <button type="button" data-f className="primary" onClick={onCancel}>Wróć</button>
  return (
    <motion.main className="gate" key={server ? 'account' : 'server'} initial={{ opacity: 0, y: 26 }} animate={{ opacity: 1, y: 0 }}>
      <h1>{server ? server.name : 'Połącz z Jellyfinem'}</h1>
      <div className="ways">
        <form onSubmit={submit}>
          {server ? (
            <>
              <h2>Zaloguj hasłem</h2>
              <input data-f autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Nazwa użytkownika" aria-label="Nazwa użytkownika" autoComplete="username" autoCapitalize="none" required />
              <input data-f type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Hasło" aria-label="Hasło" autoComplete="current-password" />
            </>
          ) : !fixed && <input data-f autoFocus value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Adres serwera, np. jellyfin.dom.pl" aria-label="Adres serwera" inputMode="url" autoCapitalize="none" autoCorrect="off" required />}
          {error && <p role="alert">{error}</p>}
          <div className="actions" data-row><button data-f className="primary">{server ? (busy ? 'Loguję…' : 'Zaloguj') : busy ? 'Łączę…' : fixed ? 'Spróbuj ponownie' : 'Połącz'}</button>{cancel}</div>
        </form>
        {server && code && (
          <section>
            <h2>albo kodem</h2>
            <output className="code">{code.Code.slice(0, 3)} {code.Code.slice(3)}</output>
            <p>W aplikacji Jellyfin, w której masz już konto, otwórz swój profil, wybierz Quick Connect i wpisz ten kod.</p>
          </section>
        )}
      </div>
    </motion.main>
  )
}
