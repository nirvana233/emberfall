import { clamp } from './moves'
import type { CombatEvent, DuelBounds, Focus, Foe, Hero } from './types'

export interface Bounds {
  width: number
  minY: number
  maxY: number
  duelBounds?: DuelBounds
}

export interface Frame {
  tick: number
  foes: readonly Foe[]
  events: CombatEvent[]
  /** Both controllers aim from the same start-of-tick positions. */
  opponent?: Pick<Hero, 'id' | 'x' | 'y'>
  /** Finish the current animation after a knockout, without new strikes. */
  afterKO?: boolean
}

export const GRAVITY = 0.64
export const point = ({ id, kind, x, y, z, dir }: Hero | Foe) => ({ id, kind, x, y, z, dir })
export const progress = (age: number, duration: number) => clamp(age / (duration - 1), 0, 1)

export function bound(actor: Hero | Foe, room: Bounds) {
  const inset = actor.kind === 'boss' ? 83 : 54
  const limits = actor.kind === 'hero' ? room.duelBounds : undefined
  actor.x = clamp(actor.x, limits?.left ?? inset, limits?.right ?? room.width - inset)
  actor.y = clamp(actor.y, room.minY, room.maxY)
}

/** Advance a free vertical arc. Returns true only on the frame that lands. */
export function fall(actor: Hero | Foe, events: CombatEvent[]) {
  if (actor.z <= 0 && actor.vz <= 0) return false
  actor.z += actor.vz
  actor.vz -= GRAVITY
  if (actor.z > 0) return false
  actor.z = actor.vz = 0
  events.push({ type: 'land', ...point(actor) })
  return true
}

export function action(events: CombatEvent[], actor: Hero | Foe, index = -1, final = true, focus?: Focus) {
  const event =
    actor.kind === 'hero'
      ? { ...point(actor), kind: actor.kind, motion: actor.motion }
      : { ...point(actor), kind: actor.kind, motion: actor.motion, attack: actor.attack ?? undefined }
  const cast = focus ? { ...event, focus: { ...focus } } : event
  if (index < 0) events.push({ ...cast, type: 'action' })
  else events.push({ ...cast, type: 'strike', index, final })
}
