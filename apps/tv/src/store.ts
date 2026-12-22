import type { Device, Session } from '@kinda/core'
import * as SecureStore from 'expo-secure-store'
import { Platform } from 'react-native'

/** Profile domowników. Tokeny leżą w pęku kluczy systemu, osobno, bo pojedynczy wpis ma mały limit rozmiaru. */
export type Profile = Omit<Session, 'token'> & { key: string }
const LIST = 'profiles'
const read = async <T,>(key: string, fallback: T): Promise<T> => {
  try { return JSON.parse((await SecureStore.getItemAsync(key)) ?? '') as T } catch { return fallback }
}

export async function device(): Promise<Device> {
  let id = await SecureStore.getItemAsync('device')
  if (!id) {
    id = Array.from({ length: 32 }, () => Math.floor(Math.random() * 16).toString(16)).join('')
    await SecureStore.setItemAsync('device', id)
  }
  return { app: 'kindajellyfin', version: '0.1.0', name: Platform.OS === 'ios' ? 'Apple TV' : 'Android TV', id }
}
export const profiles = () => read<Profile[]>(LIST, [])
export async function saveProfile({ token, ...rest }: Session) {
  const key = `${rest.user.Id}.${rest.server.replace(/[^\w.-]/g, '_')}`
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
  await SecureStore.setItemAsync(LIST, JSON.stringify((await profiles()).filter((p) => p.key !== key)))
}
