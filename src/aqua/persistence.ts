import { randomUUID } from 'node:crypto'
import { readFile, rename, unlink, writeFile } from 'node:fs/promises'
import type Player from '../player/Player.ts'
import type Track from '../shared/Track.ts'
import type { SavedPlayerData, TrackData } from '../types/shared.ts'
import type Aqua from './Aqua.ts'

export async function savePlayers(aqua: Aqua, filePath: string) {
  const limit = aqua.options.maxQueueSave ?? 10
  const serialize = (track: Track) =>
    aqua.persistTracks === 'full' ? track.toJSON() : track.uri
  const nodeSessions = Object.fromEntries(
    Array.from(aqua.nodesMap.values())
      .filter((node) => node.sessionId)
      .map((node) => [node.name, node.sessionId])
  )
  const lines = [JSON.stringify({ type: 'node_sessions', data: nodeSessions })]

  for (const player of aqua.players.values()) {
    if (!player.guildId || !player.voiceChannel || player.destroyed) {
      continue
    }

    const queue = player.hasQueue ? player.queue.toArray().slice(0, limit) : []
    const record: SavedPlayerData = {
      g: player.guildId,
      t: player.textChannel ?? '',
      v: player.voiceChannel,
      u: player.current ? serialize(player.current) : null,
      ud: player.current?.userData ?? null,
      p: player.position,
      ts: Date.now(),
      q: queue.map(serialize).filter((track) => track !== null),
      r: player.current?.toJSON().requester ?? null,
      vol: player.volume,
      pa: player.paused,
      pl: player.playing,
      nw: null
    }
    lines.push(JSON.stringify(record))
  }

  const temporary = `${filePath}.${randomUUID()}.tmp`

  try {
    await writeFile(temporary, `${lines.join('\n')}\n`, { flag: 'wx' })
    await rename(temporary, filePath)
  } catch (error) {
    await unlink(temporary).catch(() => {})
    throw error
  }
}

export async function readPlayers(filePath: string) {
  const content = await readFile(filePath, 'utf8')
  const players: SavedPlayerData[] = []

  for (const line of content.split(/\r?\n/)) {
    if (!line.trim()) {
      continue
    }

    const record = JSON.parse(line)
    if (record?.type === 'node_sessions') {
      continue
    }

    if (
      typeof record?.g !== 'string' ||
      typeof record.v !== 'string' ||
      !Array.isArray(record.q)
    ) {
      throw new TypeError('Invalid saved player.')
    }
    players.push(record)
  }

  return players
}

export async function restoreTracks(
  player: Player,
  record: SavedPlayerData,
  limit: number,
  restore: (value: string | TrackData) => Promise<Track | undefined>
) {
  const current = record.u ? await restore(record.u) : null

  for (const entry of record.q.slice(0, limit)) {
    const track = await restore(entry)
    if (track) {
      player.queue.add(track)
    }
  }

  if (!current) {
    return
  }

  current.userData = record.ud
  if (record.pl) {
    await player.playNext(current, { paused: record.pa, startTime: record.p })

    return
  }

  player.current = current
  player.position = record.p
  player.paused = record.pa
}
