import type Track from '../shared/Track.ts'
import type Player from './Player.ts'

/** Use the previous source where possible. All lookups go through the player's node. */
export async function getAutoplayTrack(player: Player): Promise<Track | null> {
  const previous = player.previous
  if (!previous) {
    return null
  }

  switch (previous.sourceName) {
    case 'spotify':
      return spotifyAutoplay(player, previous)
    case 'soundcloud':
      return soundcloudAutoplay(player, previous)
    default:
      return youtubeAutoplay(player, previous)
  }
}

async function search(
  player: Player,
  previous: Track,
  query: string,
  source?: string
) {
  if (!query) {
    return []
  }

  const result = await player.aqua.resolve({
    query,
    source,
    requester: previous.requester,
    nodes: player.node
  })

  return result.tracks
}

function searchTitle(track: Track) {
  return [track.author, track.title].filter(Boolean).join(' - ')
}

async function soundcloudAutoplay(player: Player, previous: Track) {
  if (!previous.author) {
    return null
  }

  // SoundCloud has no standard recommendation prefix. Search the artist instead.
  const tracks = await search(player, previous, `scsearch:${previous.author}`)

  return (
    tracks.find(
      (track) =>
        track.sourceName === 'soundcloud' &&
        track.identifier &&
        track.identifier !== previous.identifier
    ) ?? null
  )
}

function isYoutube(track: Track) {
  return track.sourceName === 'youtube' || track.sourceName === 'ytmusic'
}

async function youtubeAutoplay(player: Player, previous: Track) {
  let seed: Track | undefined = previous
  if (!isYoutube(previous)) {
    const tracks = await search(
      player,
      previous,
      searchTitle(previous),
      'ytmsearch'
    )
    seed = tracks.find(isYoutube)
  }

  if (!seed?.identifier) {
    return null
  }

  const identifier = encodeURIComponent(seed.identifier)
  const query = `https://www.youtube.com/watch?v=${identifier}&list=RD${identifier}`
  const tracks = await search(player, previous, query)

  return (
    tracks.find(
      (track) => track.identifier && track.identifier !== seed.identifier
    ) ?? null
  )
}

function isSpotifyTrack(track: Track) {
  return (
    track.sourceName === 'spotify' &&
    !!track.identifier &&
    track.identifier !== 'local'
  )
}

/** NodeLink accepts seed_tracks; LavaSrc also supports ISRC and track mixes. */
async function spotifyAutoplay(
  player: Player,
  previous: Track
): Promise<Track | null> {
  let seed: Track | undefined = previous
  if (!isSpotifyTrack(previous) && !previous.isrc) {
    const matches = await search(
      player,
      previous,
      searchTitle(previous),
      'spsearch'
    )
    seed = matches.find(isSpotifyTrack)
    if (!seed) {
      return null
    }
  }

  const trackId = seed.identifier === 'local' ? '' : seed.identifier
  const seedQuery = trackId
    ? `sprec:seed_tracks=${encodeURIComponent(trackId)}`
    : null
  let query = seedQuery
  if (!player.node.isNodelink) {
    query = seed.isrc
      ? `sprec:mix:isrc:${seed.isrc}`
      : `sprec:mix:track:${trackId}`
  }

  if (!query) {
    return null
  }

  let tracks = await search(player, previous, query)
  if (!tracks.length && seedQuery && query !== seedQuery) {
    tracks = await search(player, previous, seedQuery)
  }

  return (
    tracks.find(
      (track) =>
        isSpotifyTrack(track) &&
        track.identifier !== seed.identifier &&
        (!seed.isrc || track.isrc !== seed.isrc)
    ) ?? null
  )
}

function canAutoplay(player: Player) {
  return (
    player.isAutoplayEnabled &&
    !player.destroyed &&
    player.connected &&
    !player.playing &&
    !player.current
  )
}

/** Selection can wait on the node. Check playback again before starting its result. */
export async function startAutoplay(player: Player): Promise<void> {
  if (!canAutoplay(player) || (player.hasQueue && player.queue.size)) {
    return
  }

  try {
    const policy = player.aqua.options?.autoplay
    const track = await (policy ? policy(player) : player.getAutoplayTrack())
    if (!canAutoplay(player)) {
      return
    }

    if (player.hasQueue && player.queue.size) {
      await player.play()
    } else if (track) {
      await player.play(track)
    } else if (!policy) {
      throw new Error('No related autoplay track was found.')
    }
  } catch (error) {
    if (!player.destroyed && player.isAutoplayEnabled) {
      player.emit('autoplayFailed', error)
      player.aqua.emit('autoplayFailed', player, error)
    }
  }
}
