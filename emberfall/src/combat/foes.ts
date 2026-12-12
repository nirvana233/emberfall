import { FOE_INFO } from './data'
import { clamp, facing } from './moves'
import type { Bounds } from './shared'
import type { Foe, FoeAttack, FoeKind, FoeMotion, Hero, Realm, SpawnOptions, Telegraph } from './types'

/** Private scheduling and trajectory data for an enemy. */
export interface Enemy extends Foe {
  age: number
  duration: number
  recovery: number
  approach: number
  pattern: number
  startX: number
  startY: number
  warnings: Telegraph[]
  struck: Set<number>
  markExpiry: number
}

export function enemy(
  id: number,
  kind: FoeKind,
  x: number,
  y: number,
  hero: Hero,
  difficulty: number,
  options: SpawnOptions,
): Enemy {
  const info = FOE_INFO[kind]
  const scale = difficulty * (options.scale ?? 1)
  const hp = Math.max(1, Math.round(options.hp ?? info.hp * scale))
  return {
    id,
    kind,
    targetId: hero.id,
    marks: 0,
    frozen: 0,
    markExpiry: 0,
    x,
    y,
    z: 0,
    dir: facing(hero.x - x, -1),
    hp,
    maxHp: hp,
    atk: Math.max(1, Math.round(options.atk ?? info.atk * scale)),
    level: options.level ?? 1,
    progress: 0,
    phase: 1,
    invulnerable: 0,
    armor: kind === 'boss',
    motion: 'idle',
    attack: null,
    vx: 0,
    vy: 0,
    vz: 0,
    age: 0,
    duration: 75,
    recovery: 15 + ((id * 7) % 16),
    approach: ((id * 37) % 47) - 23,
    pattern: 0,
    empowered: false,
    startX: x,
    startY: y,
    warnings: [],
    struck: new Set(),
  }
}

/**
 * Nearest living player wins at long range. Up close, distribute enemies
 * between players and keep a small bias toward the current target to avoid
 * oscillating between lanes. Once a warning starts its shape stays fixed.
 */
type Threat = Pick<Enemy, 'id' | 'x' | 'y'> & Partial<Pick<Enemy, 'kind' | 'pattern' | 'targetId'>>
export function chooseTarget(heroes: readonly Hero[], foe: Threat) {
  const [host, guest] = heroes
  if (!guest?.hp) return host
  if (!host.hp) return guest
  const alternate = foe.kind === 'boss' ? (foe.pattern ?? 0) : 0
  const preference = (foe.id + alternate) % 2 === 0 ? -1 : 0
  const score = (hero: Hero) =>
    Math.abs(foe.x - hero.x) +
    1.6 * Math.abs(foe.y - hero.y) -
    (hero.id === preference ? 150 : 0) -
    (hero.id === foe.targetId ? 50 : 0)
  return score(guest) < score(host) ? guest : host
}

export function animate(foe: Enemy, motion: FoeMotion, duration: number) {
  foe.motion = motion
  foe.age = 0
  foe.duration = duration
  foe.progress = 0
  if (motion !== 'windup' && motion !== 'attack') {
    foe.attack = null
    foe.armor = foe.kind === 'boss'
    foe.warnings = []
  }
}

interface Attack {
  /** Ticks telegraphed, first active frame, animation length, rest. */
  warning: number
  active: number
  duration: number
  rest: number
  /** Range to initiate, required depth alignment and damage scale. */
  range: number
  lane: number
  damage: number
}

const attack = (
  warning: number,
  active: number,
  duration: number,
  rest: number,
  range: number,
  lane: number,
  damage: number,
): Attack => ({ warning, active, duration, rest, range, lane, damage })

export const ATTACKS: Record<FoeAttack, Attack> = {
  slash: attack(31, 5, 25, 42, 156, 39, 1),
  bolt: attack(43, 5, 28, 88, 610, 164, 1),
  smash: attack(48, 6, 35, 52, 166, 49, 1),
  cleave: attack(36, 6, 31, 23, 231, 58, 0.95),
  charge: attack(46, 7, 43, 29, 676, 48, 1.1),
  quake: attack(57, 7, 42, 29, 525, 212, 1.4),
  barrage: attack(42, 6, 32, 24, 739, 174, 0.83),
}

