import type { ReleaseInput } from './smart/release'
import type { SubtitleTrack } from './smart/subtitles'

export type Title = {
  id: string; title: string; year: number; min: number; genres: string; text: string
  tone: string; glow: string
  /** Punkt kadru, który ma zostać widoczny po przycięciu do plakatu. */
  focal: string
  progress?: number; episode?: string; baked?: boolean
}
const t = (id: string, title: string, year: number, min: number, genres: string, tone: string, glow: string, focal: string, text: string, extra: Partial<Title> = {}): Title =>
  ({ id, title, year, min, genres, tone, glow, focal, text, ...extra })

export const titles: Title[] = [
  t('spring', 'Spring', 2019, 8, 'Fantasy, przygodowy', '#1c1119', '#ee6a56', '58%', 'Pasterka i jej pies stają naprzeciw prastarych duchów, żeby po długiej zimie znów mogła przyjść wiosna.', { progress: 0.42 }),
  t('sprite-fright', 'Sprite Fright', 2021, 11, 'Horror, komedia', '#04201d', '#3fd9a6', '52%', 'Grupa nastolatków jedzie do lasu na biwak i śmieci. Mieszkańcy grzybów mają na ten temat zdanie.', { progress: 0.7 }),
  t('charge', 'Charge', 2022, 5, 'Akcja, sci-fi', '#04131d', '#45cdec', '26%', 'Stary wojownik włamuje się do fabryki baterii. W świecie bez energii jedno ogniwo jest warte życia.', { baked: true }),
  t('cosmos-laundromat', 'Cosmos Laundromat', 2015, 12, 'Dramat, surrealizm', '#0c1220', '#d9648a', '66%', 'Na bezludnej wyspie zrezygnowany baran Franck spotyka sprzedawcę, który oferuje mu dowolne życie, jakiego zapragnie.', { progress: 0.18 }),
  t('sintel', 'Sintel', 2010, 15, 'Fantasy, dramat', '#1d1009', '#eb9350', '64%', 'Samotna wojowniczka przemierza świat w poszukiwaniu małego smoka, którego kiedyś uratowała.'),
  t('tears-of-steel', 'Tears of Steel', 2012, 12, 'Sci-fi', '#101920', '#94bdd6', '50%', 'Amsterdam po inwazji maszyn. Grupa naukowców odtwarza jedną rozmowę z przeszłości, żeby ocalić przyszłość.'),
  t('hero', 'Hero', 2018, 4, 'Animacja, fantasy', '#2a1711', '#f5a985', '74%', 'Rysowana w całości w Grease Pencil opowieść o wojowniczce, która musi zmierzyć się z tym, co zostawiła za sobą.'),
  t('big-buck-bunny', 'Big Buck Bunny', 2008, 10, 'Komedia, familijny', '#0f190f', '#a5cf72', '68%', 'Olbrzymi, łagodny królik ma dość trzech gryzoni i obmyśla bardzo dokładną zemstę.'),
  t('agent-327', 'Agent 327', 2017, 4, 'Akcja, komedia', '#260709', '#ff6257', '80%', 'Agent 327 idzie do fryzjera. Zakład w Amsterdamie okazuje się przykrywką, a golenie walką o życie.'),
  t('coffee-run', 'Coffee Run', 2020, 3, 'Animacja', '#1b122e', '#b996f5', '22%', 'Napędzana kofeiną dziewczyna biegnie przez wspomnienia związku, który już się skończył.'),
  t('wing-it', 'Wing It!', 2023, 4, 'Komedia', '#191b3a', '#ff8d42', '54%', 'Kot chce lecieć według instrukcji. Pies właśnie odpalił silniki. Żadne z nich nie umie latać.'),
  t('elephants-dream', 'Elephants Dream', 2006, 11, 'Surrealizm', '#1b110a', '#d09a62', '70%', 'Proog prowadzi Emo przez wnętrze nieskończonej maszyny. Tylko jeden z nich ją naprawdę widzi.'),
  t('glass-half', 'Glass Half', 2015, 3, 'Komedia', '#1a0c09', '#3fc6bb', '62%', 'Dwoje krytyków w galerii i jeden spór o to, czym właściwie jest sztuka.'),
]
export const episodes: Title[] = [
  t('caminandes-1', 'Caminandes', 2013, 2, 'Animacja, familijny', '#12202c', '#e9a55c', '50%', 'Koro próbuje przejść na drugą stronę drogi. Droga ma inne plany.', { episode: 'O1 Llama Drama' }),
  t('caminandes-2', 'Caminandes', 2013, 2, 'Animacja, familijny', '#0f1b2b', '#f59046', '52%', 'Po drugiej stronie ogrodzenia trawa jest zieleńsza, a ogrodzenie pod prądem.', { episode: 'O2 Gran Dillama', progress: 0.55 }),
  t('caminandes-3', 'Caminandes', 2016, 3, 'Animacja, familijny', '#24201c', '#ec6a48', '80%', 'Zima w Patagonii, ostatnie jagody i pingwin, który też jest głodny.', { episode: 'O3 Llamigos' }),
]
export const all = [...titles, ...episodes]
export const get = (id: string) => all.find((x) => x.id === id) ?? titles[0]

