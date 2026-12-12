import {
  Combat,
  ASTRAL,
  skillsFor,
  type CombatEvent,
  type HeroStyle,
  type Skill,
  type StatPatch,
} from '../combat'
import { Coach } from './coaching'
import { HERO_IDS, WIDTH, type Stage } from '../game/content'
import { rng } from '../util/math'
import { otherStyle, packInput, unpackInput, type HeroInput, type Seat } from './trial'

export type Grade = 0 | 1 | 2
export const GRADES = [
  { id: 'bronze', name: '青铜', gold: 160, xp: 90 },
  { id: 'silver', name: '白银', gold: 300, xp: 150 },
  { id: 'gold', name: '黄金', gold: 500, xp: 250 },
] as const
export const DUEL_SECONDS = 60
export const DUEL_STAGE: Stage = {
  id: 'arena',
  title: '赤霞演武台',
  story: '切磋武艺，一决高下。',
  music: 'arena',
  danger: 1,
  waves: [[]],
}
export const DUEL_ROUTE = [DUEL_STAGE, DUEL_STAGE, DUEL_STAGE]
export type DuelHistory = { medals: Record<HeroStyle, number> }
export function emptyDuels(): DuelHistory {
  return { medals: { wind: 0, frost: 0, thunder: 0, astral: 0 } }
}
export function validDuels(data: DuelHistory) {
  if (!data?.medals || typeof data.medals !== 'object') return false
  return HERO_IDS.every((id) => {
    const n = data.medals[id]
    return Number.isInteger(n) && n >= 0 && n <= 7
  })
}
export type Knockout = Seat | -1
const score = () => ({ damage: 0, hits: 0, dodges: 0, maxCombo: 0, casts: 0 })
const standard: StatPatch = {
  maxHp: 3000,
  maxMp: 240,
  atk: 150,
  def: 90,
  crit: 0.12,
  speed: 1.08,
  skills: { rise: 2, rush: 2, spin: 2, slam: 2, wave: 2, ultimate: 2 },
}
export type DuelEvent =
  | CombatEvent
  | { type: 'duel-room' }
  | { type: 'duel-go' | 'duel-ko' | 'duel-point' | 'drill-clear' }
  | { type: 'duel-end' }

/** Two symmetric fighters, no gear, no potions and no host-only movement.
 * All round decisions are made in simulation time. A tied round awards neither
 * side a point. After three rounds the greater number of points wins.
 */