const phaseOne: FoeAttack[] = ['charge', 'cleave', 'quake', 'barrage', 'cleave', 'quake']
const phaseTwo: FoeAttack[] = ['barrage', 'quake', 'charge', 'cleave', 'barrage', 'charge', 'quake', 'cleave']

const seaOne: FoeAttack[] = ['barrage', 'quake', 'cleave', 'charge', 'quake']
const seaTwo: FoeAttack[] = ['quake', 'barrage', 'charge', 'barrage', 'cleave', 'charge']

export function chooseAttack(foe: Enemy, distance: number, realm: Realm = 'sky'): FoeAttack {
  switch (foe.kind) {
    case 'grunt':
      return 'slash'
    case 'caster':
      return 'bolt'
    case 'brute':
      return 'smash'
    case 'boss': {
      const sequence =
        realm === 'sea' ? (foe.phase === 2 ? seaTwo : seaOne) : foe.phase === 2 ? phaseTwo : phaseOne
      const next = sequence[foe.pattern % sequence.length]
      if (distance > 475 && next === 'cleave') return 'barrage'
      return next
    }
  }
}

/**
 * Enemies steer into a lane instead of piling into the same point.
 * Repulsion only affects walking. Telegraph positions never shift mid-swing.
 */
export function approach(foe: Enemy, hero: Hero, others: Enemy[], width: number, advance: boolean) {
  const dx = hero.x - foe.x
  const dy = hero.y - foe.y
  foe.dir = facing(dx, foe.dir)
  const ranged = foe.kind === 'caster'
  const distance = ranged ? 361 : foe.kind === 'boss' ? 148 : 100
  const edge = foe.dir === 1 ? foe.x < 100 : foe.x > width - 100
  const offset = advance ? foe.approach * 0.54 : foe.approach
  let ax = (Math.abs(dx) - distance) * foe.dir
  let ay = dy + offset
  // A caster never retreats until it is off screen.
  if (ax * foe.dir < 0 && (edge || (!ranged && Math.abs(dx) > 42))) ax = 0
  if (Math.abs(ax) < 12) ax = 0
  if (Math.abs(ay) < 6) ay = 0
  for (const other of others) {
    if (other === foe || !other.hp || other.z > 40) continue
    const px = foe.x - other.x
    const py = foe.y - other.y
    if (Math.abs(px) > 82 || Math.abs(py) > 38) continue
    const t = (1 - Math.abs(px) / 82) * (1 - Math.abs(py) / 38)
    ax += (Math.sign(px) || Math.sign(foe.id - other.id)) * 72 * t
    ay += (Math.sign(py) || Math.sign(foe.id - other.id)) * 29 * t
  }
  const speed = FOE_INFO[foe.kind].speed * (foe.phase === 2 ? 1.24 : 1) * (Math.abs(dx) > 720 ? 1.87 : 1)
  const rate = Math.min(1, speed / Math.max(15, Math.hypot(ax, ay * 1.4)))
  foe.vx = ax * rate
  foe.vy = ay * rate
  foe.x += foe.vx
  foe.y += foe.vy
  const motion = Math.abs(foe.vx) + Math.abs(foe.vy) > 0.35 ? 'move' : 'idle'
  if (foe.motion !== motion) animate(foe, motion, motion === 'move' ? 34 : 75)
  else foe.age %= foe.duration
}

