import { ASTRAL, ASTRAL_MUZZLES, FOE_INFO } from './data'
import type { Move } from './moves'
import type { Bounds, Frame } from './shared'
import type { AstralShot, Focus, Foe, Hero, Position, Projectile } from './types'

type Target = Pick<Foe, 'id' | 'x' | 'y'> & { z?: number }
type Victim = Position & { kind?: Foe['kind'] | 'hero' }

const limit = (n: number, max: number) => Math.max(-max, Math.min(n, max))
export const isAstralShot = (move: Move): move is AstralShot => Object.hasOwn(ASTRAL_MUZZLES, move)
export const pierces = (move: Move) => move === 'slash3' || move === 'wave'
export const starPower = { slash1: 0.79, slash2: 0.93, slash3: 1.46, aerial: 1.17 }
const speed: Record<AstralShot, number> = { slash1: 27, slash2: 29, slash3: 24, aerial: 25, wave: 27 }
const radiusOf = (move: AstralShot) => (move === 'wave' ? 61 : move === 'slash3' ? 45 : 32)

/** A ranged fighter can face a target while retreating. Prefer an explicitly
 * selected enemy, then close threats on the firing lane, even behind us. */
export function astralAim(h: Hero, frame: Frame, inputX: number, targetId?: number): Target | undefined {
  if (frame.opponent) return frame.opponent
  const direction = Math.abs(inputX) > 0.25 ? inputX : h.dir
  let best: Foe | undefined
  let score = Infinity
  for (const foe of frame.foes) {
    if (!foe.hp) continue
    if (foe.id === targetId) return foe
    const dx = foe.x - h.x
    const cost = Math.abs(dx) + Math.abs(foe.y - h.y) * 2 + (dx * direction < 0 ? 55 : 0)
    if (cost < score) {
      score = cost
      best = foe
    }
  }
  return best
}

/** Only an unsteered held attack walks the player into shooting range.
 * A directional input always allows firing on the move, including retreats. */
export function approachShot(h: Hero, target?: Target) {
  if (!target) return
  const dx = target.x - h.x
  const dy = target.y - h.y
  // At close range the first star has no time to cross a wide gap in depth.
  const flight = Math.max(0, Math.abs(dx) - ASTRAL_MUZZLES.slash1.x - radiusOf('slash1'))
  const lane = Math.min(88, 40 + flight * 0.1)
  if (Math.abs(dx) <= ASTRAL.range && Math.abs(dy) <= lane) return
  const x = Math.abs(dx) > ASTRAL.standOff ? Math.sign(dx) : 0
  const y = Math.abs(dy) > 18 ? Math.sign(dy) : 0
  const length = Math.hypot(x, y)
  return { x: x / length, y: y / length }
}

/** The cast captures a fixed aim point. Sidestepping the marker or a
 * travelling projectile must still work after the caster turns around. */
export class AstralCast {
  readonly target?: Focus
  readonly focus?: Focus

  constructor(
    readonly move: Move,
    h: Hero,
    target: Target | undefined,
    bounds: Bounds,
    inputY: number,
  ) {
    if (target) this.target = { x: target.x, y: target.y, z: target.z ?? 0 }
    if (move === 'rise' || move === 'slam') {
      const reach = move === 'rise' ? ASTRAL.riseRange : ASTRAL.slamRange
      const depth = move === 'rise' ? 85 : 108
      const dx = target ? limit(target.x - h.x, reach) : h.dir * reach * 0.5
      const dy = target ? limit(target.y - h.y, depth) : inputY * depth
      const left = bounds.duelBounds?.left ?? 0
      const right = bounds.duelBounds?.right ?? bounds.width
      this.focus = {
        x: Math.max(left, Math.min(right, h.x + dx)),
        y: Math.max(bounds.minY, Math.min(bounds.maxY, h.y + dy)),
        z: 0,
      }
    }
    if (move === 'rush') h.invulnerable = Math.max(h.invulnerable, bounds.duelBounds ? 8 : 11)
  }

  origin(h: Hero) {
    if (!isAstralShot(this.move)) return this.focus
    const offset = ASTRAL_MUZZLES[this.move]
    return { x: h.x + h.dir * offset.x, y: h.y, z: h.z + offset.z }
  }

