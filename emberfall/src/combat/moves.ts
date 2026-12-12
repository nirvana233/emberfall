import { astralOverlaps, starPower } from './astral'
import { FOE_INFO, SKILLS, skillsFor, THUNDER } from './data'
import type { Direction, Foe, Hero, HeroMotion, HeroStyle, Position, Skill } from './types'

export type Move = 'slash1' | 'slash2' | 'slash3' | 'aerial' | Skill
export const isSkill = (m: HeroMotion): m is Skill => Object.hasOwn(SKILLS, m)
export const isMove = (m: HeroMotion): m is Move => Object.hasOwn(MOVES, m)

interface Technique {
  frames: number[]
  /** First legal tick for another technique. */
  cancel: number
  /** Distances from the fighter's feet. */
  forward: number
  back: number
  depth: number
  /** Damage per strike relative to attack. */
  power: number
  /** Momentum imparted on the last hit. */
  push: number
  lift: number
  /** Freeze on contact in active ticks. */
  stop: number
}

const technique = (
  frames: number[],
  cancel: number,
  forward: number,
  back: number,
  depth: number,
  power: number,
  push: number,
  lift: number,
  stop: number,
): Technique => ({ frames, cancel, forward, back, depth, power, push, lift, stop })

export const MOVES: Record<Move, Technique> = {
  slash1: technique([5], 13, 172, 32, 49, 1, 2, 0, 2),
  slash2: technique([5], 14, 183, 45, 53, 1.2, 3.4, 0, 2),
  slash3: technique([8], 23, 213, 61, 61, 1.7, 7, 9, 4),
  aerial: technique([4], 11, 188, 62, 61, 1.38, 5, 0, 3),
  rise: technique([7], 15, 185, 63, 62, SKILLS.rise.power, 3.2, 15, 4),
  rush: technique([5, 10, 15], 20, 153, 170, 59, SKILLS.rush.power / 3, 5, 7, 2),
  spin: technique([5, 11, 17, 23, 29, 35], 38, 204, 204, 87, SKILLS.spin.power / 6, 6, 8, 1),
  slam: technique([24], 33, 231, 231, 102, SKILLS.slam.power, 6, 11, 6),
  wave: technique([9], 20, 69, 69, 72, SKILLS.wave.power, 10, 5, 3),
  ultimate: technique([17, 22, 27, 32, 37, 42, 47, 52, 65], 83, 463, 463, 178, 0.65, 13, 14, 1),
}

/** Damage weights share the same source as the HUD costs and cooldowns. */
export function powerFor(style: HeroStyle, move: Move, final: boolean) {
  if (style === 'astral' && !isSkill(move)) return starPower[move]
  if (!isSkill(move)) return MOVES[move].power * (style === 'frost' ? 0.87 : 1)
  const skill = skillsFor(style)[move]
  if (move !== 'ultimate') return skill.power / skill.hits
  const pulse = style === 'frost' ? 0.55 : MOVES.ultimate.power
  return final ? skill.power - pulse * (skill.hits - 1) : pulse
}

export const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))
export const facing = (dx: number, current: Direction): Direction => (dx < -1 ? -1 : dx > 1 ? 1 : current)

/** Keep manual direction authoritative. With neutral input, prefer the closest lane. */
export function aim(hero: Hero, foes: readonly Foe[], horizontal: number, reach: number, targetId?: number) {
  let best: Foe | undefined
  let score = Infinity
  for (const foe of foes) {
    const dx = foe.x - hero.x
    const dy = Math.abs(foe.y - hero.y)
    if (!foe.hp || Math.abs(dx) > reach || dy > 112 || (Math.abs(horizontal) > 0.24 && dx * horizontal < -28))
      continue
    if (foe.id === targetId) return foe
    const penalty = dx * hero.dir < 0 ? 26 : 0
    const cost = Math.abs(dx) + 2 * dy + penalty
    if (cost < score) {
      score = cost
      best = foe
    }
  }
  return best
}

/** Slightly bevel the corners while preserving a generous central lane. */
export function overlaps(
  move: Move,
  origin: Position,
  foe: Position & { kind?: Foe['kind'] | 'hero' },
  style: HeroStyle,
  trail?: number,
) {
  if (style === 'astral') return astralOverlaps(move, origin, foe, trail)
  const { x, y, z, dir } = origin
  const spec = MOVES[move]
  // Fists and kicks require a shorter approach. Keep the playable lane
  // generous and preserve the range of the palm wave and the lion finisher.
  const melee = move !== 'wave' && move !== 'ultimate'
  const reach = style === 'frost' ? 1.12 : style === 'thunder' && melee ? THUNDER.reach : 1
  const forward = spec.forward * reach
  const back = trail ?? spec.back * reach
  const depth = spec.depth * (style === 'thunder' ? 1 : reach)
  const dx = (foe.x - x) * dir
  const dy = Math.abs(foe.y - y)
  if (dx < -back || dx > forward || dy > depth) return false
  const fraction = dx / (dx >= 0 ? forward : -back)
  if (fraction + dy / depth > 1.85) return false
  if (move === 'ultimate') return true
  // Aerial attacks reach down. Rising and heavy attacks can scoop a falling target.
  const undercut = move === 'aerial' ? 103 : 56
  if (!foe.kind || foe.kind === 'hero') {
    // A well timed jump clears a travelling wave or jab, but loses to an uppercut.
    const height =
      move === 'rise' ? 225 : move === 'slam' ? 158 : move === 'wave' ? 50 : move === 'slash3' ? 140 : 115
    return foe.z - z <= height && z - foe.z <= 194 + undercut
  }
  return foe.z - z <= (move === 'rise' ? 245 : 195) && z - foe.z <= FOE_INFO[foe.kind].height + undercut
}
