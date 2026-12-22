/** Wycinek modeli API Jellyfina, z którego korzystamy. Nazwy pól jak na serwerze. */
export type StreamType = 'Video' | 'Audio' | 'Subtitle' | 'EmbeddedImage' | 'Data' | 'Lyric'
export type MediaStream = {
  Index: number; Type: StreamType; Codec?: string; Language?: string; Title?: string; DisplayTitle?: string
  Profile?: string; Width?: number; Height?: number; Channels?: number; BitRate?: number; VideoRangeType?: string; DvProfile?: number
  IsExternal?: boolean; IsForced?: boolean; IsDefault?: boolean; IsHearingImpaired?: boolean
  IsTextSubtitleStream?: boolean; DeliveryUrl?: string; DeliveryMethod?: string
}
export type MediaSource = {
  Id: string; Name?: string; Path?: string; Container?: string; Size?: number; Bitrate?: number; RunTimeTicks?: number
  SupportsDirectPlay?: boolean; SupportsDirectStream?: boolean; TranscodingUrl?: string
  DefaultAudioStreamIndex?: number; DefaultSubtitleStreamIndex?: number; MediaStreams?: MediaStream[]
}
export type Item = {
  Id: string; Name: string; Type: string; Overview?: string; ProductionYear?: number; RunTimeTicks?: number; Genres?: string[]
  SeriesName?: string; SeriesId?: string; SeasonId?: string; IndexNumber?: number; ParentIndexNumber?: number
  ImageTags?: Record<string, string>; BackdropImageTags?: string[]
  ParentBackdropItemId?: string; ParentBackdropImageTags?: string[]; SeriesPrimaryImageTag?: string
  ImageBlurHashes?: Record<string, Record<string, string>>
  UserData?: { PlaybackPositionTicks?: number; PlayedPercentage?: number; Played?: boolean; IsFavorite?: boolean }
  MediaSources?: MediaSource[]; CollectionType?: string
}
export type User = { Id: string; Name: string; PrimaryImageTag?: string; HasPassword?: boolean }
export type SegmentType = 'Unknown' | 'Commercial' | 'Preview' | 'Recap' | 'Outro' | 'Intro'
export type Segment = { Id?: string; Type: SegmentType; StartTicks: number; EndTicks: number }
export type PlaybackInfo = { PlaySessionId: string; MediaSources: MediaSource[]; ErrorCode?: string }

const TICKS = 10_000_000
export const toSeconds = (ticks = 0) => ticks / TICKS
export const toTicks = (seconds: number) => Math.round(seconds * TICKS)
