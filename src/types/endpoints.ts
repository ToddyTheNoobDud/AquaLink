import type { FilterOptions } from './filters.ts'
import type { TrackAPI, TrackInfo } from './tracks.ts'

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH'
export interface SessionUpdate {
  resuming?: boolean
  /** Server session retention in seconds. */
  timeout?: number
}

export interface SessionInfo {
  resuming: boolean
  timeout: number
}
/** NodeLink needs an encoded track. Lavalink lyrics plugins use track.guild_id. */
export interface GetLyricsOptions {
  track: {
    encoded?: string | null
    track?: string | null
    info?: TrackInfo
    guild_id?: string
  }
  skipTrackSource?: boolean
  lang?: string
}

export interface LyricsResponse {
  source?: string
  text?: string
  lines?: Array<{
    text?: string
    line?: string
    timestamp?: number
    startTime?: number
    duration?: number
    [field: string]: unknown
  }>
  [field: string]: unknown
}
/** NodeLink mix input. Resolve identifiers first; addMixer requires encoded. */
export interface MixerOptions {
  identifier?: string
  encoded?: string
  userData?: Record<string, unknown>
  volume?: number
  requester?: unknown
}

export interface Mix {
  id?: string
  mixId?: string
  volume: number
  track?: TrackAPI['track']
  [field: string]: unknown
}

export interface SponsorBlockOptions {
  enabled?: boolean
  categories?: string[]
  actionTypes?: string[]
  skipMarginMs?: number
}

export interface SponsorBlockState extends Required<SponsorBlockOptions> {
  segments: Array<Record<string, unknown>>
  lastSkippedUuid: string | null
}
/** NodeLink stream input. Consume or cancel the Response body returned by loadStream. */
export interface StreamOptions {
  encodedTrack: string
  volume?: number
  position?: number
  filters?: FilterOptions
}
/** Compact v3 JSONL record written by savePlayer. Voice credentials aren't stored here. */
export interface AquaError extends Error {
  statusCode?: number
  statusMessage?: string
  body?: unknown
}

export interface RoutePlannerStatus {
  class:
    | 'RotatingIpRoutePlanner'
    | 'NanoIpRoutePlanner'
    | 'RotatingNanoIpRoutePlanner'
    | 'BalancingIpRoutePlanner'
    | null
  details: {
    ipBlock: { type: 'Inet4Address' | 'Inet6Address'; size: string }
    failingAddresses: Array<{
      failingAddress: string
      failingTimestamp: number
      failingTime: string
    }>
    rotateIndex?: string
    ipIndex?: string
    currentAddress?: string
    currentAddressIndex?: string
    blockIndex?: string
  } | null
}
