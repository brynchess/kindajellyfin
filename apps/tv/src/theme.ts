import { Dimensions } from 'react-native'

/** tvOS liczy w punktach 1920×1080, Android TV zwykle w 960×540; skala wyrównuje różnicę. */
export const W = Dimensions.get('window').width
export const H = Dimensions.get('window').height
export const u = (n: number) => Math.round((n * W) / 1920)
export const ink = '#fbf6ef'
export const dark = '#15110f'
export const soft = 'rgba(251,246,239,0.72)'
export const glass = 'rgba(255,255,255,0.13)'
export const edge = u(92)
/** Wysokość górnej nawigacji, pod którą zaczyna się treść list. */
export const topBar = u(130)

/** Stałe odmiany krojów z makiety (scripts/make-fonts.py). Grubość siedzi w pliku, więc nie ustawiamy fontWeight. */
export const fonts = {
  KindaDisplay: require('../assets/fonts/KindaDisplay.ttf'), KindaBody: require('../assets/fonts/KindaBody.ttf'),
  KindaSemi: require('../assets/fonts/KindaSemi.ttf'), KindaBold: require('../assets/fonts/KindaBold.ttf'),
}
export const text = {
  hero: { fontFamily: 'KindaDisplay', fontSize: u(113), lineHeight: u(116), letterSpacing: -u(3), color: ink },
  giant: { fontFamily: 'KindaDisplay', fontSize: u(155), lineHeight: u(156), letterSpacing: -u(4), color: ink },
  title: { fontFamily: 'KindaDisplay', fontSize: u(50), lineHeight: u(58), letterSpacing: -u(1), color: ink },
  name: { fontFamily: 'KindaDisplay', fontSize: u(37), lineHeight: u(38), letterSpacing: -u(1), color: ink },
  row: { fontFamily: 'KindaSemi', fontSize: u(27), lineHeight: u(34), color: soft },
  body: { fontFamily: 'KindaBody', fontSize: u(25), lineHeight: u(37), color: ink },
  strong: { fontFamily: 'KindaBold', fontSize: u(25), lineHeight: u(33), color: ink },
  small: { fontFamily: 'KindaSemi', fontSize: u(22), lineHeight: u(30), color: soft },
} as const

/** Miesza dwa kolory #rrggbb; `t` to udział drugiego. */
export function mix(a: string, b: string, t: number) {
  const part = (c: string, i: number) => parseInt(c.slice(1 + i * 2, 3 + i * 2), 16)
  return `#${[0, 1, 2].map((i) => Math.round(part(a, i) * (1 - t) + part(b, i) * t).toString(16).padStart(2, '0')).join('')}`
}