export class Duel {
  frame = 0
  elapsed = 0
  round = 0
  age = 0
  stoppedAt = 0
  phase: 'ready' | 'combat' | 'interlude' | 'won' | 'defeat' = 'ready'
  combat!: Combat
  totals = [score(), score()]
  wins = [0, 0]
  rounds: Knockout[] = []
  targetMoving = false
  practiceTicks = 0
  private firstHit = false
  exhibition = false
  prize?: { xp: number; gold: number }
  private bot!: SparringPartner
  readonly coach: Coach
  readonly training: boolean
  constructor(
    readonly seed: number,
    readonly style: HeroStyle,
    readonly partnerStyle: HeroStyle = otherStyle(style),
    readonly grade: Grade = 0,
    training: boolean | 'guided' = false,
  ) {
    this.training = !!training
    this.coach = new Coach(style)
    if (training === 'guided') this.coach.next()
    this.enter()
  }
  get done() {
    return this.phase === 'won' || this.phase === 'defeat'
  }
  get winner(): Knockout {
    return this.wins[0] === this.wins[1] ? -1 : this.wins[0] > this.wins[1] ? 0 : 1
  }
  get remaining() {
    return Math.max(
      0,
      DUEL_SECONDS -
        Math.floor((this.phase === 'ready' ? 0 : this.phase === 'combat' ? this.age : this.stoppedAt) / 60),
    )
  }
  get countdown() {
    return Math.max(1, Math.ceil((this.delay - this.age) / 60))
  }
  get delay() {
    return this.round === 0 ? 136 : 94
  }
  get dps() {
    return Math.round((this.totals[0].damage * 60) / Math.max(60, this.practiceTicks))
  }
  private enter() {
    const seed = this.seed + this.round * 33013
    // Start the normal-attack lesson within reach of every character's first hit.
    const spacing = this.training ? (this.coach.index === 0 ? 58 : 109) : 292
    const c = (this.combat = new Combat({
      seed,
      width: WIDTH,
      minY: 492,
      maxY: 676,
      duel: true,
      duelBounds: { left: 510, right: 1510 },
      x: WIDTH / 2 - spacing,
      y: 590,
      stats: standard,
      style: this.style,
      rage: this.training ? 100 : 38,
      partner: { x: WIDTH / 2 + spacing, y: 590, stats: standard, style: this.partnerStyle, rage: 38 },
    }))
    c.hero.dir = 1
    c.partner!.dir = -1
    this.bot = new SparringPartner(seed, this.grade)
    this.age = 0
    this.phase = this.training ? 'combat' : 'ready'
  }
  resetTraining() {
    if (!this.training) return false
    this.totals = [score(), score()]
    this.firstHit = false
    this.coach.reset()
    this.practiceTicks = this.elapsed = 0
    this.enter()
    return true
  }
  auto(seat: Seat) {
    if (this.phase !== 'combat' || (this.training && !this.targetMoving)) return 0
    return this.bot.decide(this, seat)
  }
  step(first: number, second: number): DuelEvent[] {
    if (this.done) return []
    this.frame++
    this.age++
    if (this.phase === 'ready') {
      if (this.age < this.delay) return []
      this.phase = 'combat'
      this.age = 0
      return [{ type: 'duel-go' }]
    }
    if (this.phase === 'interlude') {
      if (this.combat.heroes.some((h) => !h.hp)) this.combat.step()
      if (this.age === 29) return [{ type: 'duel-point' }]
      if (this.age < 119) return []
      if (this.round === 2 || this.wins.some((n) => n === 2)) {
        this.phase = this.winner === 0 ? 'won' : 'defeat'
        return [{ type: 'duel-end' }]
      }
      this.round++
      this.enter()
      return [{ type: 'duel-room' }]
    }
    this.elapsed++
    const c = this.combat
    const outcomes = c.step(unpackInput(first), unpackInput(second))
    const events: DuelEvent[] = outcomes
    if (this.training && this.coach.lesson && !this.coach.complete) {
      this.coach.observe(outcomes, c)
      if (this.coach.complete) events.push({ type: 'drill-clear' })
    }
    for (const e of events) {
      if (e.type === 'hit') {
        const i = e.sourceId === 0 ? 0 : 1
        const t = this.totals[i]
        t.hits++
        t.maxCombo = Math.max(t.maxCombo, e.combo, c.duelCombos[i])
        t.damage += e.damage
        if (i === 0) this.firstHit = true
      } else if (e.type === 'perfect') this.totals[e.id === 0 ? 0 : 1].dodges++
      else if (
        e.type === 'action' &&
        e.kind === 'hero' &&
        Object.hasOwn(skillsFor(e.id === 0 ? this.style : this.partnerStyle), e.motion)
      )
        this.totals[e.id === 0 ? 0 : 1].casts++
    }
    if (this.training) {
      if (this.firstHit) this.practiceTicks++
      for (const hero of c.heroes) hero.hp = hero.maxHp
      c.hero.mp = c.hero.maxMp
      c.hero.rage = 100
      return events
    }
    const [a, b] = c.heroes
    if (!a.hp || !b.hp || this.age >= DUEL_SECONDS * 60) {
      const result: Knockout = a.hp === b.hp ? -1 : a.hp > b.hp ? 0 : 1
      if (result !== -1) this.wins[result]++
      this.rounds.push(result)
      this.stoppedAt = this.age
      this.age = 0
      this.phase = 'interlude'
      c.projectiles.length = 0
      events.push({ type: 'duel-ko' })
    }
    return events
  }
  checksum() {
    let value = this.frame + 3107 * (this.round + 1)
    const mix = (n: number) => {
      value = Math.imul(value ^ Math.round(n * 32), 16777619)
    }
    const c = this.combat
    for (const [i, h] of c.heroes.entries()) {
      for (const n of [
        h.x,
        h.y,
        h.z,
        h.hp,
        h.mp,
        h.rage,
        h.charge,
        h.dashCooldown,
        h.invulnerable,
        ...Object.values(h.cooldowns),
        this.wins[i],
        this.totals[i].damage,
        c.duelCombos[i],
        c.duelMarks[i],
      ])
        mix(n)
    }
    for (const s of c.projectiles) {
      mix(s.x)
      mix(s.y)
    }
    mix(this.age)
    mix(this.elapsed)
    return value >>> 0
  }
}

/** The CPU can only send ordinary controller input. It looks at visible attack
 * poses, the positions of waves and its own cooldowns at a limited reaction rate.
 */
