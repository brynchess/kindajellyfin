import type { Jellyfin } from './client'

/** Ekran główny telewizora: duże kadry na całą szerokość, dwa rzędy kart albo sama grafika aplikacji. */
export type ShelfLook = 'carousel' | 'rows' | 'off'
/** Czyta to apps/tv/topshelf/ContentProvider.swift, więc zmiany nazw pól muszą iść w parze. */
export type Shelf = { server: string; profile: string; headers: Record<string, string>; look: ShelfLook; sections: { title: string; urls: string[]; wide: boolean }[] }

export function shelfFor(jf: Jellyfin, profile: string, look: ShelfLook): Shelf | undefined {
  if (look === 'off' || !jf.session) return undefined
  const base = { userId: jf.session.user.Id, limit: 10, fields: 'Overview,Genres,MediaStreams', imageTypeLimit: 1, enableImageTypes: 'Primary,Backdrop' }
  return {
    server: jf.server, profile, headers: jf.headers, look,
    sections: [
      { title: 'Oglądaj dalej', wide: true, urls: [jf.url('/UserItems/Resume', { ...base, mediaTypes: 'Video' }), jf.url('/Shows/NextUp', { ...base, enableResumable: false })] },
      { title: 'Ostatnio dodane', wide: false, urls: [jf.url('/Items/Latest', { ...base, includeItemTypes: 'Movie,Episode' })] },
    ],
  }
}

export type ShelfLink = { play: boolean; item: string; profile: string }
/** kindajellyfin://open?item=…&profile=… albo kindajellyfin://play?… */
export function readShelfLink(url?: string | null): ShelfLink | undefined {
  const m = /^kindajellyfin:\/\/(open|play)\/?\?(.*)$/.exec(url ?? '')
  if (!m) return undefined
  const q = Object.fromEntries(m[2]!.split('&').map((p) => { const i = p.indexOf('='); return [p.slice(0, i), decodeURIComponent(p.slice(i + 1))] }))
  return q.item && q.profile ? { play: m[1] === 'play', item: q.item, profile: q.profile } : undefined
}
