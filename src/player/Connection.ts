import type Aqua from '../aqua/Aqua.ts'
import type {
  ConnectionOptions,
  PlayerUpdate,
  VoiceServerUpdate,
  VoiceStateUpdate
} from '../types/shared.ts'
import type Player from './Player.ts'
import { voiceCredentials } from './voice.ts'

/** Collects Discord voice credentials and sends them to the player's node.
 * The bot forwards packets through Aqua.updateVoiceState; either packet order works.
 * Recovery can be requested explicitly through attemptResume.
 */
export default class Connection {
  public aqua: Aqua
  public player: Player
  public endpoint: string | null = null
  public token: string | undefined
  public sessionId: string | undefined
  public guildId: string | undefined
  public connected = false
  private pendingJoin: ReturnType<typeof Promise.withResolvers<void>> | null =
    null
  private voiceRevision = 0
  private submittedRevision = -1
  private recovery: 'fresh' | 'leaving' | 'waiting-server' | null = null
  private voiceUpdatePromise: Promise<void> | null = null

  constructor(aqua: Aqua, player: Player)
  constructor(player: Player)
  constructor(aquaOrPlayer: Aqua | Player, player?: Player) {
    this.player = player ?? (aquaOrPlayer as Player)
    this.aqua = player ? (aquaOrPlayer as Aqua) : this.player.aqua
    this.guildId = this.player.guildId
  }

  get voiceChannel() {
    return this.player.voiceChannel
  }

  /** Current credentials; some fields are empty before joining. Don't log this object. */
  getVoiceInfo() {
    return {
      endpoint: this.endpoint,
      token: this.token,
      sessionId: this.sessionId,
      guildId: this.guildId,
      channelId: this.player.voiceChannel
    }
  }

  /** Playback may request a fresh allocation after a terminal close. */
  get needsFreshVoice() {
    return this.recovery === 'fresh' || this.recovery === 'waiting-server'
  }

  /** Wait for both Discord credentials and a connected player on the node. */
  async joinVoice(options: ConnectionOptions) {
    if (this.pendingJoin) {
      await this.pendingJoin.promise
      return this
    }
    const sameChannel =
      this.guildId === options.guildId &&
      this.player.voiceChannel === options.voiceChannel
    if (sameChannel && this.connected) {
      return this
    }
    if (sameChannel && this.recovery === 'waiting-server') {
      // Discord will allocate a replacement. Do not reconnect to the old endpoint.
      await this.waitForVoice()
      return this
    }
    if (sameChannel && voiceCredentials(this)) {
      await this.attemptResume()
      return this
    }

    // Rejoining the same channel can be a no-op on the Gateway. Wait for the
    // intentional leave echo before requesting a new session and server.
    const leaveFirst = sameChannel && this.recovery === 'fresh'
    this.reset()
    this.guildId = options.guildId
    this.player.voiceChannel = options.voiceChannel
    this.recovery = leaveFirst ? 'leaving' : null
    await this.waitForVoice(() =>
      this.aqua.send({
        op: 4,
        d: {
          guild_id: options.guildId,
          channel_id: leaveFirst ? null : options.voiceChannel,
          self_deaf: options.deaf ?? true,
          self_mute: options.mute ?? false
        }
      })
    )
    return this
  }

  private async waitForVoice(start?: () => Promise<void>) {
    const pending = Promise.withResolvers<void>()
    this.pendingJoin = pending
    const timeout = setTimeout(
      () => pending.reject(new Error('Discord voice connection timed out.')),
      this.aqua.options?.voiceTimeout ?? 15000
    )
    try {
      await Promise.all([pending.promise, start?.()])
    } catch (error) {
      if (this.pendingJoin === pending) {
        if (this.recovery === 'leaving') {
          this.recovery = 'fresh'
        } else if (!this.recovery) {
          this.reset()
        }
      }
      throw error
    } finally {
      clearTimeout(timeout)
      if (this.pendingJoin === pending) {
        this.pendingJoin = null
      }
    }
  }

  /** Drop rejected credentials without discarding the player or its queue. */
  socketClosed(code?: number) {
    this.connected = false
    // The old socket may close during an intentional leave or reallocation.
    if (this.recovery === 'leaving' || this.recovery === 'waiting-server') {
      return
    }
    if (code === 4015 || code === 4006 || code === 4009) {
      this.endpoint = null
      this.token = undefined
      this.voiceRevision++
      this.recovery = 'fresh'
    }
    this.pendingJoin?.reject(
      new Error(`Voice socket closed (${code ?? 'unknown'}).`)
    )
  }

  /** Ignore confirmations from a superseded join or a closed voice socket. */
  setNodeConnected(connected: boolean) {
    if (
      connected &&
      (this.recovery || this.submittedRevision !== this.voiceRevision)
    ) {
      return
    }
    this.connected = connected
    if (connected && !this.voiceUpdatePromise) {
      this.pendingJoin?.resolve()
    }
  }