  travel(h: Hero, t: number, pace: number, x: number, y: number, held: boolean) {
    const target = this.target
    h.vx = h.vy = 0
    if (this.move === 'rush') {
      // Three bursts total exactly one blink, with most travel before hit one.
      const amount = t < 6 ? 0.66 / 6 : t < 11 ? 0.24 / 5 : t < 16 ? 0.1 / 5 : 0
      h.vx = h.dir * ASTRAL.rushRange * amount
      h.vy = t < 6 ? (target ? limit(target.y - h.y, 12) : y * 12) : 0
    } else if (this.move === 'spin') {
      h.vx = x * pace * 0.42
      h.vy = y * pace * 0.34
    } else if (isAstralShot(this.move) && this.move !== 'wave') {
      h.vx = x * pace * 0.62
      h.vy = y * pace * 0.53
      if (target) {
        const far = (target.x - h.x) * h.dir - ASTRAL.standOff
        if (!x && held && far > 0) h.vx = h.dir * Math.min(far, pace * 0.65)
        if (!y) h.vy = limit(target.y - h.y, pace * 0.48)
      }
      if (this.move === 'aerial' && t === 6 && h.z > 0) h.vz = Math.min(h.vz, -8)
    }
  }

  /** Rise into the chant and descend only after the phoenix's last pass. */
  hover(h: Hero, t: number, startZ: number) {
    const progress = t <= 17 ? t / 17 : t <= 65 ? 1 : Math.max(0, (78 - t) / 13)
    const eased = progress * progress * (3 - 2 * progress)
    h.z = (t <= 17 ? startZ * (1 - eased) : 0) + 83 * eased
    h.vz = 0
    return t === 78
  }
}

export function starFlight(h: Hero, move: AstralShot, origin: Focus, target?: Focus) {
  const comet = move === 'wave'
  const range = comet ? ASTRAL.waveRange : ASTRAL.range
  // The front of the projectile reaches the displayed range on its last
  // tick, independent of each cast's different hand position and radius.
  const travel = range - ASTRAL_MUZZLES[move].x - radiusOf(move)
  const distance = target ? Math.max(70, (target.x - origin.x) * h.dir) : travel
  const elevation = Math.min(168, 88 + (target?.z ?? 0))
  // An aerial star spends some of its speed diving. A shallow fixed angle
  // would fly over close targets, leaving a blind spot under the caster.
  const slope = move === 'aerial' ? (elevation - origin.z) / distance : 0
  const horizontal = speed[move] / Math.sqrt(1 + slope * slope)
  const lifetime = Math.ceil(travel / horizontal)
  const velocity = travel / lifetime
  const ticks = distance / velocity
  const vz = move === 'aerial' ? velocity * slope : limit((elevation - origin.z) / ticks, 13)
  const life = move === 'aerial' && vz < 0 ? Math.min(lifetime, Math.ceil((origin.z - 20) / -vz)) : lifetime
  return {
    ...origin,
    move,
    dir: h.dir,
    sourceId: h.id,
    kind: comet ? ('comet' as const) : ('star' as const),
    vx: h.dir * velocity,
    vy: target ? limit((target.y - origin.y) / ticks, 3.8) : 0,
    vz,
    life,
  }
}

export function flyStar(shot: Projectile) {
  shot.x += shot.vx
  shot.y += shot.vy
  shot.z += shot.vz ?? 0
  const floor = shot.move === 'aerial' ? 16 : 64
  if (shot.z < floor || (shot.z > 170 && (shot.vz ?? 0) > 0)) {
    shot.z = Math.min(170, Math.max(floor, shot.z))
    shot.vz = 0
  }
}

/** Shared geometry for monsters, duelists and perfect-dodge footprints.
 * The release frame covers the gap from the caster's body to the raised hand. */
export function astralOverlaps(move: Move, origin: Position, target: Victim, trail?: number) {
  const dx = (target.x - origin.x) * origin.dir
  const dy = Math.abs(target.y - origin.y)
  const dz = target.z - origin.z
  if (isAstralShot(move)) {
    const radius = radiusOf(move)
    const lane = move === 'wave' ? 64 : move === 'slash3' ? 46 : 36
    if (dx < -(trail ?? radius) || dx > radius + 1e-7 || dy > lane) return false
    const height = target.kind && target.kind !== 'hero' ? FOE_INFO[target.kind].height : 194
    const reachDown = trail && move === 'aerial' ? 125 : 24
    return dz <= radius * 0.56 && -dz <= height + reachDown
  }
  if (move === 'rush') return dx >= -(trail ?? 48) && dx <= 131 && dy <= 64 && dz <= 136
  if (move === 'ultimate') return dx >= -150 && dx <= ASTRAL.ultimateRange && dy <= 174
  const radius = move === 'rise' ? ASTRAL.riseRadius : move === 'slam' ? ASTRAL.slamRadius : ASTRAL.spinRadius
  const depth = move === 'rise' ? ASTRAL.riseDepth : move === 'slam' ? ASTRAL.slamDepth : ASTRAL.spinDepth
  const height = move === 'rise' ? 240 : move === 'slam' ? 178 : 128
  return dz <= height && (dx / radius) ** 2 + (dy / depth) ** 2 <= 1
}
