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
