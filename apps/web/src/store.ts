import { readSettings, type Device, type Jellyfin, type Session, type Settings } from '@kinda/core'

export const version = '0.1.0'
/** Profile domowników w pamięci tej przeglądarki, razem z tokenami. */
export type Profile = Session & { key: string }

// Tryb prywatny potrafi zablokować pamięć przeglądarki; aplikacja działa wtedy do zamknięcia karty.
const spare = new Map<string, string>()
const read = (key: string) => { try { return localStorage.getItem(key) ?? spare.get(key) ?? null } catch { return spare.get(key) ?? null } }
const write = (key: string, value?: string) => {
  if (value === undefined) spare.delete(key); else spare.set(key, value)
  try { if (value === undefined) localStorage.removeItem(key); else localStorage.setItem(key, value) } catch { /* zostaje kopia w `spare` */ }
}

const browserName = () => {
  const ua = navigator.userAgent
  const name = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Przeglądarka'
  return name + (/iPhone/.test(ua) ? ' iPhone' : /iPad/.test(ua) ? ' iPad' : /Android/.test(ua) ? ' Android' : '')
}
export function device(): Device {
  let id = read('device')
  if (!id) {
    id = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('')
    write('device', id)
  }
  return { app: 'kindajellyfin web', version, name: browserName(), id }
}

export function profiles(): Profile[] {
  try { const list: unknown = JSON.parse(read('profiles') ?? '[]'); return Array.isArray(list) ? list as Profile[] : [] } catch { return [] }
}
const keyOf = (s: Session) => `${s.user.Id}@${s.server}`
export const profileKey = (jf: Jellyfin) => keyOf(jf.session!)
export function saveProfile(s: Session) {
  const { Id, Name, PrimaryImageTag } = s.user
  const next: Profile = { server: s.server, serverName: s.serverName, token: s.token, user: { Id, Name, PrimaryImageTag }, key: keyOf(s) }
  write('profiles', JSON.stringify([...profiles().filter((p) => p.key !== next.key), next]))
}
export const forgetProfile = (key: string) => write('profiles', JSON.stringify(profiles().filter((p) => p.key !== key)))
export const lastProfile = () => profiles().find((p) => p.key === read('last'))
export const setLast = (key?: string) => write('last', key)

export const loadSettings = (userId: string) => readSettings(read(`settings.${userId}`))
export const saveSettings = (userId: string, s: Settings) => write(`settings.${userId}`, JSON.stringify(s))

/** Najwyższa przepływność strumienia; dotyczy łącza tego urządzenia, więc nie zależy od profilu. */
export const BITRATES: readonly (readonly [number, string])[] = [[0, 'Oryginalna'], [40e6, 'Do 40 Mb/s'], [20e6, 'Do 20 Mb/s'], [10e6, 'Do 10 Mb/s'], [5e6, 'Do 5 Mb/s'], [2.5e6, 'Do 2,5 Mb/s']]
export const loadBitrate = () => Number(read('bitrate')) || 0
export const saveBitrate = (n: number) => write('bitrate', String(n))
export const loadVolume = () => { const v = Number(read('volume') ?? 1); return v >= 0 && v <= 1 ? v : 1 }
export const saveVolume = (n: number) => write('volume', String(n))

/** Adres serwera wpisany przy wdrożeniu; ścieżka oznacza ten sam adres co strona. */
export async function configuredServer(): Promise<string> {
  try {
    const r = await fetch('/config.json', { cache: 'no-store' })
    const { server } = await r.json() as { server?: string }
    return server ? new URL(server, location.origin).href.replace(/\/+$/, '') : ''
  } catch { return '' }
}