const pick = (...ids: string[]) => ids.map(get)
export const rows = [
  { name: 'Oglądaj dalej', wide: true, items: pick('spring', 'caminandes-2', 'sprite-fright', 'cosmos-laundromat') },
  { name: 'Ostatnio dodane', wide: false, items: pick('charge', 'sintel', 'hero', 'wing-it', 'tears-of-steel', 'agent-327', 'coffee-run', 'big-buck-bunny', 'elephants-dream') },
  { name: 'Następne odcinki', wide: true, items: pick('caminandes-3', 'caminandes-1') },
  { name: 'Na krótki wieczór', wide: false, items: pick('glass-half', 'coffee-run', 'agent-327', 'hero', 'big-buck-bunny', 'spring', 'sprite-fright') },
]

export type Version = ReleaseInput & { id: string; sizeGb: number; direct: boolean; note: string }
export const versionsFor = (x: Title): Version[] => {
  const n = x.title.replace(/[^\w]+/g, '.').replace(/\.$/, '')
  return [
    { id: 'a', name: `${n}.${x.year}.2160p.UHD.BluRay.REMUX.DV.HEVC.TrueHD.7.1.Atmos.mkv`, height: 2160, bitrateMbps: 68, sizeGb: 5.1, direct: true, note: 'Bez konwersji na tym urządzeniu' },
    { id: 'b', name: `${n}.${x.year}.2160p.WEB-DL.HDR.DDP5.1.H265.mkv`, height: 2160, bitrateMbps: 18, sizeGb: 1.3, direct: true, note: 'Bez konwersji na tym urządzeniu' },
    { id: 'c', name: `${n}.${x.year}.1080p.WEBRip.x264.AAC2.0.mkv`, height: 1080, bitrateMbps: 6, sizeGb: 0.4, direct: true, note: 'Dobra poza domem' },
    { id: 'd', name: `${n.toLowerCase()}_kopia_final2.mkv`, height: 1080, bitrateMbps: 27, sizeGb: 1.9, direct: false, note: 'Serwer przekonwertuje dźwięk' },
  ]
}

const pl = 'Co sprowadza cię do krainy strażników? Szukam kogoś. To niebezpieczna wyprawa dla samotnego łowcy. Jestem sama, odkąd pamiętam.'
const en = 'What brings you to the land of the gatekeepers? I am searching for someone. A dangerous quest for a lone hunter. I have been alone for as long as I can remember.'
const tr = 'Seni bekçilerin ülkesine getiren nedir? Birini arıyorum. Yalnız bir avcı için tehlikeli bir görev. Kendimi bildim bileli yalnızım.'
export const subtitleTracks: SubtitleTrack[] = [
  { index: 3, declared: 'pl', exact: 'Polish - SUBRIP - External', sample: pl },
  { index: 4, declared: 'pl', exact: 'Polish - ASS', sample: en },
  { index: 5, exact: 'Undefined - SUBRIP', sample: tr },
  { index: 6, declared: 'en', exact: 'English - SDH - SUBRIP', sdh: true, sample: `[wind howling] ${en}` },
  { index: 7, declared: 'de', exact: 'German - PGSSUB' },
]
export const audioTracks = [
  { id: 'en', label: 'Angielski', exact: 'English - TrueHD Atmos - 7.1' },
  { id: 'pl', label: 'Polski, lektor', exact: 'Lektor PL - AC3 - 5.1' },
]
const times: [number, number][] = [[12, 15], [18, 20.5], [22, 25.5], [27, 30.5]]
const split = (s: string) => s.match(/[^.?!]+[.?!]/g)!.map((x) => x.trim())
const texts: Record<string, string[]> = { pl: split(pl), en: split(en), tr: split(tr) }
export const cueAt = (lang: string | undefined, time: number) =>
  lang ? texts[lang]?.[times.findIndex(([a, b]) => time >= a && time < b)] : undefined

export const segments = { intro: [1, 11] as const, outro: 44 }
