/** Rozpoznaje wydanie po nazwie pliku, a gdy nazwa milczy, po parametrach strumienia. */
export type ReleaseInput = { name: string; width?: number; height?: number; bitrateMbps?: number; hdr?: string }
export type Release = { label: string; source: string; guessed: boolean; tags: string[]; exact: string }

const has = (s: string, re: RegExp) => re.test(s)
const token = (body: string) => new RegExp(`(?:^|[\\s._\\-\\[(])(?:${body})(?=$|[\\s._\\-\\])])`, 'i')

// Kolejność ma znaczenie: „BluRay REMUX” to remux, a nie zwykły BluRay.
const SOURCES: [RegExp, string][] = [
  [token('(?:bd|uhd|dvd|web)?-?remux'), 'Remux'],
  [token('bdmv|complete[ ._-](?:uhd[ ._-])?blu-?ray'), 'Pełna płyta'],
  [token('web-?rip'), 'WEBRip'],
  [token('web-?dl|web'), 'WEB-DL'],
  [token('blu-?ray|bd-?rip|br-?rip|bd(?:25|50|66|100)'), 'Blu-ray'],
  [token('hdtv|pdtv|dvb|tv-?rip'), 'Nagranie z TV'],
  [token('dvd-?rip|dvd(?:5|9)?|dvd-?r'), 'DVD'],
  [token('hd-?cam|cam|telesync|ts-?rip|hdts'), 'Kopia kinowa'],
]
const EDITIONS: [RegExp, string][] = [
  [token("director'?s?[ ._-]cut|dc"), 'Wersja reżyserska'],
  [token('extended(?:[ ._-](?:cut|edition))?'), 'Wersja rozszerzona'],
  [token('imax'), 'IMAX'],
  [token('unrated|uncut'), 'Bez cięć'],
  [token('remastered'), 'Remaster'],
]

export function parseRelease({ name, width = 0, height, bitrateMbps, hdr }: ReleaseInput): Release {
  const exact = name.replace(/\.(mkv|mp4|m4v|avi|ts|m2ts|iso)$/i, '')
  // Szukamy dopiero za rokiem lub rozdzielczością, żeby tytuł („Web”, „Cam”) nie udawał źródła.
  const cut = exact.search(/[\s._\-[(](?:(?:19|20)\d\d|\d{3,4}[pi])(?=$|[\s._\-\])])/i)
  const tail = cut >= 0 ? exact.slice(cut) : exact

  const fromName = tail.match(/(2160|1440|1080|720|576|480)[pi]/i)?.[1]
  const lines = height ?? (fromName ? Number(fromName) : has(tail, token('4k|uhd')) ? 2160 : 0)
  // Panoramiczne filmy mają mniej linii (3840×1600), więc liczy się też szerokość.
  const h = lines >= 2000 || width >= 3000 ? 2160 : lines >= 1000 || width >= 1800 ? 1080 : lines >= 700 || width >= 1200 ? 720 : lines ? 480 : 0
  const resolution = { 2160: '4K', 1080: '1080p', 720: '720p', 480: 'SD', 0: '' }[h]

  let source = SOURCES.find(([re]) => has(tail, re))?.[1] ?? ''
  let guessed = false
  if (!source && bitrateMbps && h >= 1000) {
    // Remux 4K ma zwykle 45-90 Mb/s, remux 1080p 20-40 Mb/s; streaming rzadko przekracza 25 i 10.
    const [remux, web] = h >= 2000 ? [42, 25] : [20, 10]
    source = bitrateMbps >= remux ? 'Remux' : bitrateMbps <= web ? 'WEB' : 'Blu-ray'
    guessed = true
  }

  const tags: string[] = []
  const dv = hdr?.includes('DOVI') || has(tail, token('dv|dovi|dolby[ ._-]?vision'))
  const hdr10p = hdr === 'HDR10Plus' || has(tail, /HDR10(?:\+|Plus)/i)
  if (dv) tags.push('Dolby Vision')
  else if (hdr10p) tags.push('HDR10+')
  else if ((hdr && hdr !== 'SDR') || has(tail, token('hdr|hdr10'))) tags.push('HDR')
  if (has(tail, /atmos/i)) tags.push('Atmos')
  else if (has(tail, /dts[ ._-]?hd|dts[ ._-]?x|truehd/i)) tags.push('Dźwięk bezstratny')
  for (const [re, label] of EDITIONS) if (has(tail, re)) tags.push(label)

  return { label: [resolution, source].filter(Boolean).join(' ') || 'Wersja', source, guessed, tags, exact }
}
