import { describe, expect, it } from 'vitest'
import { parseRelease } from './release'
import { describeSubtitle, detectLanguage } from './subtitles'
import { subtitleTracks } from '../data'

const label = (name: string, extra = {}) => parseRelease({ name, ...extra }).label

describe('rozpoznawanie wersji', () => {
  it.each([
    ['Film.2019.2160p.UHD.BluRay.REMUX.DV.HDR10.HEVC.TrueHD.7.1.Atmos-GRP.mkv', '4K Remux'],
    ['Film.2019.1080p.BluRay.x265.10bit-GRP.mkv', '1080p Blu-ray'],
    ['Film.2019.1080p.WEBRip.x264.AAC2.0.mkv', '1080p WEBRip'],
    ['Film (2019) - 2160p WEB-DL DDP5.1.mkv', '4K WEB-DL'],
    ['Film.2019.1080p.AMZN.WEB.H264-GRP.mkv', '1080p WEB-DL'],
    ['Film.2004.DVDRip.XviD.avi', 'DVD'],
    ['Film.2010.720p.HDTV.x264.mkv', '720p Nagranie z TV'],
    ['Film.2010.1080p.BDRemux.mkv', '1080p Remux'],
  ])('%s', (name, want) => expect(label(name)).toBe(want))

  it('nie bierze słów z tytułu za źródło', () => {
    expect(label('Madame.Web.2024.1080p.BluRay.x264.mkv')).toBe('1080p Blu-ray')
    expect(label('Cam.2018.1080p.WEB-DL.mkv')).toBe('1080p WEB-DL')
  })
  it('zgaduje po przepływności i to oznacza', () => {
    const r = parseRelease({ name: 'film_final.mkv', height: 2160, bitrateMbps: 61 })
    expect([r.label, r.guessed]).toEqual(['4K Remux', true])
    expect(parseRelease({ name: 'film.mkv', height: 1080, bitrateMbps: 6 }).label).toBe('1080p WEB')
  })
  it('wykrywa Dolby Vision i Atmos', () => {
    expect(parseRelease({ name: 'F.2019.2160p.BluRay.REMUX.DV.TrueHD.Atmos.mkv' }).tags).toEqual(['Dolby Vision', 'Atmos'])
  })
})

describe('rozpoznawanie napisów', () => {
  const by = (i: number) => describeSubtitle(subtitleTracks[i])
  it('poprawia angielskie opisane jako polskie', () => expect(by(1)).toMatchObject({ label: 'Angielskie', status: 'poprawiony' }))
  it('uzupełnia brakujący język', () => expect(by(2)).toMatchObject({ label: 'Tureckie', status: 'uzupełniony' }))
  it('zostawia poprawne', () => expect(by(0)).toMatchObject({ label: 'Polskie', status: 'zgodny' }))
  it('nie zgaduje bez treści', () => expect(describeSubtitle({ index: 9, declared: 'de', exact: 'PGS' }).status).toBe('niesprawdzony'))
  it('nie zgaduje z kilku słów', () => expect(detectLanguage('OK. No!')).toBeUndefined())
})
