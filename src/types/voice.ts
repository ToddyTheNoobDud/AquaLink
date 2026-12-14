export interface VoiceUpdatePayload {
  op: 4
  d: {
    guild_id: string
    channel_id: string | null
    self_deaf: boolean
    self_mute: boolean
  }
}

export interface VoiceStateUpdate {
  guild_id?: string
  user_id: string
  session_id: string
  channel_id: string | null
  self_deaf?: boolean
  self_mute?: boolean
}

export interface VoiceServerUpdate {
  guild_id: string
  token: string
  endpoint: string | null
}

export type VoicePacket =
  | { t: 'VOICE_STATE_UPDATE'; d: VoiceStateUpdate }
  | { t: 'VOICE_SERVER_UPDATE'; d: VoiceServerUpdate }
/** Credentials sent to the node. Keep these out of logs and saved player records. */
export interface VoiceInfo {
  token: string
  endpoint: string
  sessionId: string
  channelId: string
}
