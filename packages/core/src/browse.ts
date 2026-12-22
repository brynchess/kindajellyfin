import type { Jellyfin, Query } from './client'
import type { Item, MediaSource } from './types'

export type Quality = '4k' | 'dv' | 'hdr10plus' | 'hdr' | 'atmos' | 'truehd' | 'ass' | 'pgs'
export type Sort = 'name' | 'added' | 'year' | 'rating'
export type WatchState = 'unplayed' | 'played' | 'favorite'
export type BrowseQuery = { view?: Pick<Item, 'Id' | 'CollectionType'>; person?: string; search?: string; sort?: Sort; genre?: string; state?: WatchState; quality?: Quality }

export const qualityLabel: Record<Quality, string> = {
  '4k': '4K', dv: 'Dolby Vision', hdr10plus: 'HDR10+', hdr: 'Dowolny HDR', atmos: 'Dolby Atmos', truehd: 'Dolby TrueHD', ass: 'Napisy ASS', pgs: 'Napisy PGS',
}
export const sortLabel: Record<Sort, string> = { name: 'Alfabetycznie', added: 'Ostatnio dodane', year: 'Od najnowszych', rating: 'Najwyżej oceniane' }
export const stateLabel: Record<WatchState, string> = { unplayed: 'Nieobejrzane', played: 'Obejrzane', favorite: 'Ulubione' }

/** Cechy jednej wersji pliku. Napisy liczą się tylko z wnętrza filmu, bo tylko takie wyświetla odtwarzacz. */
export function qualitiesOf(source: MediaSource): Set<Quality> {
  const out = new Set<Quality>()
  for (const s of source.MediaStreams ?? []) {
    if (s.Type === 'Video') {
      const range = s.VideoRangeType ?? ''
      if ((s.Width ?? 0) >= 3000 || (s.Height ?? 0) >= 2000) out.add('4k')
      if (range.startsWith('DOVI') && range !== 'DOVIInvalid') out.add('dv')
      if (range.includes('HDR10Plus')) out.add('hdr10plus')
      if (/^(HDR|HLG|DOVI)/.test(range) && range !== 'DOVIWithSDR' && range !== 'DOVIInvalid') out.add('hdr')
    } else if (s.Type === 'Audio') {
      if (/atmos/i.test(`${s.Profile} ${s.DisplayTitle}`)) out.add('atmos')
      if (s.Codec?.toLowerCase() === 'truehd') out.add('truehd')
    } else if (s.Type === 'Subtitle' && !s.IsExternal) {
      if (/^(ass|ssa)$/i.test(s.Codec ?? '')) out.add('ass')
      if (/pgs/i.test(s.Codec ?? '')) out.add('pgs')
    }
  }
  return out
}

const SORT = (sort: Sort, series: boolean): Query => ({
  name: { sortBy: 'SortName', sortOrder: 'Ascending' },
  added: { sortBy: series ? 'DateLastContentAdded,SortName' : 'DateCreated,SortName', sortOrder: 'Descending,Ascending' },
  year: { sortBy: 'ProductionYear,PremiereDate,SortName', sortOrder: 'Descending,Descending,Ascending' },
  rating: { sortBy: 'CommunityRating,SortName', sortOrder: 'Descending,Ascending' },
}[sort])

/**
 * Przegląda bibliotekę strona po stronie. Serwer filtruje tylko 4K; pozostałe cechy pliku sprawdzamy sami,
 * więc strona może zwrócić mało albo zero tytułów, mimo że to jeszcze nie koniec (`done`).
 */
export class Browser {
  seen = 0
  total: number | undefined
  done = false
  private readonly shown = new Set<string>()
  constructor(private readonly jf: Jellyfin, private readonly query: BrowseQuery, private readonly pageSize = 60) {}

  /** Seriale nie mają własnego pliku, więc oceniamy pierwszy odcinek każdego sezonu. Kolejność jest wtedy zawsze alfabetyczna. */
  static bySeason(q: BrowseQuery) { return !!q.quality && q.view?.CollectionType === 'tvshows' }

  async next(): Promise<Item[]> {
    if (this.done) return []
    const { view, person, search, sort = 'name', genre, state, quality } = this.query
    const series = view?.CollectionType === 'tvshows'
    const bySeason = Browser.bySeason(this.query)
    const filters: Query = {
      genres: genre, isFavorite: state === 'favorite' || undefined,
      isPlayed: state === 'played' ? true : state === 'unplayed' ? false : undefined,
    }
    const inspect = !!quality && quality !== '4k'
    const limit = inspect ? Math.min(this.pageSize, 50) : this.pageSize
    const page = await this.jf.items({
      parentId: view?.Id, recursive: true, collapseBoxSetItems: false, startIndex: this.seen, limit, searchTerm: search, personIds: person,
      is4K: quality === '4k' || undefined, fields: inspect ? 'MediaSources' : undefined, enableTotalRecordCount: this.total === undefined,
      ...(bySeason
        ? { includeItemTypes: 'Episode', indexNumber: 1, sortBy: 'SeriesSortName,ParentIndexNumber' }
        : { includeItemTypes: view?.CollectionType === 'movies' ? 'Movie' : series ? 'Series' : view?.CollectionType === 'boxsets' ? 'BoxSet' : 'Movie,Series', ...filters, ...(search ? {} : SORT(sort, series)) }),
    })
    let found = inspect ? page.Items.filter((i) => i.MediaSources?.some((s) => qualitiesOf(s).has(quality))) : page.Items
    if (bySeason) {
      const ids = [...new Set(found.map((i) => i.SeriesId))].filter((id): id is string => !!id && !this.shown.has(id))
      found = ids.length ? (await this.jf.items({ ids: ids.join(','), ...filters, ...SORT('name', true) })).Items : []
    }
    // Stan zmieniamy dopiero po udanych zapytaniach, żeby ponowienie po błędzie niczego nie zgubiło.
    this.total ??= page.TotalRecordCount
    this.seen += page.Items.length
    this.done = page.Items.length < limit
    const fresh = found.filter((i) => !this.shown.has(i.Id))
    for (const i of fresh) this.shown.add(i.Id)
    return fresh.map(({ MediaSources: _, ...i }) => i)
  }
}
