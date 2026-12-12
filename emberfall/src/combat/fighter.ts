import { approachShot, astralAim, AstralCast } from './astral'
import { ASTRAL, BASE_STATS, dashCooldownFor, DUEL_RULES, HERO_MOTIONS, skillsFor, THUNDER } from './data'
import { aim, clamp, facing, isMove, isSkill, MOVES, type Move } from './moves'
import { action, bound, fall, GRAVITY, point, progress, type Bounds, type Frame } from './shared'
import type {
  Button,
  CombatEvent,
  Direction,
  FighterOptions,
  Focus,
  FoeAttack,
  Hero,
  HeroId,
  HeroMotion,
  HeroStats,
  Input,
  Position,
  Skill,
  StatPatch,
} from './types'

const skills: Skill[] = ['ultimate', 'rise', 'rush', 'spin', 'slam', 'wave']
const buttons: Button[] = ['dash', ...skills, 'jump', 'attack']

export interface Swing {
  move: Move
  final: boolean
  trail?: number
  focus?: Focus
  target?: Focus
}
export type Contact = 'miss' | 'perfect' | 'block' | 'armor' | 'hurt' | 'down'

function stats(base: HeroStats, patch?: StatPatch): HeroStats {
  const next = { ...base, ...patch, skills: { ...base.skills, ...patch?.skills } }
  next.maxHp = Math.max(1, Math.round(next.maxHp))
  next.maxMp = Math.max(0, Math.round(next.maxMp))
  next.atk = Math.max(1, next.atk)
  next.def = Math.max(0, next.def)
  next.crit = clamp(next.crit, 0, 1)
  next.speed = clamp(next.speed, 0.2, 3)
  return next
}

/** One independent controller for every hero, local or remote. */
export class Fighter {
  readonly hero: Hero
  stats: HeroStats
  private held = new Set<Button>()
  private pending = new Map<Button, number>()
  private dx = 0
  private dy = 0
  private targetId?: number
  private heroAge = 0
  private hurtDuration = HERO_MOTIONS.hurt
  private stepX = 0
  private stepY = 0
  private startX = 0
  private startZ = 0
  private nextSlash: 'slash1' | 'slash2' | 'slash3' = 'slash1'
  private chainUntil = 0
  private usedAerial = false
  private evade: Position | null = null
  private evadeUntil = 0
  private thunderLanded = false
  private thunderTarget?: number
  private spell?: AstralCast

  constructor(
    id: HeroId,
    options: FighterOptions,
    private bounds: Bounds,
  ) {
    this.stats = stats(BASE_STATS, options.stats)
    const { maxHp, maxMp } = this.stats
    this.hero = {
      kind: 'hero',
      id,
      style: options.style ?? 'wind',
      x: options.x ?? 385,
      y: options.y ?? 594,
      z: 0,
      dir: 1,
      vx: 0,
      vy: 0,
      vz: 0,
      motion: 'idle',
      progress: 0,
      invulnerable: 0,
      armor: false,
      hp: clamp(options.hp ?? maxHp, 0, maxHp),
      maxHp,
      mp: clamp(options.mp ?? maxMp, 0, maxMp),
      maxMp,
      rage: clamp(options.rage ?? 30, 0, 100),
      charge: options.style === 'thunder' ? clamp(Math.floor(options.charge ?? 0), 0, THUNDER.threshold) : 0,
      cooldowns: { rise: 0, rush: 0, spin: 0, slam: 0, wave: 0, ultimate: 0 },
      dashCooldown: 0,
    }

    bound(this.hero, this.bounds)
    if (!this.hero.hp) this.hero.motion = 'dead'
  }

  /** Equipment swaps preserve resource ratios and cannot resurrect a fallen hero. */
  setStats(patch: StatPatch) {
    const h = this.hero
    this.stats = stats(this.stats, patch)
    const { maxHp, maxMp } = this.stats
    if (h.hp && h.maxHp !== maxHp) h.hp = Math.max(1, Math.round((h.hp / h.maxHp) * maxHp))
    if (h.maxMp !== maxMp) h.mp = h.maxMp ? (h.mp / h.maxMp) * maxMp : 0
    h.maxHp = maxHp
    h.maxMp = maxMp
  }

