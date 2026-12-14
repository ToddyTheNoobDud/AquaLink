import type Node from '../nodes/Node.ts'
import type Track from '../shared/Track.ts'

export type SearchSource =
  | 'ytsearch'
  | 'ytmsearch'
  | 'scsearch'
  | 'spsearch'
  | (string & {})

/** Server track metadata. Times and lengths use milliseconds. Extra source fields pass through. */
export interface TrackInfo {
  identifier: string
  isSeekable: boolean
  author: string
  length: number
  isStream: boolean
  position: number
  title: string
  uri: string | null
  artworkUrl: string | null
  isrc: string | null
  sourceName: string
  [field: string]: unknown
}
/** Payload accepted by Track. An unresolved item can omit encoded and resolve later by URI. */
export interface TrackData {
  encoded?: string | null
  track?: string | null
  info: TrackInfo
  pluginInfo?: Record<string, unknown>
  userData?: Record<string, unknown> | null
  playlist?: PlaylistInfo | null
  requester?: unknown
  node?: Node | null
  nodes?: Node | null
}

export interface TrackAPI {
  track: TrackData & { encoded: string }
}

export interface PlaylistInfo {
  name: string
  selectedTrack?: number
  thumbnail?: string | null
  [field: string]: unknown
}

export interface LavalinkException {
  message: string | null
  severity: string
  cause: string
  [field: string]: unknown
}

export type LoadType = 'track' | 'playlist' | 'search' | 'empty' | 'error'
export type LoadResult = (
  | { loadType: 'search'; data: TrackAPI['track'][] }
  | { loadType: 'track'; data: TrackAPI['track'] }
  | {
      loadType: 'playlist'
      data: {
        info: PlaylistInfo
        tracks: TrackAPI['track'][]
        pluginInfo?: Record<string, unknown>
      }
    }
  | { loadType: 'empty'; data: Record<string, never> | null }
  | { loadType: 'error'; data: LavalinkException }
) & { pluginInfo?: Record<string, unknown> }
/** Object-form resolve input. URLs and explicit source prefixes pass through unchanged.
 * @example await aqua.resolve({ query: 'artist song', source: 'scsearch', requester: user })
 */
export interface ResolveOptions {
  query: string
  source?: SearchSource
  requester?: unknown
  nodes?: string | Node | Node[]
}
/** Object-form result. Empty/error loads have no tracks; inspect exception for server errors. */
export interface ResolveResponse {
  loadType: LoadType
  exception: LavalinkException | null
  playlistInfo: PlaylistInfo | null
  pluginInfo: Record<string, unknown>
  tracks: Track[]
}

export interface TrackResolutionOptions {
  platform?: SearchSource
  node?: Node
  toFront?: boolean
}

export type SerializedTrack = TrackData
