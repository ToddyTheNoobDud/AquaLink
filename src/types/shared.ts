import type Node from '../nodes/Node.ts'
import type Connection from '../player/Connection.ts'
import type Filters from '../player/Filters.ts'
import type Player from '../player/Player.ts'
import type PlayerEvents from '../player/PlayerEvents.ts'
import type Queue from '../player/Queue.ts'
import type Rest from '../rest/Rest.ts'
import type Track from '../shared/Track.ts'
import type { SearchSource } from './tracks.ts'
import type { VoiceUpdatePayload } from './voice.ts'

export type * from './endpoints.ts'
export type * from './filters.ts'
export type * from './playback.ts'
export type * from './tracks.ts'
export type * from './voice.ts'

export type LoopMode = 0 | 1 | 2
export type LoopModeName = 'none' | 'track' | 'queue'

export type LoadBalancerStrategy = 'leastLoad' | 'random'

/** The built-in stdout logger and bot-owned loggers share these methods. */
export interface Logger {
  info(fieldsOrMessage: object | string, message?: string): void
  debug(fieldsOrMessage: object | string, message?: string): void
  error(fieldsOrMessage: object | string, message?: string): void
}

export type LogLevel =
  | 'trace'
  | 'debug'
  | 'info'
  | 'warn'
  | 'error'
  | 'fatal'
  | 'silent'

/** Supply subclasses from your bot before anything is created.
 * @example new Aqua(client, nodes, { structures: { Player: MyPlayer } })
 */
export interface Structures {
  Node: typeof Node
  Rest: typeof Rest
  Player: typeof Player
  Queue: typeof Queue
  Connection: typeof Connection
  PlayerEvents: typeof PlayerEvents
  Filters: typeof Filters
  Track: typeof Track
}
/** Waiting-track storage used by Player. Methods are synchronous.
 * Use options.queue as a factory when each player needs its own custom queue.
 */
export interface QueueLike {
  /** Number of waiting tracks. Current stays on Player. */
  readonly size: number
  /** Append references in playback order. */
  add(...tracks: Track[]): unknown
  /** Read without removing. Return null or undefined when the index is missing. */
  at(index: number): Track | null | undefined
  /** Remove the first waiting track, or return undefined when empty. */
  dequeue(): Track | undefined
  /** Drop queue references. Shared Track objects should remain usable. */
  clear(): void
  /** Return a snapshot of the waiting order. */
  toArray(): Track[]
  /** Optional; player.shuffle() delegates here when provided. */
  shuffle?(): unknown
}
/** Defaults are usable; recovery and recommendation policies are opt-in.
 * @example { lazyloadPlayer: true, send: packet => gateway.send(packet) }
 */
export interface AquaOptions {
  /** false by default. true delays Queue creation until it is accessed or needed.
   * Current stays on Player; reading hasQueue doesn't allocate a queue.
   * @example { lazyloadPlayer: true }
   */
  lazyloadPlayer?: boolean
  /** Forward gateway op 4 through the guild's shard. Required for joining voice. */
  send?: (payload: VoiceUpdatePayload) => void | Promise<void>
  /** Your logger instance. Omit it to use the built-in process.stdout logger.
   * Methods accept a string or (fields, message). Your logger owns filtering.
   * @example { logger: client.logger }
   */
  logger?: Logger
  /** Default level is info; silent disables output. Ignored when you supply logger. */
  logging?: { level?: LogLevel }
  /** Retry defaults: infiniteReconnects=false, maxRetries=10. */
  nodeConfigs?: { infiniteReconnects?: boolean; maxRetries?: number }
  /** Override classes before the corresponding instances are created. */
  structures?: Partial<Structures>
  /** false disables waiting tracks. A factory creates separate storage per player.
   * Passing one instance shares it across players, so use that only intentionally.
   * @example { queue: () => new MyQueue() }
   */
  queue?: QueueLike | false | ((player: Player) => QueueLike)
  /** Search prefix for plain queries. Default: ytsearch. URLs pass through. */
  defaultSearchPlatform?: SearchSource
  /** Default: leastLoad. Applies when choosing a node, without moving existing players. */
  loadBalancer?: LoadBalancerStrategy
  /** false by default. Resume server sessions and rebuild players if that session expired.
   * This doesn't rejoin Discord after a kick or move players between nodes.
   */
  autoResume?: boolean
  /** Server session retention in seconds when autoResume is enabled. Default: 60. */
  resumeTimeout?: number
  /** Legacy shorthand; nodeConfigs.infiniteReconnects takes precedence. Default: false. */
  infiniteReconnects?: boolean
  /** false by default. true destroys the player after the waiting queue ends. */
  leaveOnEnd?: boolean
  /** savePlayer stores URLs by default; full stores track payloads. */
  persistTracks?: 'uri' | 'full'
  /** Maximum waiting tracks saved per player. Default: 10. */
  maxQueueSave?: number
  /** Maximum waiting tracks loaded per player. Default: 20. */
  maxTracksRestore?: number
  /** Response-header deadline in ms. Default: 15000. Bodies stay alive until consumed/cancelled. */
  restTimeout?: number
  /** Discord voice join deadline in ms, including the node voice PATCH. Default: 15000. */
  voiceTimeout?: number
  /** Replace built-in Spotify, SoundCloud and YouTube selection. Return null to end playback.
   * Without a callback, player.setAutoplay(true) enables the built-in policy.
   * @example { autoplay: async player => chooseTrack(player.previous) }
   */
  autoplay?: (player: Player) => Track | null | Promise<Track | null>
}

export interface NodeOptions {
  /** Hostname without a URL scheme or path. */
  host: string
  /** Registry key; defaults to host. Names must be unique within Aqua. */
  name?: string
  /** Default: 2333. Numeric strings from environment variables are accepted. */
  port?: number | string
  /** Server password. Takes precedence over auth. */
  password?: string
  /** v3 name for password. */
  auth?: string
  /** true uses HTTPS/WSS. Default: false. */
  ssl?: boolean
  /** Previous server session to request when reconnecting. Not Discord's session ID. */
  sessionId?: string
}
/** Per-node constructor overrides. Aqua options supply the defaults. */
export interface NodeAdditionalOptions {
  /** Server resuming timeout in seconds. */
  resumeTimeout?: number
  autoResume?: boolean
  /** Base reconnect delay in ms. Default: 5000; backoff caps at 420000. */
  reconnectTimeout?: number
  /** Retry limit unless infiniteReconnects is enabled. Default: 10. */
  reconnectTries?: number
  infiniteReconnects?: boolean
  /** Per-node REST response-header deadline in ms. Overrides Aqua's restTimeout. */
  timeout?: number
}
/** Guild/channel IDs are strings. Creation waits for the Discord voice handshake. */
export interface ConnectionOptions {
  guildId: string
  voiceChannel: string
  textChannel?: string
  /** Defaults to true. */
  deaf?: boolean
  /** Defaults to false. */
  mute?: boolean
  /** Initial player volume. Default: 100. */
  defaultVolume?: number
  /** Per-player queue override. false/null disables waiting tracks. */
  queue?: QueueLike | false | null
}

export interface PlayerOptions extends ConnectionOptions {
  loop?: LoopMode | LoopModeName
}
