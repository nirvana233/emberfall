import {
  Combat,
  ASTRAL,
  FOE_INFO,
  skillsFor,
  type Button,
  type CombatEvent,
  type Foe,
  type HeroStyle,
  type Input,
  type StatPatch,
} from '../combat'
import { STAGES, TIDE_STAGES, WIDTH, type Stage } from '../game/content'
import { clamp } from '../util/math'

export type Seat = 0 | 1
export type Supply = 'hp' | 'mp'
export type HeroInput = Partial<Input & Record<Supply, boolean>>
export type PartyMode = 'companion' | 'couch' | 'online'
export type TrialEvent =
  | CombatEvent
  | { type: 'team-heal'; seat: Seat; supply: Supply; amount: number }
  | { type: 'team-revive'; seat: Seat }
  | { type: 'team-room' }
  | { type: 'team-victory' | 'team-failure' }
export const TRIAL_LEVEL = 12
export const TRIAL_DURATION = 4 * 60 * 60
export const TRIAL_REWARD = { gold: 480, xp: 270 }
export const TRIAL_SUPPLY_CD = 270
const RESCUE_TICKS = 7 * 60
const ASSIST_TICKS = 270
const REGROUP_DISTANCE = 130
// Keep incoming damage independent of encounter HP so the longer boss
// fights leave enough time for the second player to recover a fallen ally.
const ATTACK_SCALE = [1.6, 2.35, 2.7]
export const otherStyle = (style: HeroStyle): HeroStyle => (style === 'wind' ? 'frost' : 'wind')
export const TRIAL_ROUTE: Stage[] = [
  {
    ...STAGES[2],
    danger: 1.55,
    waves: [
      [
        ['brute', 871, 626],
        ['brute', 1175, 511],
        ['grunt', 794, 514],
        ['caster', 1380, 634],
        ['caster', 1520, 529],
      ],
    ],
  },
  {
    ...STAGES[4],
    danger: 2.4,
    waves: [
      [
        ['boss', 1120, 551],
        ['grunt', 867, 650],
        ['caster', 1450, 630],
      ],
    ],
  },
  {
    ...TIDE_STAGES[4],
    danger: 2.8,
    waves: [
      [
        ['boss', 1142, 555],
        ['grunt', 836, 632],
        ['grunt', 844, 514],
        ['caster', 1500, 645],
      ],
    ],
  },
]
const standard: StatPatch = {
  maxHp: 1830,
  maxMp: 240,
  atk: 155,
  def: 92,
  crit: 0.18,
  speed: 1.08,
  skills: { rise: 2, rush: 2, spin: 2, slam: 2, wave: 2, ultimate: 2 },
}
const supplies = () => ({ hp: 3, mp: 2 })
const cooldown = () => ({ hp: 0, mp: 0 })
const buttons: (Button | Supply)[] = [
  'attack',
  'jump',
  'dash',
  'rise',
  'rush',
  'spin',
  'slam',
  'wave',
  'ultimate',
  'hp',
  'mp',
]
/** Same 26-bit input word on local, companion and online routes.
 * Direction is quantized to signed 5-bit axes. A brief tap survives the server's next sample.
 */
export const BUTTON_MASK = (1 << buttons.length) - 1
// Buttons and axes only. A stale target id alone must not drive a companion.
const ACTIVITY_MASK = (1 << 21) - 1
export const MAX_INPUT = (1 << 26) - 1
export function packInput(input: HeroInput): number {
  const axis = (v = 0) => Math.round(clamp(v, -1, 1) * 15) & 31
  let mask =
    (axis(input.x) << 11) |
    (axis(input.y) << 16) |
    ((clamp(Math.floor(input.targetId ?? 0), 0, 31) & 31) << 21)
  for (let i = 0; i < buttons.length; i++) if (input[buttons[i]]) mask |= 1 << i
  return mask
}
export function unpackInput(mask: number): HeroInput {
  const axis = (n: number) => Math.max(-1, ((n << 27) >> 27) / 15)
  const result: HeroInput = { x: axis(mask >> 11), y: axis(mask >> 16), targetId: mask >> 21 || undefined }
  for (let i = 0; i < buttons.length; i++) if (mask & (1 << i)) result[buttons[i]] = true
  return result
}
export function validInput(n: unknown): n is number {
  return typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= MAX_INPUT
}

/** Deterministic challenge simulation, executed on the server and both peers.
 * It cannot read profiles, menus, cosmetic randomness or wall time.
 */