  /** Return false when a potion would be wasted. */
  heal(hp: number, mp = 0) {
    const h = this.hero
    if (!h.hp) return false
    const { hp: oldHp, mp: oldMp } = h
    h.hp = clamp(oldHp + hp, oldHp, h.maxHp)
    h.mp = clamp(oldMp + mp, oldMp, h.maxMp)
    return h.hp > oldHp || h.mp > oldMp
  }

  revive() {
    const h = this.hero
    if (h.hp) return false
    h.hp = h.maxHp
    h.mp = h.maxMp
    h.z = h.vx = h.vy = h.vz = 0
    h.invulnerable = 120
    h.dashCooldown = this.chainUntil = 0
    for (const key of skills) h.cooldowns[key] = 0
    this.releaseInput()
    this.evade = null
    this.usedAerial = false
    this.pose('idle')
    return true
  }

  /** Clear buffered buttons when the canvas loses focus or a menu takes control. */
  releaseInput() {
    this.dx = this.dy = 0
    this.targetId = undefined
    this.held.clear()
    this.pending.clear()
  }

  /**
   * Called once per group of connected hits. A piercing wave can arrive
   * during a later attack, so its own contact history travels with it.
   */
  thunderContact(move: Move, waveLanded: boolean) {
    const h = this.hero
    if (h.style !== 'thunder' || !h.hp) return
    if (move === 'wave' ? waveLanded : this.thunderLanded) return
    if (move !== 'wave') this.thunderLanded = true
    if (h.charge === THUNDER.threshold) {
      if (!isSkill(move)) return
      h.charge = 0
      return { charge: 0, target: move === 'wave' ? undefined : this.thunderTarget }
    }
    if (isSkill(move) || move === 'slash3' || move === 'aerial') {
      h.charge++
      return { charge: h.charge }
    }
  }

  /** Reflux belongs to the heavy projectile, not the current animation.
   * Call once at the first successful contact, even when it pierces a group. */
  reflux(move: Move) {
    const h = this.hero
    if (h.style !== 'astral' || move !== 'slash3' || !h.hp) return false
    const duel = this.bounds.duelBounds
    const refund = duel ? ASTRAL.duelRefundTicks : ASTRAL.refundTicks
    for (const key of skills) {
      if (key !== 'ultimate') h.cooldowns[key] = Math.max(0, h.cooldowns[key] - refund)
    }
    h.mp = Math.min(h.maxMp, h.mp + (duel ? ASTRAL.duelRefundMp : ASTRAL.refundMp))
    return true
  }

  read(input: Partial<Input>) {
    if (!this.hero.hp) return
    const x = input.x ?? 0
    const y = input.y ?? 0
    const length = Math.max(1, Math.hypot(x, y))
    this.dx = x / length
    this.dy = y / length
    this.targetId = input.targetId
    for (const key of buttons) {
      if (input[key]) {
        if (!this.held.has(key)) this.pending.set(key, key === 'attack' ? 16 : 12)
        this.held.add(key)
      } else this.held.delete(key)
    }
  }

  private legal(key: Button) {
    const h = this.hero
    const t = this.heroAge
    const motion = h.motion
    if (key === 'jump' && h.z > 0) return false
    if (key === 'attack' && h.z > 0 && this.usedAerial) return false
    switch (motion) {
      case 'idle':
      case 'run':
      case 'jump':
        return true
      case 'hurt':
        return key === 'dash' && t >= (this.bounds.duelBounds ? DUEL_RULES.hurtDash : 6)
      case 'down':
        return key === 'dash' && t >= (this.bounds.duelBounds ? DUEL_RULES.downDash : 14)
      case 'dead':
      case 'ultimate':
        return false
      case 'dash':
        return t >= 10 && key !== 'dash'
      default: {
        const spec = MOVES[motion]
        if (key === 'dash') return t >= spec.frames[0] + 1
        if (key !== 'attack' && key !== 'jump' && (motion.startsWith('slash') || motion === 'aerial')) {
          return t >= spec.frames[0] + 3
        }
        return t >= spec.cancel
      }
    }
  }

