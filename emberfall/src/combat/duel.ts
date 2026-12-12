import { ASTRAL, COMBO_TICKS, DUEL_RULES, FROST } from './data'
import type { Fighter } from './fighter'
import { clamp, facing, isSkill, MOVES, overlaps, powerFor, type Move } from './moves'
import { point, type Frame } from './shared'
import type { CombatEvent, Direction, DuelBounds, Hero, Position } from './types'

export function arenaBounds(width: number, limits?: DuelBounds): DuelBounds {
  const left = clamp(limits?.left ?? 54, 0, width)
  const right = clamp(limits?.right ?? width - 54, 0, width)
  if (!(right > left)) throw new RangeError('Duel bounds must span a positive distance inside the room')
  return Object.freeze({ left, right })
}

interface Strike {
  from: number
  to: number
  move: Move
  final: boolean
  dir: Direction
  charge?: number
  reflux?: boolean
}

const BREAK_PRESSURE = 36
const aimPoint = ({ id, x, y }: Hero) => ({ id, x, y })
const canTurn = (h: Hero) => h.motion === 'idle' || h.motion === 'run' || h.motion === 'jump'
const canCross = (h: Hero) => h.z > 30 || h.motion === 'dash' || h.motion === 'rush'

/**
 * A duel is two ordinary Fighter controllers attacking each other. Collect
 * contact tests for both swings and all waves before committing damage, so
 * a simultaneous counter can connect even when the countering hero dies.
 */
export class DuelRules {
  readonly combos = [0, 0]
  readonly comboTime = [0, 0]
  readonly marks = [0, 0]
  readonly damage = [0, 0]
  stop = 0
  perfectDodges = 0
  private markExpiry = [0, 0]
  private pressure = [0, 0]
  private lastStagger = [-Infinity, -Infinity]
  private strikes: Strike[] = []
  private tick = 0
  private firstOnLeft: boolean

  constructor(
    private fighters: [Fighter, Fighter],
    private bounds: DuelBounds,
  ) {
    const [a, b] = fighters
    this.firstOnLeft = a.hero.x <= b.hero.x
    a.hero.dir = this.firstOnLeft ? 1 : -1
    b.hero.dir = a.hero.dir === 1 ? -1 : 1
  }

  get ended() {
    return this.fighters.some((f) => !f.hero.hp)
  }

  advance(frame: Frame) {
    this.tick = frame.tick
    this.stop = 0
    this.strikes.length = 0
    if (this.ended) {
      // Finish airborne and death animations without accepting post-KO moves.
      for (const fighter of this.fighters) {
        fighter.releaseInput()
        fighter.advance({ ...frame, afterKO: true })
      }
      return
    }
    for (let i = 0; i < 2; i++) {
      if (this.comboTime[i] > 0 && --this.comboTime[i] === 0) this.combos[i] = 0
      if (this.tick >= this.markExpiry[i]) this.marks[i] = 0
      if (this.tick - this.lastStagger[i] > 48) this.pressure[i] = 0
    }
    const [a, b] = this.fighters
    const startA = aimPoint(a.hero)
    const startB = aimPoint(b.hero)
    const first = a.advance({ ...frame, opponent: startB })
    const second = b.advance({ ...frame, opponent: startA })
    // A crossing rush can pin both feet to exactly the same wall coordinate.
    // Preserve their most recent side order through this tie instead of
    // always pushing the first seat to the left.
    if (startA.x !== startB.x) this.firstOnLeft = startA.x < startB.x
    this.separate(a.hero, b.hero)
    if (canTurn(a.hero)) a.hero.dir = facing(b.hero.x - a.hero.x, a.hero.dir)
    if (canTurn(b.hero)) b.hero.dir = facing(a.hero.x - b.hero.x, b.hero.dir)
    return [first, second]
  }

  /** Keep feet apart on the same lane, leaving jumps and cross-ups free. */
  private separate(a: Hero, b: Hero) {
    if (canCross(a) || canCross(b)) return
    const { left, right } = this.bounds
    const gap = Math.min(right - left, 68 * (1 - ((a.y - b.y) / 44) ** 2))
    if (gap <= Math.abs(a.x - b.x)) return
    const middle = clamp((a.x + b.x) / 2, left + gap / 2, right - gap / 2)
    const sign = this.firstOnLeft ? 1 : -1
    a.x = clamp(middle - (sign * gap) / 2, left, right)
    b.x = clamp(middle + (sign * gap) / 2, left, right)
  }

  contact(
    fighter: Fighter,
    move: Move,
    final: boolean,
    origin: Position,
    events: CombatEvent[],
    trail?: number,
    touched?: Set<number>,
  ) {
    const from = fighter === this.fighters[0] ? 0 : 1
    const to = 1 - from
    const target = this.fighters[to]
    if (touched?.has(target.hero.id)) return
    const result = target.defend((pos) => overlaps(move, origin, pos, fighter.hero.style, trail), events)
    if (result === 'miss') return
    touched?.add(target.hero.id)
    if (result === 'perfect') {
      this.perfectDodges++
      this.stop = Math.max(this.stop, 4)
    }
    if (result !== 'open') return
    const dir =
      move === 'spin' || move === 'slam' || move === 'ultimate'
        ? facing(target.hero.x - origin.x, origin.dir)
        : origin.dir
    this.strikes.push({ from, to, move, final, dir })
  }