export class Trial {
  combat!: Combat
  frame = 0
  round = 0
  elapsed = 0
  kills = 0
  roundKills = 0
  maxCombo = 0
  dodges = 0
  damage = 0
  taken = 0
  revives = 0
  /** Each fallen swordfighter is recalled once per wave if their ally survives. */
  rescue = [-1, -1]
  stock = [supplies(), supplies()]
  cooldowns = [cooldown(), cooldown()]
  phase: 'ready' | 'combat' | 'interlude' | 'won' | 'defeat' = 'ready'
  age = 0
  private last = [0, 0]
  private lastActive = [-Infinity, -Infinity]
  constructor(
    readonly seed: number,
    readonly style: HeroStyle = 'wind',
    readonly partnerStyle: HeroStyle = otherStyle(style),
  ) {
    this.enter()
  }
  get stage() {
    return TRIAL_ROUTE[this.round]
  }
  get realm() {
    return this.round === 2 ? 'sea' : 'sky'
  }
  get countdown() {
    return this.phase === 'ready' ? Math.max(0, Math.ceil((this.delay - this.age) / 60)) : 0
  }
  get delay() {
    return this.round === 0 ? 130 : 82
  }
  get done() {
    return this.phase === 'won' || this.phase === 'defeat'
  }
  /** Use simulation frames so pausing, latency and wall clocks never change the AI decision. */
  active(seat: Seat) {
    // A KO preserves the activity at the time of the fall for the entire rescue.
    // A previously idle hero cannot reawaken the companion by taking damage.
    const elapsedRescue = this.rescue[seat] > 0 ? RESCUE_TICKS - this.rescue[seat] : 0
    return this.frame - elapsedRescue - this.lastActive[seat] < ASSIST_TICKS
  }
  private enter() {
    const c = new Combat({
      seed: this.seed + this.round * 999,
      difficulty: this.stage.danger,
      realm: this.realm,
      width: WIDTH,
      minY: 492,
      maxY: 676,
      x: 362,
      y: 535,
      stats: standard,
      style: this.style,
      rage: 60,
      partner: { x: 469, y: 638, stats: standard, style: this.partnerStyle, rage: 60 },
    })
    this.combat = c
    for (const [kind, x, y] of this.stage.waves[0]) {
      const atk = Math.round(FOE_INFO[kind].atk * ATTACK_SCALE[this.round])
      c.spawn(kind, x, y, { level: TRIAL_LEVEL + this.round, atk })
    }
    this.age = this.roundKills = 0
    this.phase = 'ready'
    this.rescue = [-1, -1]
    this.cooldowns = [cooldown(), cooldown()]
    this.last = [0, 0]
    this.lastActive = [-Infinity, -Infinity]
  }
  private supply(seat: Seat, k: Supply, events: TrialEvent[]) {
    const h = this.combat.heroes[seat]
    if (!h.hp || !this.stock[seat][k] || this.cooldowns[seat][k]) return
    const before = h[k]
    if (!this.combat.heal(k === 'hp' ? 730 : 0, k === 'mp' ? 120 : 0, h.id)) return
    this.stock[seat][k]--
    this.cooldowns[seat][k] = TRIAL_SUPPLY_CD
    events.push({ type: 'team-heal', seat, supply: k, amount: Math.ceil(h[k] - before) })
  }
  step(a: number, b: number): TrialEvent[] {
    if (this.done) return []
    this.frame++
    this.age++
    if (this.phase === 'ready') {
      if (this.age < this.delay) return []
      this.phase = 'combat'
      this.age = 0
    }
    if (this.phase === 'interlude') {
      this.combat.step({}, {})
      if (this.age < 110) return []
      if (this.round < TRIAL_ROUTE.length - 1) {
        this.round++
        this.enter()
        return [{ type: 'team-room' }]
      }
      this.phase = 'won'
      return [{ type: 'team-victory' }]
    }
    const c = this.combat,
      events: TrialEvent[] = []
    this.elapsed++
    for (const index of [0, 1] as const) {
      const input = index === 0 ? a : b
      if (c.heroes[index].hp && input & ACTIVITY_MASK) this.lastActive[index] = this.frame
      const pressed = input & ~this.last[index]
      if (this.cooldowns[index].hp) this.cooldowns[index].hp--
      if (this.cooldowns[index].mp) this.cooldowns[index].mp--
      if (pressed & (1 << 9)) this.supply(index, 'hp', events)
      if (pressed & (1 << 10)) this.supply(index, 'mp', events)
      if (this.rescue[index] > 0 && --this.rescue[index] === 0) {
        if (c.revive(-index)) {
          this.revives++
          events.push({ type: 'team-revive', seat: index })
        }
      }
    }
    this.last[0] = a
    this.last[1] = b
    const hits = c.step(unpackInput(a), unpackInput(b))
    for (const e of hits) {
      events.push(e)
      if (e.type === 'death') {
        if (e.kind === 'hero') {
          const seat = e.id === 0 ? 0 : 1
          if (this.rescue[seat] === -1) this.rescue[seat] = RESCUE_TICKS
        } else {
          this.kills++
          this.roundKills++
        }
      }
      if (e.type === 'hit') {
        if (e.kind !== 'hero') this.damage += e.damage
        else this.taken += e.damage
      }
      if (e.type === 'perfect') this.dodges++
    }
    this.maxCombo = Math.max(this.maxCombo, c.combo)
    if (c.defeated || this.elapsed >= TRIAL_DURATION) {
      this.phase = 'defeat'
      events.push({ type: 'team-failure' })
    } else if (c.cleared) {
      this.phase = 'interlude'
      this.age = 0
    }
    return events
  }
  /** Compact verification of a peer's replay, independent of floating-point display jitter. */
  checksum() {
    let value = (this.round + 1) * 3107 + this.frame
    const mix = (n: number) => {
      value = Math.imul(value ^ Math.round(n * 32), 16777619)
    }
    for (const h of this.combat.heroes) {
      mix(h.x)
      mix(h.y)
      mix(h.hp)
      mix(h.mp)
      mix(h.rage)
      mix(h.charge)
    }
    for (const f of this.combat.foes) {
      mix(f.x)
      mix(f.y)
      mix(f.hp)
    }
    mix(this.kills)
    mix(this.elapsed)
    return value >>> 0
  }
}