  private choose(frame: Frame) {
    const h = this.hero
    const info = skillsFor(h.style)
    for (const key of buttons) {
      const time = this.pending.get(key) ?? 0
      if (!time && !(key === 'attack' && this.held.has(key))) continue
      if (key !== 'attack' && key !== 'jump') {
        const cooldown = key === 'dash' ? h.dashCooldown : h.cooldowns[key]
        if (cooldown > 0 && cooldown < time) continue
        const reason =
          cooldown > 0
            ? 'cooldown'
            : key === 'ultimate' && h.rage < 100
              ? 'rage'
              : key !== 'dash' && h.mp < info[key].mp
                ? 'mp'
                : null
        if (reason) {
          frame.events.push({ type: 'denied', ...point(h), button: key, reason })
          this.pending.delete(key)
          continue
        }
      }
      if (!this.legal(key)) continue
      if (key === 'attack' && h.style === 'astral' && !h.z && !this.dx && !this.dy && this.held.has(key)) {
        const approach = approachShot(h, astralAim(h, frame, 0, this.targetId))
        if (approach) {
          this.dx = approach.x
          this.dy = approach.y
          continue
        }
      }
      this.pending.delete(key)
      const slash = frame.tick < this.chainUntil ? this.nextSlash : 'slash1'
      this.begin(key === 'attack' ? (h.z > 0 ? 'aerial' : slash) : key, frame)
      break
    }
    for (const [key, ticks] of this.pending) {
      if (ticks <= 1) this.pending.delete(key)
      else this.pending.set(key, ticks - 1)
    }
  }

  private pose(motion: HeroMotion) {
    this.spell = undefined
    this.heroAge = 0
    this.hero.motion = motion
    this.hero.progress = 0
    this.hero.armor = motion === 'spin' || motion === 'slam' || motion === 'ultimate'
  }

  private get duration() {
    const motion = this.hero.motion
    return motion === 'hurt' ? this.hurtDuration : HERO_MOTIONS[motion]
  }

  private begin(motion: Move | 'dash' | 'jump', frame: Frame) {
    const h = this.hero
    const { dx, dy } = this
    this.pose(motion)
    this.startX = h.x
    this.startZ = h.z
    h.dir = facing(dx * 8, h.dir)
    this.stepX = this.stepY = 0
    if (motion === 'dash') {
      const length = Math.hypot(dx, dy)
      this.stepX = (length ? dx / length : h.dir) * 12.9
      this.stepY = (length ? dy / length : 0) * 9.5
      this.evade = point(h)
      this.evadeUntil = frame.tick + 9
      h.dashCooldown = dashCooldownFor(h.style)
      h.invulnerable = Math.max(h.invulnerable, 15)
      h.vz = Math.min(h.vz, 1.5)
    } else if (motion === 'jump') {
      h.vz = 14.4
    } else {
      const reach = motion === 'wave' ? 1020 : motion === 'ultimate' ? 720 : motion === 'rush' ? 470 : 340
      const target =
        h.style === 'astral'
          ? astralAim(h, frame, dx, this.targetId)
          : (frame.opponent ?? aim(h, frame.foes, dx, reach, this.targetId))
      if (h.style === 'thunder') {
        this.thunderLanded = false
        this.thunderTarget = target?.id
      }
      if (target && (frame.opponent || h.style === 'astral' || Math.abs(dx) < 0.15)) {
        h.dir = facing(target.x - h.x, h.dir)
      }
      if (h.style === 'astral') this.spell = new AstralCast(motion, h, target, this.bounds, dy)
      else {
        const distance = target ? (target.x - h.x) * h.dir : Infinity
        const gap = target ? target.y - h.y : 0
        // Clamp the approach step so close swings don't pass through their target.
        let stride = 35 + Math.abs(dx) * 34
        if (motion === 'slash3' || motion === 'rise' || motion === 'aerial') stride += 28
        if (motion === 'slam') stride = 178
        if (motion === 'wave') stride = 10
        if (motion === 'ultimate') stride = target ? 208 : 0
        const travel = motion === 'slam' ? 24 : motion === 'rush' ? 17 : MOVES[motion].frames[0]
        this.stepX = (h.dir * clamp(distance - 84, 0, stride)) / travel
        if (motion === 'rush') this.stepX = h.dir * 16.2
        const assist = motion === 'slam' || motion === 'rush' ? 72 : 37
        this.stepY = (target && dy * gap >= 0 ? clamp(gap * 0.69, -assist, assist) : dy * assist) / travel
      }
      if (motion === 'aerial') {
        this.usedAerial = true
        h.vz = clamp(h.vz, -6, 3)
      }
      if (isSkill(motion)) {
        const info = skillsFor(h.style)[motion]
        h.cooldowns[motion] = info.cooldown
        h.mp -= info.mp
        if (motion === 'ultimate') {
          h.rage = 0
          h.invulnerable = Math.max(h.invulnerable, HERO_MOTIONS.ultimate)
        }
      } else if (motion !== 'aerial') {
        this.nextSlash = motion === 'slash1' ? 'slash2' : motion === 'slash2' ? 'slash3' : 'slash1'
        this.chainUntil = frame.tick + HERO_MOTIONS[motion] + 19
      }
    }
    action(frame.events, h, -1, true, this.spell?.focus)
  }