/** Build the exact area that the renderer will preview and combat will test. */
export function windup(
  foe: Enemy,
  move: FoeAttack,
  hero: Hero,
  room: Bounds & { realm: Realm; heroes: readonly Hero[] },
  nextId: () => number,
) {
  const { x, y } = foe
  const { width, minY, maxY, realm } = room
  const sea = realm === 'sea'
  const dir = facing(hero.x - x, foe.dir)
  const spec = ATTACKS[move]
  const duration = spec.warning - (foe.phase === 2 ? 8 : 0)
  foe.startX = x
  foe.startY = y
  foe.vx = foe.vy = 0
  foe.dir = dir
  foe.pattern++
  // Crossing the health threshold cannot change an already telegraphed move.
  foe.empowered = foe.phase === 2
  foe.struck.clear()
  foe.attack = move
  foe.armor = foe.kind === 'boss' || move === 'smash'
  animate(foe, 'windup', duration - spec.active)
  const shape = (
    shape: Telegraph['shape'],
    cx: number,
    cy: number,
    x2: number,
    y2: number,
    rx: number,
    ry: number,
    delay = 0,
    attack = move,
  ) => {
    foe.warnings.push({
      id: nextId(),
      sourceId: foe.id,
      attack,
      shape,
      x: cx,
      y: cy,
      x2,
      y2,
      rx,
      ry,
      progress: 0,
      remaining: duration + delay,
      duration: duration + delay,
    })
  }
  const line = (length: number, thickness: number) => {
    shape('line', x - dir * 32, y, clamp(x + dir * length, 30, width - 30), y, 0, thickness)
  }
  const area = (cx: number, cy: number, rx: number, ry: number, delay = 0) => {
    shape('ellipse', cx, cy, cx, cy, rx, ry, delay, delay ? 'quake' : move)
  }
  const volley = (target: Hero, spread: number[], delay = 0) => {
    const shotDir = facing(target.x - x, dir)
    const length = Math.max(Math.abs(target.x - x), 32)
    for (const delta of spread) {
      const slope = (target.y - y + delta) / length
      // Clip the end to the arena, including point-blank diagonal shots.
      const edgeY = slope > 0 ? maxY + 36 - y : y - minY + 36
      const dx = Math.min(shotDir > 0 ? width - x : x, edgeY / Math.abs(slope), 812 / Math.hypot(1, slope))
      shape('line', x, y, x + shotDir * dx, y + slope * dx, 0, 24, delay)
    }
  }
  switch (move) {
    case 'slash': {
      line(192, 47)
      // A pirate sweeps back with its other claw at the end of its lunge.
      if (sea) shape('line', x + dir * 57, y, clamp(x - dir * 119, 30, width - 30), y, 0, 44, 13)
      break
    }
    case 'cleave':
      line(285, 73)
      if (sea && foe.empowered) area(clamp(x - dir * 152, 42, width - 42), y, 156, 69, 16)
      break
    case 'charge':
      line(clamp(Math.abs(hero.x - x) + 217, 409, 797), 51)
      if (sea) area(x, y, 155, 68, 21)
      break
    case 'smash':
      area(x + dir * 108, y, 156, 77)
      if (sea) {
        const end = x + dir * 317
        const echo = end >= 54 && end <= width - 54 ? end : x - dir * 173
        area(clamp(echo, 54, width - 54), y, 130, 65, 16)
      }
      break
    case 'quake': {
      const cx = clamp(hero.x, 83, width - 83)
      area(cx, hero.y, 229, 98)
      // Show the entire sequence at once, including the safe gaps between ridges.
      if (sea || foe.empowered) {
        for (const side of [-1, 1]) {
          const px = cx + side * (sea ? 258 : 307)
          if (px > 12 && px < width - 12) area(px, hero.y, sea ? 111 : 129, 67, sea ? 12 : 18)
        }
      }
      if (sea && foe.empowered) {
        for (const side of [-1, 1]) {
          const px = cx + side * 467
          if (px > 12 && px < width - 12) area(px, hero.y, 116, 58, 25)
        }
      }
      break
    }
    case 'bolt': {
      volley(hero, [0])
      if (sea) volley(hero, [-58, 58], 10)
      break
    }
    case 'barrage': {
      if (sea) {
        // A second fan covers the first fan's gaps or aims at the partner.
        const other = room.heroes.find((h) => h !== hero && h.hp) ?? hero
        volley(hero, [-85, 0, 85])
        volley(other, foe.empowered ? [-49, 0, 49] : [-43, 43], 15)
      } else {
        volley(hero, foe.empowered ? [-136, -68, 0, 68, 136] : [-84, 0, 84])
      }
    }
  }
}

export function inside(area: Telegraph, target: { x: number; y: number; z: number }) {
  if (target.z > (area.attack === 'cleave' ? 143 : area.attack === 'slash' ? 121 : 88)) return false
  const dy = target.y - area.y
  if (area.shape === 'ellipse') return ((target.x - area.x) / area.rx) ** 2 + (dy / area.ry) ** 2 <= 1
  return (
    Math.abs(dy) <= area.ry && target.x >= Math.min(area.x, area.x2) && target.x <= Math.max(area.x, area.x2)
  )
}
