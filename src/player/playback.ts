import type Track from '../shared/Track.ts'
import type { PlayerUpdate, PlayOptions, QueueLike } from '../types/shared.ts'
import type Player from './Player.ts'

function playbackUpdate(player: Player, next: Track, options: PlayOptions) {
  const userData = options.userData ?? next.userData
  const data: PlayerUpdate = {
    track: { encoded: next.encoded, ...(userData ? { userData } : {}) },
    paused: options.paused ?? false
  }

  if (player.volume !== 100) {
    data.volume = player.volume
  }

  if (options.startTime !== undefined) {
    data.position = options.startTime
  }

  return data
}

// A node event can replace the current track while the request is in flight.
export async function playTrack(
  player: Player,
  next: Track,
  options: PlayOptions,
  noReplace: boolean,
  queue?: QueueLike
) {
  const previous = player.current
  const wasPlaying = player.playing
  player.current = next
  player.playing = true

  try {
    const data = playbackUpdate(player, next, options)
    await player.updatePlayer(data, noReplace)

    if (player.destroyed) {
      return
    }

    if (queue?.at(0) === next) {
      queue.dequeue()
    }

    if (player.current === next) {
      player.paused = options.paused ?? false
      player.position = options.startTime ?? 0
    }
  } catch (error) {
    if (player.current === next) {
      player.current = previous
      player.playing = wasPlaying
    }

    throw error
  }
}