  /** Resolve movement and button edges before either player applies damage. */
  advance(frame: Frame): Swing | undefined {
    const h = this.hero
    if (!h.hp) {
      fall(h, frame.events)
      h.progress = progress(++this.heroAge, HERO_MOTIONS.dead)
      return
    }
    if (h.dashCooldown) h.dashCooldown--
    if (h.invulnerable) h.invulnerable--
    for (const key of skills) if (h.cooldowns[key]) h.cooldowns[key]--
    h.mp = Math.min(h.maxMp, h.mp + 0.06)
    if (frame.tick > this.evadeUntil) this.evade = null
    this.heroAge++
    if (h.motion === 'idle' || h.motion === 'run') this.heroAge %= HERO_MOTIONS[h.motion]
    else if (
      this.heroAge >= this.duration &&
      h.motion !== 'jump' &&
      !(frame.opponent && h.motion === 'down' && h.z > 0)
    ) {
      if (frame.opponent && h.motion === 'down')
        h.invulnerable = Math.max(h.invulnerable, DUEL_RULES.wakeGuard)
      this.pose(h.z > 0 ? 'jump' : 'idle')
      if (h.z > 0) this.heroAge = Math.max(0, Math.round((14.4 - h.vz) / GRAVITY))
    }

    this.choose(frame)
    const t = this.heroAge
    const speed = 7.25 * this.stats.speed * (h.style === 'thunder' ? THUNDER.speed : 1)
    const motion = h.motion
    if (motion === 'down' || motion === 'hurt') {
      h.vx *= 0.81
      h.vy *= 0.81
    } else if (motion === 'dash') {
      const ease = 1.6 - 0.08 * t
      h.vx = this.stepX * ease
      h.vy = this.stepY * ease
    } else if (this.spell) {
      this.spell.travel(h, t, speed, this.dx, this.dy, this.held.has('attack'))
    } else if (isMove(motion)) {
      const travel = motion === 'slam' ? 24 : motion === 'rush' ? 17 : MOVES[motion].frames[0]
      h.vx = t < travel ? this.stepX : 0
      h.vy = t < travel ? this.stepY : 0
      if (motion === 'spin') {
        h.vx = this.dx * speed * 0.52
        h.vy = this.dy * speed * 0.4
      }
      if (motion === 'rise' && t === 7) h.vz = 7.2
      if (motion === 'aerial' && t === 6 && h.z > 0) h.vz = Math.min(h.vz, -9)
    } else {
      const air = motion === 'jump'
      h.vx = speed * this.dx * (air ? 0.91 : 1)
      h.vy = speed * this.dy * (air ? 0.6 : 0.72)
      h.dir = frame.opponent ? facing(frame.opponent.x - h.x, h.dir) : facing(this.dx * 8, h.dir)
      if (!air) {
        const next = this.dx || this.dy ? 'run' : 'idle'
        if (next !== motion) this.pose(next)
      }
    }
    h.x += h.vx
    h.y += h.vy
    bound(h, this.bounds)
    if (motion === 'ultimate' && this.spell) {
      if (this.spell.hover(h, t, this.startZ)) {
        this.usedAerial = false
        frame.events.push({ type: 'land', ...point(h) })
      }
    } else if (motion === 'slam' && t <= 24) {
      const p = t / 24
      h.z = this.startZ * (1 - p) + 130 * 4 * p * (1 - p)
      h.vz = 0
      if (t === 24) {
        this.usedAerial = false
        frame.events.push({ type: 'land', ...point(h) })
      }
    } else if (fall(h, frame.events)) {
      this.usedAerial = false
      if (frame.opponent && motion === 'down') {
        h.invulnerable = Math.max(h.invulnerable, DUEL_RULES.wakeGuard + Math.max(0, HERO_MOTIONS.down - t))
      }
    }
    if (motion === 'jump' && h.z === 0) this.pose(h.vx || h.vy ? 'run' : 'idle')
    h.progress = progress(this.heroAge, this.duration)

    if (frame.afterKO || !isMove(motion)) return
    const frames = MOVES[motion].frames
    const index = frames.indexOf(t)
    if (index < 0) return
    const final = index === frames.length - 1
    const focus = this.spell?.origin(h)
    action(frame.events, h, index, final, focus)
    // Include the path already travelled even after crossing the target.
    const trail = motion === 'rush' ? Math.abs(h.x - this.startX) + 35 : undefined
    return { move: motion, final, trail, focus, target: this.spell?.target }
  }

