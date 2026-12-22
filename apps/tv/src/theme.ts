import { Dimensions } from 'react-native'

/** tvOS liczy w punktach 1920×1080, Android TV zwykle w 960×540; skala wyrównuje różnicę. */
export const W = Dimensions.get('window').width
export const H = Dimensions.get('window').height
export const u = (n: number) => Math.round((n * W) / 1920)
export const ink = '#fbf6ef'
export const dark = '#15110f'
export const soft = 'rgba(251,246,239,0.72)'
export const glass = 'rgba(255,255,255,0.14)'
export const edge = u(90)
export const text = {
  hero: { fontSize: u(104), lineHeight: u(106), fontWeight: '800', letterSpacing: -u(3), color: ink },
  title: { fontSize: u(50), lineHeight: u(56), fontWeight: '800', letterSpacing: -u(1), color: ink },
  row: { fontSize: u(29), fontWeight: '600', color: soft },
  body: { fontSize: u(28), lineHeight: u(40), color: ink },
  strong: { fontSize: u(28), fontWeight: '700', color: ink },
  small: { fontSize: u(23), lineHeight: u(30), color: soft },
} as const