  resolve(events: CombatEvent[], random: () => number) {
    if (!this.strikes.length) return
    // A trade ends both previous combos before crediting either new one.
    for (const strike of this.strikes) {
      const { from, to, move } = strike
      if (!this.fighters[to].hero.armor) this.comboTime[to] = this.combos[to] = 0
      strike.charge = this.fighters[from].thunderContact(move, false)?.charge
      strike.reflux = this.fighters[from].reflux(move)
    }
    // A shared pair of rolls removes seat preference on identical same-frame hits.
    const roll = random()
    const variance = 0.95 + random() * 0.1
    for (const strike of this.strikes) this.hit(strike, events, roll, variance)
  }

  private hit(strike: Strike, events: CombatEvent[], roll: number, variance: number) {
    const { from, to, move, final, dir, charge } = strike
    const { hero: h, stats } = this.fighters[from]
    const defender = this.fighters[to]
    const target = defender.hero
    if (!target.hp) return
    const spec = MOVES[move]
    const skill = isSkill(move)
    const level = skill ? stats.skills[move] : 1
    const crit = roll < stats.crit
    let shatter = false
    if (h.style === 'frost') {
      if (!this.marks[to]) this.markExpiry[to] = this.tick + FROST.window
      if (++this.marks[to] === FROST.threshold) {
        this.marks[to] = 0
        shatter = true
      }
    }

    const power = powerFor(h.style, move, final) * (1 + 0.1 * (level - 1))
    const bonus = shatter ? DUEL_RULES.shatter : charge === 0 ? DUEL_RULES.discharge : 0
    const base = stats.atk * (power * variance * (crit ? 1.65 : 1) + bonus)
    const mitigation = (200 / (200 + defender.stats.def)) * (target.armor ? 0.55 : 1)
    const damage = Math.max(1, Math.round(base * mitigation * DUEL_RULES.damageScale))
    this.damage[from] += Math.min(target.hp, damage)
    target.hp = Math.max(0, target.hp - damage)
    const kill = target.hp === 0
    const armor = target.armor && !kill
    const combo = ++this.combos[from]
    this.comboTime[from] = COMBO_TICKS
    if (move !== 'ultimate') {
      h.rage = Math.min(100, h.rage + (!skill ? 5 : spec.frames.length > 1 ? 2 : 4))
      if (!skill) h.mp = Math.min(h.maxMp, h.mp + 3)
    }
    target.rage = Math.min(100, target.rage + (spec.frames.length > 1 ? 2 : 4))
    const launch = !armor && this.react(strike)
    const impact: Extract<CombatEvent, { type: 'hit' }> = {
      type: 'hit',
      ...point(target),
      z: target.z + 91,
      sourceId: h.id,
      move,
      dir,
      damage,
      crit,
      kill,
      launch,
      armor,
      combo,
    }
    if (shatter) impact.shatter = true
    if (strike.reflux) impact.reflux = true
    if (charge !== undefined) impact.charge = charge
    if (charge === 0) {
      impact.arc = 1
      impact.arcFrom = { x: h.x + h.dir * 32, y: h.y, z: h.z + 96 }
    }
    events.push(impact)
    this.stop = Math.max(this.stop, spec.stop + Number(crit) + (charge === 0 || shatter ? 2 : 0))
    if (kill || (move === 'ultimate' && final)) this.stop = Math.max(this.stop, 8)
    if (kill) {
      this.marks[to] = 0
      target.invulnerable = 0
      events.push({ type: 'death', ...point(target), sourceId: h.id })
    }
  }

  private react({ from, to, move, final, dir }: Strike) {
    const h = this.fighters[from].hero
    const defender = this.fighters[to]
    const target = defender.hero
    const spec = MOVES[move]
    // One basic chain plus a follow-up, or two complete skills. Count a
    // multi-hit move by its total so a neutral spin or ultimate can finish.
    this.pressure[to] += isSkill(move) ? 18 / spec.frames.length : 9
    this.lastStagger[to] = this.tick
    const juggle = target.motion === 'down'
    const escape = juggle || this.pressure[to] >= BREAK_PRESSURE
    if (escape) {
      this.pressure[to] = 0
      target.invulnerable = Math.max(target.invulnerable, DUEL_RULES.breakGuard)
    }
    const down = escape || (final && spec.lift > 0)
    let vx = dir * (final ? spec.push * 2.5 : 0)
    let vy = 0
    if (escape) vx = dir * Math.max(17, Math.abs(vx))
    else if (!final && move === 'rush') vx = dir * 15
    else if (!final && (move === 'spin' || move === 'ultimate')) {
      const offset = h.style === 'astral' && move === 'ultimate' ? h.dir * ASTRAL.ultimateFocus : dir * 74
      vx = clamp((h.x + offset - target.x) * 0.16, -18, 18)
      vy = (h.y - target.y) * 0.16
    }
    const lift = down ? Math.max(6, Math.min(spec.lift * 0.84, 11)) : 0
    const vz = juggle ? Math.min(-3, target.vz) : lift || Math.min(2, target.vz)
    // A light star at long range must leave a gap to step or counter before
    // the next bolt arrives. The finisher retains its normal launch.
    const hurt =
      h.style === 'astral' && move === 'slash1'
        ? 8
        : h.style === 'astral' && move === 'slash2'
          ? 9
          : undefined
    defender.react(down, vx, vy, vz, hurt)
    return down
  }
}