  /**
   * Test the actor and the dash's starting footprint. A perfect evade needs to
   * avoid a real attack, not just start a dash somewhere during a warning.
   */
  defend(contains: (actor: Position) => boolean, events: CombatEvent[]) {
    const h = this.hero
    const contact = contains(h)
    if (this.evade && (contact || contains(this.evade))) {
      this.evade = null
      // Leave a small punishable window before another arena dash.
      h.invulnerable = Math.max(h.invulnerable, this.bounds.duelBounds ? DUEL_RULES.perfectGuard : 22)
      h.dashCooldown = Math.min(h.dashCooldown, this.bounds.duelBounds ? DUEL_RULES.perfectCooldown : 12)
      h.rage = Math.min(100, h.rage + 18)
      h.mp = Math.min(h.maxMp, h.mp + 15)
      if (h.style === 'thunder') h.charge = Math.min(THUNDER.threshold, h.charge + THUNDER.perfect)
      events.push({ type: 'perfect', ...point(h) })
      return 'perfect'
    }
    if (!contact) return 'miss'
    return h.invulnerable ? 'block' : 'open'
  }

  /** Arena reactions are deferred until both players' contacts are known. */
  react(down: boolean, vx: number, vy: number, vz: number, hurtDuration = HERO_MOTIONS.hurt) {
    const h = this.hero
    this.chainUntil = 0
    this.hurtDuration = hurtDuration
    h.vx = vx
    h.vy = vy
    h.vz = vz
    this.pose(!h.hp ? 'dead' : down ? 'down' : 'hurt')
    if (!h.hp) this.releaseInput()
  }

  receive(
    sourceId: number,
    move: FoeAttack,
    damage: number,
    dir: Direction,
    contains: (actor: Position) => boolean,
    events: CombatEvent[],
  ): Contact {
    const result = this.defend(contains, events)
    if (result !== 'open') return result
    const h = this.hero
    const taken = Math.max(1, Math.round(((damage * 200) / (200 + this.stats.def)) * (h.armor ? 0.55 : 1)))
    h.hp = Math.max(0, h.hp - taken)
    const down = !h.armor && (move === 'quake' || move === 'smash' || move === 'charge')
    events.push({
      type: 'hit',
      ...point(h),
      z: h.z + 91,
      dir,
      sourceId,
      move,
      damage: taken,
      kill: !h.hp,
      crit: false,
      combo: 0,
      armor: h.armor,
      launch: down,
    })
    h.invulnerable = down ? 51 : 36
    h.rage = Math.min(100, h.rage + 7)
    if (h.armor && h.hp > 0) return 'armor'
    this.react(down, dir * (down ? 11 : 8), 0, down ? 6.2 : Math.min(2, h.vz))
    if (!h.hp) events.push({ type: 'death', ...point(h) })
    return down ? 'down' : 'hurt'
  }
}
