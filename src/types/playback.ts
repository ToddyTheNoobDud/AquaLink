import type { FilterOptions } from './filters.ts'
import type { SerializedTrack, TrackAPI } from './tracks.ts'
import type { VoiceInfo } from './voice.ts'

export interface PlayerTrackUpdate {
  encoded?: string | null
  identifier?: string
  userData?: Record<string, unknown>
  audioTrackId?: string
}
/** PATCH fields pass through unchanged, including server extensions.
 * @example await player.updatePlayer({ paused: true, position: 15000 })
 */
export interface PlayerUpdate {
  voice?: VoiceInfo
  track?: PlayerTrackUpdate
  nextTrack?: PlayerTrackUpdate | null
  position?: number
  endTime?: number | null
  volume?: number
  paused?: boolean
  filters?: FilterOptions
  fading?: Record<string, unknown>
  crossfade?: Record<string, unknown>
  loudnessNormalizer?: boolean | Record<string, unknown>
  [field: string]: unknown
}

export interface UpdatePlayerOptions {
  guildId: string
  data: PlayerUpdate
  noReplace?: boolean
}

export interface PlayOptions {
  /** Start paused. Default: false. */
  paused?: boolean
  /** Initial position in milliseconds. */
  startTime?: number
  /** false replaces current; true preserves active playback. Omit to use queue behavior. */
  noReplace?: boolean
  /** Sent with the track and assigned to its local userData. */
  userData?: Record<string, unknown>
}
/** Server response from a player route. This is separate from the local Player instance. */
export interface RemotePlayer {
  guildId: string
  track: TrackAPI['track'] | null
  volume: number
  paused: boolean
  state: { time: number; position: number; connected: boolean; ping: number }
  voice: { [Field in keyof VoiceInfo]: VoiceInfo[Field] | null }
  filters: FilterOptions
  [field: string]: unknown
}

export interface SavedPlayerData {
  g: string
  t: string
  v: string
  u: string | SerializedTrack | null
  ud: Record<string, unknown> | null
  p: number
  ts: number
  q: Array<string | SerializedTrack>
  r: unknown
  vol: number
  pa: boolean
  pl: boolean
  nw: string | null
}
