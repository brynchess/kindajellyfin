import { readSettings, shelfFor, type Device, type Jellyfin, type Session, type Settings, type ShelfLook } from '@kinda/core'
import * as SecureStore from 'expo-secure-store'
import { Platform } from 'react-native'
import { KindaShelf } from '../modules/kinda-player/src/shelf'

/** Profile domowników. Tokeny leżą w pęku kluczy systemu, osobno, bo pojedynczy wpis ma mały limit rozmiaru. */
export type Profile = Omit<Session, 'token'> & { key: string }
const LIST = 'profiles'
const read = async <T,>(key: string, fallback: T): Promise<T> => {
  try { return JSON.parse((await SecureStore.getItemAsync(key)) ?? '') as T } catch { return fallback }
}

export const version = '0.5.1'
const settingsKey = (userId: string) => `settings.${userId}`
export const loadSettings = async (userId: string) => readSettings(await SecureStore.getItemAsync(settingsKey(userId)).catch(() => null))
export const saveSettings = (userId: string, s: Settings) => SecureStore.setItemAsync(settingsKey(userId), JSON.stringify(s))

export async function device(): Promise<Device> {
  let id = await SecureStore.getItemAsync('device')
  if (!id) {
    id = Array.from({ length: 32 }, () => Math.floor(Math.random() * 16).toString(16)).join('')
    await SecureStore.setItemAsync('device', id)
  }
  return { app: 'kindajellyfin', version, name: Platform.OS === 'ios' ? 'Apple TV' : 'Android TV', id }
}
export const profiles = () => read<Profile[]>(LIST, [])
const keyOf = (s: Pick<Session, 'server' | 'user'>) => `${s.user.Id}.${s.server.replace(/[^\w.-]/g, '_')}`
export const profileKey = (jf: Jellyfin) => keyOf(jf.session!)
export async function saveProfile({ token, ...rest }: Session) {
  const key = keyOf(rest)
  await SecureStore.setItemAsync(`token.${key}`, token)
  const { Id, Name, PrimaryImageTag } = rest.user
  const next: Profile = { server: rest.server, serverName: rest.serverName, user: { Id, Name, PrimaryImageTag }, key }
  await SecureStore.setItemAsync(LIST, JSON.stringify([...(await profiles()).filter((p) => p.key !== key), next]))
}
export async function openProfile({ key, ...p }: Profile): Promise<Session | undefined> {
  const token = await SecureStore.getItemAsync(`token.${key}`)
  return token ? { ...p, token } : undefined
}
export async function forgetProfile(key: string) {
  await SecureStore.deleteItemAsync(`token.${key}`)
  // Usunięty profil nie może dalej pokazywać swoich filmów na ekranie głównym.
  if ((await SecureStore.getItemAsync('shelf')) === key) KindaShelf?.save(null)
  await SecureStore.setItemAsync(LIST, JSON.stringify((await profiles()).filter((p) => p.key !== key)))
}

/** Ekran główny Apple TV pokazuje profil otwarty ostatnio. */
export async function saveShelf(jf: Jellyfin, look: ShelfLook) {
  if (!KindaShelf) return
  const shelf = shelfFor(jf, profileKey(jf), look)
  await SecureStore.setItemAsync('shelf', profileKey(jf))
  KindaShelf?.save(shelf ? JSON.stringify(shelf) : null)
}
export const refreshShelf = () => KindaShelf?.refresh()