class SparringPartner {
  private next = 0
  private defenseReady = 0
  private seenMotion = ''
  private motionProgress = -1
  private waveId = -1
  private plan: HeroInput = {}
  private random: () => number
  constructor(
    seed: number,
    private grade: Grade,
  ) {
    this.random = rng(seed + 9731)
  }
  decide(d: Duel, seat: Seat): number {
    const time = d.age
    if (time < this.next) return packInput(this.plan)
    const c = d.combat
    const h = c.heroes[seat],
      p = c.heroes[1 - seat],
      r = this.random,
      g = this.grade
    const dx = p.x - h.x,
      dy = p.y - h.y,
      lane = Math.abs(dy),
      distance = Math.abs(dx)
    const direction = Math.sign(dx)
    const toward = lane > 22 ? Math.sign(dy) : 0
    const skills = skillsFor(h.style)
    const can = (k: Skill) => !h.cooldowns[k] && h.mp >= skills[k].mp
    const same = lane < 55
    const wave = c.projectiles.find(
      (s) =>
        s.sourceId !== h.id &&
        Math.abs(s.x - h.x) < 255 &&
        Math.abs(s.y - h.y) < 78 &&
        (h.x - s.x) * s.vx > 0,
    )
    const attacking = ['rise', 'slash3', 'spin', 'slam', 'rush', 'ultimate'].includes(p.motion)
    if (p.motion !== this.seenMotion || p.progress < this.motionProgress) this.seenMotion = ''
    this.motionProgress = p.progress
    const incoming = wave && wave.id !== this.waveId
    const casting = p.style === 'astral'
    const mage = h.style === 'astral'
    const reach = casting
      ? p.motion === 'ultimate'
        ? ASTRAL.ultimateRange
        : p.motion === 'slam'
          ? ASTRAL.slamRange
          : p.motion === 'rise'
            ? ASTRAL.riseRange
            : p.motion === 'spin'
              ? ASTRAL.spinRadius
              : 175
      : p.motion === 'ultimate'
        ? 465
        : 202
    const melee = attacking && this.seenMotion !== p.motion && distance < reach && lane < 96
    const danger = incoming || melee
    this.next = time + [16, 12, 8][g] + Math.round(r() * [17, 11, 7][g])
    const step: HeroInput = { x: distance > (mage ? 405 : 119) ? direction : 0, y: toward }
    let action: HeroInput = {}
    // Notice each threatening motion once. Observing a long swing every
    // frame would let the CPU dodge nearly every multi-hit technique.
    const reacts = danger && time >= this.defenseReady && !h.dashCooldown
    if (reacts) {
      this.defenseReady = time + [53, 35, 24][g]
      if (incoming) this.waveId = wave.id
      if (melee) this.seenMotion = p.motion
    }
    if (time < [42, 22, 12][g]) step.x = 0
    else if (reacts && r() < [0.08, 0.23, 0.47][g]) {
      step.x = distance > 120 ? direction : h.x < 800 ? 1 : h.x > 1220 ? -1 : -direction
      step.y = h.y > 585 ? -1 : 1
      action = { dash: true }
    } else if (
      can('ultimate') &&
      h.rage === 100 &&
      distance < (mage ? ASTRAL.ultimateRange - 50 : 392) &&
      lane < 135 &&
      r() < [0.28, 0.68, 0.94][g]
    ) {
      action = { ultimate: true }
    } else if (same && distance > 290 && distance < 805 && can('wave') && r() < [0.28, 0.69, 0.79][g]) {
      action = { wave: true }
    } else if (mage) {
      // Cast at range. Only try to back away with open ground behind us.
      // A blink can cross the opponent when cornered, with no free teleport.
      const room = direction > 0 ? h.x - 510 : 1510 - h.x
      if (distance < 172 && g > 0 && room > 130) step.x = -direction
      if (same && distance < ASTRAL.standOff + 35) step.attack = true
      if (distance < 188 && room < 136 && can('rush') && r() < [0.08, 0.33, 0.68][g]) action = { rush: true }
      else if (lane < 87) {
        const casts: Skill[] = []
        if (distance < ASTRAL.spinRadius - 28) casts.push('spin')
        if (distance < ASTRAL.riseRange) casts.push('rise')
        if (distance < ASTRAL.slamRange) casts.push('slam')
        if (same && distance > 114) casts.push('wave')
        const move = casts.find((k) => can(k) && r() < [0.105, 0.305, 0.625][g])
        if (move) action[move] = true
      }
    } else if (distance > 167 && distance < 460 && same && can('rush') && r() < [0.24, 0.61, 0.92][g]) {
      action = { rush: true }
    } else if (distance <= 195 && lane <= 71) {
      const choices: Skill[] =
        p.z > 18
          ? ['spin', 'slam', 'rise', 'rush']
          : h.charge === 3
            ? ['rush', 'spin', 'rise', 'slam']
            : ['rise', 'spin', 'slam', 'rush']
      const move = choices.find((k) => can(k) && r() < [0.17, 0.45, 0.79][g])
      if (move) action[move] = true
      step.attack = true
    } else if (g && p.motion === 'wave' && distance > 375 && same && r() < 0.48) action = { jump: true }
    if (g === 0 && r() < 0.35) {
      step.x = step.y = 0
      delete step.attack
      action = {}
    }
    this.plan = step
    return packInput({ ...step, ...action })
  }
}
