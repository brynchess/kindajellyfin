import { useSyncExternalStore } from 'react'

const read = () => location.hash.replace(/^#\/?/, '')
/** Liczba kroków zrobionych w tej karcie, żeby „wstecz” nie wyrzuciło widza z aplikacji. */
let depth = 0
export const go = (path: string) => { if (path !== read()) { depth++; location.hash = '/' + path } }
export const swap = (path: string) => location.replace('#/' + path)
export const back = () => { if (depth > 0) { depth--; history.back() } else swap('') }
const subscribe = (f: () => void) => { addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }
export function useRoute() {
  const [page = '', id = ''] = useSyncExternalStore(subscribe, read).split('/')
  return { page, id: decodeURIComponent(id) }
}
