export interface EqualizerBand {
  band: number
  gain: number
}

export interface KaraokeSettings {
  level?: number
  monoLevel?: number
  filterBand?: number
  filterWidth?: number
}

export interface TimescaleSettings {
  speed?: number
  pitch?: number
  rate?: number
}

export interface TremoloSettings {
  frequency?: number
  depth?: number
}

export interface VibratoSettings {
  frequency?: number
  depth?: number
}

export interface RotationSettings {
  rotationHz?: number
}

export interface DistortionSettings {
  sinOffset?: number
  sinScale?: number
  cosOffset?: number
  cosScale?: number
  tanOffset?: number
  tanScale?: number
  offset?: number
  scale?: number
}

export interface ChannelMixSettings {
  leftToLeft?: number
  leftToRight?: number
  rightToLeft?: number
  rightToRight?: number
}

export interface LowPassSettings {
  smoothing?: number
}
/** Protocol filters and open plugin fields.
 * @example await player.updatePlayer({ filters: { echo: { delay: 500 } } })
 */
export interface FilterOptions {
  volume?: number
  equalizer?: EqualizerBand[]
  karaoke?: KaraokeSettings | null
  timescale?: TimescaleSettings | null
  tremolo?: TremoloSettings | null
  vibrato?: VibratoSettings | null
  rotation?: RotationSettings | null
  distortion?: DistortionSettings | null
  channelMix?: ChannelMixSettings | null
  lowPass?: LowPassSettings | null
  pluginFilters?: Record<string, unknown> | null
  echo?: { delay?: number; feedback?: number; mix?: number }
  bassboost?: number | null
  slowmode?: boolean | null
  nightcore?: boolean | null
  vaporwave?: boolean | null
  _8d?: boolean | null
  [filter: string]: unknown
}

export interface FilterPresetOptions {
  value?: number
  rate?: number
  pitch?: number
  rotationHz?: number
}
