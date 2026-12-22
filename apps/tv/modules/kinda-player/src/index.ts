import { requireNativeView } from 'expo'
import type { ComponentType, Ref } from 'react'
import type { ViewProps } from 'react-native'

export type PlayerHandle = { seek(seconds: number): Promise<void> }
export type PlayerState = 'idle' | 'loading' | 'playing' | 'paused' | 'buffering' | 'ended' | 'error'
type Event<T> = (e: { nativeEvent: T }) => void
export type PlayerProps = ViewProps & {
  ref?: Ref<PlayerHandle>
  source: { url: string; headers: Record<string, string>; startSeconds: number; externalSubtitles?: { index: number; url: string; format: string }[]; lossless?: boolean }
  paused: boolean
  /** Pozycja wśród ścieżek zapisanych w pliku, nie numer z Jellyfina. */
  audioPosition?: number
  subtitlePosition?: number
  /** Numer z Jellyfina dla napisów z osobnego pliku; ma pierwszeństwo przed `subtitlePosition`. */
  externalSubtitle?: number
  rate?: number
  /** Sekundy; dodatnie pokazują napisy później. */
  subtitleDelay?: number
  audioDelay?: number
  subtitleStyle?: { scale: number; color: string; box: boolean; bottom: number }
  onStatus?: Event<{ state: PlayerState; message?: string }>
  onTracks?: Event<{ videoFormat: string; duration: number }>
  onTime?: Event<{ time: number }>
}
export const KindaPlayer: ComponentType<PlayerProps> = requireNativeView('KindaPlayer')
