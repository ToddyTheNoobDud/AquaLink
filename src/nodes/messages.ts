import type { PlayerEventPayload } from '../shared/Events.ts'
import type { RemotePlayer, TrackData } from '../types/shared.ts'
import type Node from './Node.ts'

export interface WebsocketPayload {
  op?: string
  type?: string
  guildId?: string
  sessionId?: string
  resumed?: boolean
  state?: RemotePlayer['state']
  track?: TrackData
  cpu?: { nodelinkLoad?: number; lavalinkLoad?: number }
  [field: string]: unknown
}

function findPlayer(node: Node, guildId?: string) {
  if (!guildId) {
    return null
  }

  const player = node.aqua.players.get(guildId)

  return player?.node === node && !player.destroyed ? player : null
}

export function handlePlayerUpdate(node: Node, parsed: WebsocketPayload) {
  node.aqua.logger.debug(
    { node: node.name, guildId: parsed.guildId },
    'Received a player update.'
  )
  const player = findPlayer(node, parsed.guildId)
  if (!player || !parsed.state) {
    return
  }

  player.position = parsed.state.position
  player.timestamp = parsed.state.time
  player.ping = parsed.state.ping
  player.connection.setNodeConnected(parsed.state.connected)
  player.emit('playerUpdate', parsed)
  node.aqua.emit('playerUpdate', player, parsed)
}

export async function handleEvent(node: Node, parsed: WebsocketPayload) {
  node.aqua.logger.debug(
    { node: node.name, type: parsed.type, guildId: parsed.guildId },
    'Received a player event.'
  )
  node.emit('event', parsed)
  node.aqua.emit('nodeEvent', node, parsed)

  if (typeof parsed.type !== 'string' || typeof parsed.guildId !== 'string') {
    return
  }

  const player = findPlayer(node, parsed.guildId)
  await player?.handleEvents(parsed as PlayerEventPayload)
}

export function handleLyrics(node: Node, op: string, parsed: WebsocketPayload) {
  const player = findPlayer(node, parsed.guildId)
  if (!player) {
    return
  }

  player.emit(op, player.current, parsed)
  node.aqua.emit(op, player, player.current, parsed)
}