  /** Accept VOICE_SERVER_UPDATE data. Identical credentials don't send another PATCH. */
  async setServerUpdate(data: VoiceServerUpdate) {
    if (this.recovery === 'leaving') {
      return
    }
    if (
      data.endpoint !== null &&
      this.endpoint === data.endpoint &&
      this.token === data.token &&
      this.guildId === data.guild_id
    ) {
      return
    }
    this.recovery = data.endpoint ? null : 'waiting-server'
    this.endpoint = data.endpoint
    this.token = data.endpoint ? data.token : undefined
    this.guildId = data.guild_id
    this.connected = false
    this.voiceRevision++
    await this.updateVoice()
  }

  /** Accept the bot's VOICE_STATE_UPDATE data. Moves update the channel; a kick destroys Player. */
  async setStateUpdate(data: VoiceStateUpdate) {
    if (this.recovery === 'leaving') {
      if (data.channel_id === null) {
        this.recovery = null
        if (this.pendingJoin) {
          try {
            await this.player.send({})
          } catch (error) {
            this.pendingJoin?.reject(error)
          }
        }
      }
      return
    }
    if (data.channel_id === null) {
      // disconnect() clears our join before its gateway echo reaches this handler.
      const wasInVoice =
        this.sessionId !== undefined || this.pendingJoin !== null
      this.reset(
        new Error('The bot left voice before the connection completed.')
      )
      this.player.voiceChannel = undefined
      this.player.current = null
      this.player.playing = false
      this.player.paused = false
      if (wasInVoice) {
        await this.player.destroy()
      }
      return
    }
    const oldChannel = this.player.voiceChannel
    this.player.deaf = data.self_deaf ?? this.player.deaf
    this.player.mute = data.self_mute ?? this.player.mute
    if (this.sessionId === data.session_id && oldChannel === data.channel_id) {
      return
    }
    this.sessionId = data.session_id
    this.player.voiceChannel = data.channel_id
    this.connected = false
    this.voiceRevision++
    if (oldChannel && oldChannel !== data.channel_id) {
      this.player.emit('playerMove', oldChannel, data.channel_id)
      this.aqua.emit('playerMove', oldChannel, data.channel_id)
    }
    await this.updateVoice()
  }

  private async updateVoice(restore?: PlayerUpdate): Promise<void> {
    if (this.voiceUpdatePromise) {
      await this.voiceUpdatePromise
      // A complete packet may arrive while an incomplete attempt is finishing.
      if (this.submittedRevision !== this.voiceRevision) {
        await this.updateVoice()
      }

      return
    }

    this.voiceUpdatePromise = this.applyVoiceUpdates(restore)

    try {
      await this.voiceUpdatePromise
    } catch (error) {
      this.connected = false
      this.pendingJoin?.reject(error)
      if (!this.pendingJoin) {
        throw error
      }
    } finally {
      this.voiceUpdatePromise = null
      if (this.connected) {
        this.pendingJoin?.resolve()
      }
    }
  }

  private async applyVoiceUpdates(restore?: PlayerUpdate) {
    // A packet arriving during the request can replace the credentials.
    while (!this.player.destroyed && this.guildId) {
      const voice = voiceCredentials(this)
      if (!voice) {
        return
      }

      const revision = this.voiceRevision
      this.submittedRevision = revision
      const response = await this.player.updatePlayer(
        { ...restore, voice },
        !restore
      )
      restore = undefined

      if (revision === this.voiceRevision) {
        if (response?.state?.connected) {
          this.connected = true
        }

        return
      }
    }
  }

  /** Resend complete stored credentials. Returns false when they aren't available.
   * This doesn't send a Discord join request and never runs on a timer.
   * @example const connected = await player.connection.attemptResume()
   */
  async attemptResume(restore?: PlayerUpdate) {
    if (this.pendingJoin) {
      await this.pendingJoin.promise
      return this.connected
    }

    if (!this.guildId || !voiceCredentials(this)) {
      return false
    }

    this.connected = false
    this.voiceRevision++
    await this.waitForVoice(() => this.updateVoice(restore))

    return this.connected
  }

  /** Alias for attemptResume. The legacy force argument has no effect. */
  async resendVoiceUpdate(_force = false) {
    return this.attemptResume()
  }

  private reset(error?: Error) {
    this.recovery = null
    this.voiceRevision++
    this.connected = false
    this.endpoint = null
    this.token = undefined
    this.sessionId = undefined
    if (error) {
      this.pendingJoin?.reject(error)
    }
  }

  /** Clear credentials, cancel a pending join and wait for any voice PATCH to settle.
   * Doesn't leave Discord by itself; Player owns that operation.
   */
  async destroy() {
    this.reset(new Error('Voice connection destroyed.'))
    this.pendingJoin = null
    // A voice PATCH already accepted by fetch must settle before remote deletion.
    await this.voiceUpdatePromise?.catch(() => {})
  }
}
