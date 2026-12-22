/** Silnik na Apple TV sam otwiera kontenery i napisy, więc serwer ma oddać oryginał; HLS to tylko koło ratunkowe. */
export const nativePlayerProfile = {
  Name: 'kindajellyfin TV',
  MaxStreamingBitrate: 400_000_000,
  MaxStaticBitrate: 400_000_000,
  DirectPlayProfiles: [{ Type: 'Video' }, { Type: 'Audio' }],
  TranscodingProfiles: [{
    Type: 'Video', Context: 'Streaming', Protocol: 'hls', Container: 'mp4', VideoCodec: 'hevc,h264', AudioCodec: 'eac3,ac3,aac',
    MaxAudioChannels: '8', MinSegments: 2, BreakOnNonKeyFrames: false,
  }],
  ContainerProfiles: [],
  CodecProfiles: [],
  SubtitleProfiles: ['srt', 'subrip', 'ass', 'ssa', 'vtt', 'webvtt', 'mov_text', 'pgssub', 'dvdsub', 'dvbsub'].flatMap((Format) => [
    { Format, Method: 'Embed' }, { Format, Method: 'External' },
  ]),
}

/** Co potwierdziła przeglądarka. `video` i `audio` to nazwy kodeków Jellyfina. */
export type BrowserCan = { video: string[]; audio: string[]; mkv: boolean; webm: boolean; channels: number }

/** Przeglądarka otwiera mało kontenerów, więc serwer przepakowuje resztę do HLS, a przelicza dopiero to, czego nie zna. */
export function browserProfile(can: BrowserCan) {
  const mp4Video = can.video.filter((c) => c !== 'vp8')
  const list = (all: string[], only: string[]) => all.filter((c) => only.includes(c)).join(',')
  const is = (Property: string, Condition: string, Value: string) => ({ Property, Condition, Value, IsRequired: false })
  const HDR = 'SDR|HDR10|HDR10Plus|HLG|DOVIWithHDR10|DOVIWithHDR10Plus|DOVIWithHLG|DOVIWithSDR|DOVIWithEL|DOVIWithELHDR10Plus'
  return {
    Name: 'kindajellyfin web',
    MaxStreamingBitrate: 400_000_000,
    MaxStaticBitrate: 400_000_000,
    DirectPlayProfiles: [
      { Type: 'Video', Container: 'mp4,m4v', VideoCodec: mp4Video.join(','), AudioCodec: list(can.audio, ['aac', 'mp3', 'ac3', 'eac3', 'flac', 'opus']) },
      ...(can.webm ? [{ Type: 'Video', Container: 'webm', VideoCodec: list(can.video, ['vp8', 'vp9', 'av1']), AudioCodec: list(can.audio, ['opus', 'vorbis']) }] : []),
      ...(can.mkv ? [{ Type: 'Video', Container: 'mkv', VideoCodec: can.video.join(','), AudioCodec: can.audio.join(',') }] : []),
    ],
    // Pierwszy kodek na liście jest celem przeliczania, pozostałe serwer może tylko skopiować.
    TranscodingProfiles: [{
      Type: 'Video', Context: 'Streaming', Protocol: 'hls', Container: 'mp4', VideoCodec: ['h264', ...mp4Video.filter((c) => c === 'hevc' || c === 'av1')].join(','),
      AudioCodec: ['aac', ...can.audio.filter((c) => ['mp3', 'ac3', 'eac3', 'flac', 'opus'].includes(c))].join(','),
      MaxAudioChannels: String(can.channels > 2 ? 6 : 2), MinSegments: 1, BreakOnNonKeyFrames: false,
    }],
    ContainerProfiles: [],
    CodecProfiles: [
      // Przeglądarka gra zawsze pierwszą ścieżkę z pliku.
      { Type: 'VideoAudio', Conditions: [is('IsSecondaryAudio', 'Equals', 'false')] },
      { Type: 'Video', Codec: 'h264', Conditions: [is('VideoProfile', 'EqualsAny', 'high|main|baseline|constrained baseline|constrained high'), is('VideoBitDepth', 'LessThanEqual', '8'), is('VideoLevel', 'LessThanEqual', '52'), is('VideoRangeType', 'EqualsAny', 'SDR')] },
      // Sam Dolby Vision bez warstwy HDR10 (profil 5) wychodzi w przeglądarce zielono-fioletowy.
      { Type: 'Video', Codec: 'hevc', Conditions: [is('VideoProfile', 'EqualsAny', 'main|main 10'), is('VideoLevel', 'LessThanEqual', '183'), is('VideoRangeType', 'EqualsAny', HDR)] },
      { Type: 'Video', Codec: 'av1', Conditions: [is('VideoProfile', 'EqualsAny', 'main'), is('VideoRangeType', 'EqualsAny', HDR)] },
    ],
    SubtitleProfiles: ['vtt', 'ass', 'ssa', 'pgssub'].map((Format) => ({ Format, Method: 'External' })),
  }
}
/** Napisy, które serwer musi wtopić w obraz: graficzne inne niż PGS. */
export const burned = (s?: { IsTextSubtitleStream?: boolean; Codec?: string }) => !!s && s.IsTextSubtitleStream === false && !/pgs/i.test(s.Codec ?? '')
