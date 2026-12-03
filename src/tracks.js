import clap from './assets/icons/clap.png'
import hat from './assets/icons/hat.png'
import keys from './assets/icons/keys.png'
import kick from './assets/icons/kick.png'
import mic from './assets/icons/mic.png'
import ride from './assets/icons/ride.png'
import snare from './assets/icons/snare.png'
import toms from './assets/icons/toms.png'

export { default as wandIcon } from './assets/icons/wand.png'

export const DEFAULT_STEPS = 16
export const MIN_STEPS = 4
export const MAX_STEPS = 24

export const MAX_CUSTOM_SOUNDS = 4
export const CUSTOM_COLORS = ['#e8eef9', '#c6f432', '#ff9a8b', '#7df9ff']

export const TRACKS = [
  { id: 'hat', name: 'Hi-hat', color: '#2ee6c8', icon: hat },
  { id: 'kick', name: 'Kick', color: '#ff3b4a', icon: kick },
  { id: 'snare', name: 'Snare', color: '#ff7a1a', icon: snare },
  { id: 'ride', name: 'Ride', color: '#f0c000', icon: ride },
  { id: 'perc', name: 'Toms', color: '#4da6ff', icon: toms },
  { id: 'stab', name: 'Vocal', color: '#b56bff', icon: mic },
  { id: 'clap', name: 'Clap', color: '#3ddc7a', icon: clap },
  { id: 'keys', name: 'Keys', color: '#ff2e9a', icon: keys },
]

export const BUILT_IN_IDS = TRACKS.map((track) => track.id)

export function emptyPattern(ids = BUILT_IN_IDS, steps = DEFAULT_STEPS) {
  return Object.fromEntries(ids.map((id) => [id, Array(steps).fill(false)]))
}

export function randomPattern(ids = BUILT_IN_IDS, steps = DEFAULT_STEPS) {
  const pattern = emptyPattern(ids, steps)
  for (const id of ids) {
    for (let step = 0; step < steps; step += 1) {
      pattern[id][step] = Math.random() < 0.2
    }
  }
  return pattern
}

// Grow (pad with empty steps) or shrink (drop from the end) every row.
export function resizePattern(pattern, steps) {
  return Object.fromEntries(
    Object.entries(pattern).map(([id, cells]) => [
      id,
      cells.length >= steps
        ? cells.slice(0, steps)
        : [...cells, ...Array(steps - cells.length).fill(false)],
    ]),
  )
}