/** A partner uses normal action inputs, reads committed warnings and picks a flank. */
export function companion(game: Trial, seat: Seat): number {
  const leader = seat === 0 ? 1 : 0
  const c = game.combat,
    h = c.heroes[seat],
    other = c.heroes[leader]
  if (!h.hp || game.phase !== 'combat') return 0
  if (!game.active(leader)) {
    const dx = other.x - h.x,
      dy = other.y - h.y
    const distance = Math.hypot(dx, dy)
    if (!other.hp || distance <= REGROUP_DISTANCE) return 0
    // A waiting ally walks back at half speed and never spends a skill or a potion.
    return packInput({ x: (0.5 * dx) / distance, y: (0.5 * dy) / distance })
  }
  const preference = (f: Foe) =>
    Math.abs(f.x - h.x) +
    Math.abs(f.y - h.y) * 1.48 -
    (f.kind === 'caster' ? 176 : 0) +
    (Math.abs(f.x - other.x) < 140 && Math.abs(f.y - other.y) < 40 ? 129 : 0)
  const target = c.foes.filter((f) => f.hp).sort((a, b) => preference(a) - preference(b))[0]
  if (!target) return 0
  const dx = target.x - h.x,
    dy = target.y - h.y
  const mage = h.style === 'astral'
  const next: HeroInput = {
    targetId: target.id,
    x: Math.abs(dx) > (mage ? ASTRAL.standOff : 116) ? Math.sign(dx) : 0,
    y: Math.abs(dy) > 23 ? Math.sign(dy) : 0,
    attack: Math.abs(dx) < (mage ? ASTRAL.range - 28 : 184) && Math.abs(dy) < 54,
  }
  const specs = skillsFor(h.style)
  const danger = c.telegraphs.some(
    (t) =>
      t.remaining < 8 &&
      Math.abs(h.y - t.y) < t.ry &&
      (t.shape === 'ellipse'
        ? Math.abs(t.x - h.x) < t.rx
        : h.x > Math.min(t.x, t.x2) && h.x < Math.max(t.x, t.x2)),
  )
  if (!h.dashCooldown && danger && game.frame % 5 < 2) {
    next.dash = true
    next.x = Math.sign(dx)
  }
  if (h.hp < 0.52 * h.maxHp && !game.cooldowns[seat].hp) next.hp = true
  if (h.mp < 40 && !game.cooldowns[seat].mp) next.mp = true
  if ((['idle', 'run'].includes(h.motion) || h.progress > 0.78) && game.frame % 3 === 0) {
    const order = ['ultimate', 'wave', 'spin', 'slam', 'rush', 'rise'] as const
    const reach = mage
      ? {
          rise: ASTRAL.riseRange,
          rush: ASTRAL.rushRange,
          spin: ASTRAL.spinRadius - 20,
          slam: ASTRAL.slamRange,
          wave: ASTRAL.waveRange - 160,
          ultimate: ASTRAL.ultimateRange - 30,
        }
      : { rise: 190, rush: 386, spin: 176, slam: 301, wave: 720, ultimate: 438 }
    for (const k of order) {
      if (
        h.cooldowns[k] ||
        h.mp < specs[k].mp ||
        (k === 'ultimate' && h.rage < 100) ||
        Math.abs(dx) > reach[k]
      )
        continue
      if (Math.abs(dy) < (k === 'ultimate' ? 150 : 75)) {
        next[k] = true
        break
      }
    }
  }
  return packInput(next)
}
