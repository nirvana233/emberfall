import { flyStar, isAstralShot, pierces, starFlight } from './astral'
import { ASTRAL, ASTRAL_MUZZLES, COMBO_TICKS, FOE_INFO, FROST, THUNDER } from './data'
import { DuelRules, arenaBounds } from './duel'
import { Fighter, type Swing } from './fighter'
import {
  animate,
  approach,
  ATTACKS,
  chooseAttack,
  chooseTarget,
  enemy,
  inside,
  windup,
  type Enemy,
} from './foes'
import { clamp, facing, isSkill, MOVES, overlaps, powerFor, type Move } from './moves'
import { action, bound, fall, GRAVITY, point, progress } from './shared'
import type {
  AstralShot,
  CombatEvent,
  CombatOptions,
  Direction,
  DuelBounds,
  Foe,
  FoeAttack,
  FoeKind,
  Hero,
  Input,
  Position,
  Projectile,
  Realm,
  SpawnOptions,
  StatPatch,
  Telegraph,
} from './types'

type StandardShot = Exclude<Projectile['kind'], 'star' | 'comet'>
type Shot = Projectile & {
  age: number
  life: number
  damage: number
  touched: Set<number>
} & ({ kind: StandardShot } | { kind: 'star' | 'comet'; move: AstralShot; vz: number })

type Impact = Pick<
  Extract<CombatEvent, { type: 'hit' }>,
  'damage' | 'crit' | 'shatter' | 'reflux' | 'charge' | 'arc' | 'arcFrom'
>

const impactHeight = (foe: Foe) => foe.z + FOE_INFO[foe.kind].height * 0.53
const noDuel = Object.freeze([0, 0])

/** One room of deterministic, fixed-rate combat. No rendering or wall clock dependencies. */
export class Combat {
  readonly width: number
  readonly minY: number
  readonly maxY: number
  readonly hero: Hero
  readonly foes: Enemy[] = []
  readonly telegraphs: Telegraph[] = []
  readonly projectiles: Shot[] = []
  readonly difficulty: number
  readonly realm: Realm
  readonly duel: boolean
  readonly duelBounds?: DuelBounds
  private readonly arena?: DuelRules
  readonly partner?: Hero
  readonly heroes: readonly Hero[]
  private readonly fighters: Fighter[]
  tick = 0
  hitstop = 0
  combo = 0
  comboTime = 0
  maxCombo = 0
  kills = 0
  damageDealt = 0
  damageTaken = 0
  perfectDodges = 0

  private seed: number
  private serial = 0
  // Continuous fire must not consume the low enemy IDs used by network targeting.
  private starSerial = 0x10000
  private events: CombatEvent[] = []
  private enemyTurn = 0

  constructor(options: CombatOptions = {}) {
    this.width = Math.max(360, options.width ?? 2020)
    this.minY = options.minY ?? 475
    this.maxY = Math.max(this.minY, options.maxY ?? 682)
    this.difficulty = Math.max(0.01, options.difficulty ?? 1)
    this.seed = options.seed ?? 0x495c32
    this.realm = options.realm ?? 'sky'
    this.duel = options.duel ?? false
    const limits = (this.duelBounds = this.duel ? arenaBounds(this.width, options.duelBounds) : undefined)
    const bounds = { width: this.width, minY: this.minY, maxY: this.maxY, duelBounds: limits }
    const opening = limits ? (limits.right - limits.left) * 0.22 : 0
    const host = new Fighter(
      0,
      limits ? { ...options, x: options.x ?? limits.left + opening } : options,
      bounds,
    )
    this.hero = host.hero
    this.fighters = [host]
    if (options.partner || limits) {
      const { x, y, style } = this.hero
      const guest = new Fighter(
        -1,
        {
          style: style === 'wind' ? 'frost' : 'wind',
          stats: limits ? options.stats : undefined,
          x: limits ? limits.right - opening : x > 172 ? x - 118 : x + 118,
          y: limits ? y : y < this.maxY - 45 ? y + 43 : y - 43,
          ...options.partner,
        },
        bounds,
      )
      this.partner = guest.hero
      this.fighters.push(guest)
      if (limits) this.arena = new DuelRules([host, guest], limits)
    }
    this.heroes = this.fighters.map((f) => f.hero)
  }

  get cleared() {
    return this.duel ? !!this.hero.hp && !this.partner?.hp : !this.foes.some((foe) => foe.hp > 0)
  }
  get defeated() {
    return !this.hero.hp && (this.duel || !this.partner?.hp)
  }
  /** Duel HUD counters use seat order [hero, partner], not the signed IDs. */
  get duelCombos(): readonly number[] {
    return this.arena?.combos ?? noDuel
  }
  get duelComboTime(): readonly number[] {
    return this.arena?.comboTime ?? noDuel
  }
  /** Number of frost marks received by each fighter. */
  get duelMarks(): readonly number[] {
    return this.arena?.marks ?? noDuel
  }
  get stats() {
    return this.fighters[0].stats
  }

  private fighter(id: number): Fighter | undefined {
    return id === 0 ? this.fighters[0] : id === -1 ? this.fighters[1] : undefined
  }

  statsFor(heroId = 0) {
    const fighter = this.fighter(heroId)
    if (!fighter) throw new RangeError('Unknown hero ' + heroId)
    return fighter.stats
  }

  spawn(kind: FoeKind, x: number, y: number, options: SpawnOptions = {}): Foe {
    const id = ++this.serial
    const target = chooseTarget(this.heroes, { id, x, y })
    const foe = enemy(id, kind, x, y, target, this.difficulty, options)
    bound(foe, this)
    this.foes.push(foe)
    return foe
  }

  setStats(patch: StatPatch, heroId = 0) {
    this.fighter(heroId)?.setStats(patch)
  }

  heal(hp: number, mp = 0, heroId = 0) {
    return this.fighter(heroId)?.heal(hp, mp) ?? false
  }

  revive(heroId = 0) {
    const wiped = this.defeated
    if (!this.fighter(heroId)?.revive()) return false
    if (wiped) this.hitstop = 0
    return true
  }

  releaseInput(heroId?: number) {
    for (const fighter of this.fighters) {
      if (heroId === undefined || fighter.hero.id === heroId) fighter.releaseInput()
    }
  }

  /**
   * Call exactly once per 1/60 s. Both controllers receive their button edges
   * even during hitstop, so a tap between two impact frames cannot disappear.
   */
  step(input: Partial<Input> = {}, partnerInput: Partial<Input> = {}): CombatEvent[] {
    this.events = []
    this.fighters[0].read(input)
    this.fighters[1]?.read(partnerInput)
    if (this.hitstop > 0) {
      this.hitstop--
      return this.events
    }
    this.tick++
    if (this.arena) {
      this.stepDuel(this.arena)
      return this.events
    }
    if (this.comboTime > 0 && --this.comboTime === 0) this.combo = 0
    for (const foe of this.foes) {
      if (foe.frozen) foe.frozen--
      if (foe.marks && this.tick >= foe.markExpiry) foe.marks = 0
    }

    const frame = { tick: this.tick, foes: this.foes, events: this.events }
    const host = this.fighters[0].advance(frame)
    const guest = this.fighters[1]?.advance(frame)
    if (this.defeated) return this.events
    // Both attacks see the same pre-hit state. Alternate tie priority so
    // neither player gets every last hit on synchronized attacks.
    if (guest && this.tick % 2) this.swing(this.fighters[1], guest)
    if (host) this.swing(this.fighters[0], host)
    if (guest && !(this.tick % 2)) this.swing(this.fighters[1], guest)

    for (let i = 0; i < this.foes.length; i++) {
      const foe = this.foes[i]
      if (foe.motion === 'dead' && foe.age >= foe.duration - 1) {
        this.foes.splice(i--, 1)
        continue
      }
      if (!foe.frozen) this.opponent(foe)
      if (this.defeated) break
    }
    if (!this.defeated) this.fly()
    this.telegraphs.length = 0
    for (const foe of this.foes) {
      for (const warning of foe.warnings) if (warning.remaining > 0) this.telegraphs.push(warning)
    }
    return this.events
  }

  private stepDuel(arena: DuelRules) {
    const swings = arena.advance({ tick: this.tick, foes: this.foes, events: this.events })
    if (!swings) return
    for (const [seat, swing] of swings.entries()) {
      if (swing) this.swing(this.fighters[seat], swing)
    }
    this.fly()
    arena.resolve(this.events, () => this.random())
    this.freeze(arena.stop)
    this.combo = arena.combos[0]
    this.comboTime = arena.comboTime[0]
    this.maxCombo = Math.max(this.maxCombo, ...arena.combos)
    this.damageDealt = arena.damage[0]
    this.damageTaken = arena.damage[1]
    this.perfectDodges = arena.perfectDodges
    if (arena.ended) {
      this.kills = this.cleared ? 1 : 0
      this.projectiles.length = 0
      this.releaseInput()
    }
  }

  // Mulberry32. Separate from cosmetic randomness, reproducible even with seed = 0.
  private random() {
    let n = (this.seed = (this.seed + 0x6d2b79f5) | 0)
    n = Math.imul(n ^ (n >>> 15), n | 1)
    n ^= n + Math.imul(n ^ (n >>> 7), n | 61)
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296
  }

  private freeze(ticks: number) {
    this.hitstop = Math.max(this.hitstop, ticks)
  }

  private swing(fighter: Fighter, { move, final, trail, focus, target }: Swing) {
    const h = fighter.hero
    if (h.style === 'astral' && focus && isAstralShot(move)) {
      this.projectiles.unshift({
        ...starFlight(h, move, focus, target),
        id: ++this.starSerial,
        progress: 0,
        age: -1,
        damage: 0,
        touched: new Set(),
      })
      return
    }
    if (move === 'wave') {
      this.projectile(h, 'wave', h.dir * (h.style === 'frost' ? 22 : 19), 0, 0)
      return
    }
    this.connect(fighter, move, final, focus ? { ...focus, dir: h.dir } : h, trail)
  }

  /** Resolve a whole strike before the lightning seeks surviving targets. */
  private connect(
    fighter: Fighter,
    move: Move,
    final: boolean,
    origin: Position,
    trail?: number,
    touched?: Set<number>,
  ) {
    if (this.arena) {
      this.arena.contact(fighter, move, final, origin, this.events, trail, touched)
      return
    }
    const targets = this.foes.filter(
      (foe) => foe.hp && !touched?.has(foe.id) && overlaps(move, origin, foe, fighter.hero.style, trail),
    )
    if (!targets.length) return
    if (fighter.hero.style === 'astral' && isAstralShot(move) && targets.length > 1) {
      // A close-range release may sweep several bodies. The first body along
      // the ray intercepts an ordinary star, regardless of enemy spawn order.
      targets.sort((a, b) => (a.x - b.x) * origin.dir)
      if (!pierces(move)) targets.length = 1
    }
    const thunder = fighter.thunderContact(move, !!touched?.size)
    const reflux = !touched?.size && fighter.reflux(move)
    let primary = targets[0]
    if (thunder?.charge === 0 && targets.length > 1) {
      const distance = (f: Foe) => Math.abs(f.x - origin.x) + Math.abs(f.y - origin.y) * 1.6
      primary =
        targets.find((foe) => foe.id === thunder.target) ??
        targets.reduce((a, b) => (distance(a) <= distance(b) ? a : b))
    }
    this.outgoing(fighter, primary, move, final, origin.dir, thunder?.charge, reflux)
    for (const foe of targets) {
      touched?.add(foe.id)
      if (foe !== primary) this.outgoing(fighter, foe, move, final, origin.dir)
    }
    if (thunder?.charge === 0) this.chain(fighter, primary, move)
  }

  /** Each arc is a separate hit, but a discharge can visit each enemy only once. */
  private chain(fighter: Fighter, from: Enemy, move: Move) {
    const seen = new Set([from])
    for (const arc of [2, 3] as const) {
      let next: Enemy | undefined
      let nearest: number = THUNDER.range
      for (const foe of this.foes) {
        if (!foe.hp || seen.has(foe)) continue
        const distance = Math.hypot(foe.x - from.x, (foe.y - from.y) * 1.5, foe.z - from.z)
        if (distance > nearest || (next && distance === nearest)) continue
        nearest = distance
        next = foe
      }
      if (!next) break
      const dir = facing(next.x - from.x, fighter.hero.dir)
      this.hurtFoe(fighter, next, move, false, dir, {
        damage: Math.max(1, Math.round(fighter.stats.atk * THUNDER.chain[arc - 2])),
        crit: false,
        arc,
        arcFrom: { x: from.x, y: from.y, z: impactHeight(from) },
      })
      seen.add(next)
      from = next
    }
  }

  private outgoing(
    fighter: Fighter,
    foe: Enemy,
    move: Move,
    final: boolean,
    direction: Direction,
    charge?: number,
    reflux?: boolean,
  ) {
    const { hero: h, stats } = fighter
    const crit = this.random() < stats.crit
    const level = isSkill(move) ? stats.skills[move] : 1
    const power = powerFor(h.style, move, final)
    let shatter = false
    if (h.style === 'frost') {
      if (!foe.marks) foe.markExpiry = this.tick + FROST.window
      if (++foe.marks >= FROST.threshold) {
        foe.marks = 0
        shatter = true
        if (foe.kind !== 'boss') {
          foe.frozen = FROST.freeze
          foe.armor = false
        }
      }
    }
    const scale =
      (0.95 + this.random() * 0.1) *
      (crit ? 1.65 : 1) *
      (1 + Math.min(0.24, this.combo * 0.012)) *
      (1 + 0.1 * (level - 1))
    const bonus = stats.atk * (shatter ? FROST.shatter : charge === 0 ? THUNDER.bonus : 0)
    const damage = Math.max(1, Math.round(stats.atk * power * scale + bonus))
    const impact: Impact = { damage, crit }
    if (shatter) impact.shatter = true
    if (reflux) impact.reflux = true
    if (charge !== undefined) impact.charge = charge
    if (charge === 0) {
      impact.arc = 1
      impact.arcFrom = { x: h.x + h.dir * 32, y: h.y, z: h.z + 96 }
    }
    this.hurtFoe(fighter, foe, move, final, direction, impact)
  }

  private hurtFoe(
    fighter: Fighter,
    foe: Enemy,
    move: Move,
    final: boolean,
    direction: Direction,
    impact: Impact,
  ) {
    const h = fighter.hero
    const { damage, crit, arc } = impact
    const spec = MOVES[move]
    // Secondary arcs count toward damage, kills and combo. They don't generate
    // further resources or disturb a launcher, warning or freeze in progress.
    const direct = !arc || arc === 1
    this.damageDealt += Math.min(foe.hp, damage)
    foe.hp = Math.max(0, foe.hp - damage)
    this.combo++
    this.maxCombo = Math.max(this.maxCombo, this.combo)
    this.comboTime = COMBO_TICKS
    if (direct && h.hp && move !== 'ultimate') {
      const gain = !isSkill(move) ? 5 : spec.frames.length > 1 ? 2 : 4
      h.rage = Math.min(100, h.rage + gain + (!foe.hp ? 5 : 0))
      if (!isSkill(move)) h.mp = Math.min(h.maxMp, h.mp + 3)
    }
    const armor = foe.armor && foe.hp > 0
    const lift = final ? spec.lift : 0
    const dir =
      direct && (move === 'spin' || move === 'slam' || move === 'ultimate')
        ? facing(foe.x - h.x, direction)
        : direction
    this.events.push({
      type: 'hit',
      ...point(foe),
      z: impactHeight(foe),
      dir,
      sourceId: h.id,
      move,
      ...impact,
      kill: !foe.hp,
      launch: lift > 0 && !armor,
      armor,
      combo: this.combo,
    })
    if (direct) this.freeze((move === 'ultimate' && final ? 8 : spec.stop) + (crit ? 1 : 0) + (arc ? 2 : 0))
    if (foe.hp === 0) {
      animate(foe, 'dead', 40)
      foe.armor = false
      foe.frozen = foe.marks = 0
      foe.vx = dir * (foe.kind === 'boss' ? 1.5 : 6)
      foe.vz = foe.kind === 'boss' ? 0 : 6
      this.events.push({ type: 'death', ...point(foe) })
      this.kills++
      this.freeze(foe.kind === 'boss' ? 14 : this.cleared ? 7 : 4)
      return
    }
    const threshold = this.realm === 'sea' ? 0.6 : 0.5
    if (foe.kind === 'boss' && foe.phase === 1 && foe.hp <= foe.maxHp * threshold) {
      foe.phase = 2
      foe.pattern = foe.attack === (this.realm === 'sea' ? 'quake' : 'barrage') ? 1 : 0
      this.events.push({ type: 'phase', ...point(foe), phase: 2 })
    }
    if (armor || !direct) return
    foe.vx = dir * (final ? spec.push : 0)
    foe.vy = 0
    if (!final && move === 'rush') foe.vx = direction * 12
    if (!final && (move === 'spin' || move === 'ultimate')) {
      const focus = h.style === 'astral' && move === 'ultimate' ? ASTRAL.ultimateFocus : 69
      foe.vx = clamp((h.x + h.dir * focus - foe.x) * 0.12, -19, 19)
      foe.vy = (h.y - foe.y) * 0.12
    }
    if (lift || foe.z > 0) {
      // A fresh launcher gets the full arc. Repeated contacts progressively
      // lower the juggle to blade height instead of pinning it over the hero.
      const ceiling = move === 'rise' ? 181 : move === 'spin' ? 73 : 129
      const headroom = ceiling - foe.z
      foe.vz = headroom > 0 ? Math.min(Math.sqrt(headroom * 2 * GRAVITY), lift || 5.4) : Math.min(foe.vz, -2)
      // Solve z(n) = z + v*n - g*n*(n-1)/2 for the actual landing tick.
      const v = foe.vz + GRAVITY / 2
      const flight = (v + Math.sqrt(v * v + 2 * GRAVITY * foe.z)) / GRAVITY
      animate(foe, 'air', Math.max(2, Math.ceil(flight)))
    } else animate(foe, 'hurt', 12)
  }

  /** Each hero must dodge independently, even in a shared area of effect. */
  private incoming(
    sourceId: number,
    move: FoeAttack,
    damage: number,
    direction: Direction | ((h: Hero) => Direction),
    contains: (actor: Position) => boolean,
    touched?: Set<number>,
  ) {
    let contact = false
    for (const fighter of this.fighters) {
      const h = fighter.hero
      if (!h.hp || touched?.has(h.id)) continue
      const before = h.hp
      const dir = typeof direction === 'function' ? direction(h) : direction
      const result = fighter.receive(sourceId, move, damage, dir, contains, this.events)
      if (result === 'miss') continue
      contact = true
      touched?.add(h.id)
      if (result === 'block') continue
      if (result === 'perfect') {
        this.freeze(4)
        this.perfectDodges++
        continue
      }
      this.damageTaken += before - h.hp
      this.freeze(result === 'down' ? 5 : 3)
      if (result !== 'armor') this.comboTime = this.combo = 0
    }
    return contact
  }

  private opponent(foe: Enemy) {
    foe.age++
    if (foe.recovery > 0) foe.recovery--
    switch (foe.motion) {
      case 'hurt':
      case 'down':
      case 'air':
      case 'dead': {
        foe.x += foe.vx
        foe.y += foe.vy
        foe.vx *= 0.86
        foe.vy *= 0.84
        fall(foe, this.events)
        if (foe.motion === 'air' && !foe.z) animate(foe, 'down', 20)
        else if (foe.motion !== 'dead' && foe.motion !== 'air' && foe.age >= foe.duration) {
          animate(foe, 'idle', 75)
        }
        break
      }
      case 'windup':
      case 'attack':
        this.enemyAttack(foe)
        break
      default: {
        const target = chooseTarget(this.heroes, foe)
        foe.targetId = target.id
        const dx = Math.abs(foe.x - target.x)
        const dy = Math.abs(foe.y - target.y)
        const attack = chooseAttack(foe, dx, this.realm)
        const spec = ATTACKS[attack]
        const ready = !foe.recovery && this.tick >= this.enemyTurn
        if (ready && dx <= spec.range && dy <= spec.lane) {
          // Serialize wind-up starts and cap simultaneous melee pressure.
          let active = 0
          for (const other of this.foes) if (other.attack) active++
          if (active < 2) {
            this.enemyTurn = this.tick + 17
            windup(foe, attack, target, this, () => ++this.serial)
            action(this.events, foe)
            break
          }
        }
        approach(foe, target, this.foes, this.width, ready)
      }
    }
    bound(foe, this)
    foe.progress = progress(foe.age, foe.duration)
  }

  private enemyAttack(foe: Enemy) {
    const move = foe.attack!
    const spec = ATTACKS[move]
    const area = foe.warnings[0]
    for (const warning of foe.warnings) {
      warning.remaining = Math.max(0, warning.remaining - 1)
      warning.progress = 1 - warning.remaining / warning.duration
    }
    if (foe.motion === 'windup' && foe.age >= foe.duration) {
      animate(foe, 'attack', spec.duration)
      action(this.events, foe)
    }

    if (move === 'quake') {
      const p = clamp(1 - area.remaining / 26, 0, 1)
      foe.x = foe.startX + (area.x - foe.startX) * p
      foe.y = foe.startY + (area.y - foe.startY) * p
      foe.z = 135 * 4 * p * (1 - p)
    }
    if (foe.motion === 'windup') return

    const since = foe.age - spec.active
    const dir = foe.dir
    const damage = foe.atk * spec.damage
    if (move === 'slash' || move === 'cleave') {
      const t = clamp(foe.age / (spec.active + 3), 0, 1)
      foe.x = foe.startX + dir * t * (move === 'slash' ? 57 : 49)
      if (move === 'slash') foe.z = 21 * 4 * t * (1 - t)
    }
    if (since >= 0) this.resolveAttack(foe, move, damage, since)
    if (move === 'charge' && since >= 0 && since < 19) {
      const p = (since + 1) / 19
      foe.x = foe.startX + (area.x2 - foe.startX) * p
      this.incoming(
        foe.id,
        move,
        damage,
        dir,
        (target) => inside(area, target) && Math.abs(target.x - foe.x) <= 103,
        foe.struck,
      )
    }
    if (foe.age >= foe.duration) {
      foe.recovery = spec.rest - (foe.phase === 2 ? 10 : 0)
      animate(foe, 'idle', 75)
    }
  }

  /**
   * Every warning holds its own intended impact tick. Resolve a fan together
   * and independent delayed areas one by one, using the previewed geometry.
   */
  private resolveAttack(foe: Enemy, move: FoeAttack, damage: number, since: number) {
    const { dir, warnings } = foe
    const area = warnings[0]
    const timing = area.duration + since
    const final = warnings[warnings.length - 1].duration === timing
    if (move === 'bolt' || move === 'barrage') {
      const speed = move === 'bolt' ? 8.6 : foe.empowered ? 12.1 : 10.8
      let released = false
      for (const line of warnings) {
        if (line.duration !== timing) continue
        if (!released) action(this.events, foe, since ? 1 : 0, final)
        released = true
        const dx = line.x2 - line.x
        const dy = line.y2 - line.y
        const k = speed / Math.hypot(dx, dy)
        this.projectile(foe, move, dx * k, dy * k, damage * (since ? 0.72 : 1))
      }
      return
    }

    if (since === 0) {
      action(this.events, foe, 0, final)
      if (move === 'charge') return
      this.incoming(
        foe.id,
        move,
        damage,
        (h) => facing(h.x - foe.x, dir),
        (target) => inside(area, target),
      )
      if (this.realm === 'sky') {
        if (move === 'quake') {
          this.projectile(foe, 'quake', -11, 0, damage * 0.62)
          this.projectile(foe, 'quake', 11, 0, damage * 0.62)
        } else if (move === 'cleave' && foe.empowered) {
          this.projectile(foe, 'quake', dir * 14, 0, damage * 0.72)
        }
      }
      return
    }

    for (let index = 1; index < warnings.length; index++) {
      const echo = warnings[index]
      if (echo.duration !== timing) continue
      const facingDir = facing(echo.x2 - echo.x, dir)
      this.events.push({
        type: 'strike',
        ...point(foe),
        kind: foe.kind,
        x: echo.x,
        y: echo.y,
        z: 0,
        dir: facingDir,
        attack: echo.attack,
        motion: 'attack',
        index,
        final: index === warnings.length - 1,
      })
      this.incoming(
        foe.id,
        echo.attack,
        damage * 0.72,
        (h) => facing(h.x - echo.x, facingDir),
        (target) => inside(echo, target),
      )
    }
  }

  private projectile(owner: Hero | Enemy, kind: StandardShot, vx: number, vy: number, damage: number) {
    const shot: Shot = {
      id: ++this.serial,
      sourceId: owner.id,
      kind,
      dir: vx < 0 ? -1 : 1,
      x: owner.x,
      y: owner.y,
      z: kind === 'quake' ? 16 : kind === 'wave' ? 62 : 76,
      vx,
      vy,
      progress: 0,
      age: 0,
      life: kind === 'wave' ? 57 : Math.ceil(812 / Math.hypot(vx, vy)),
      damage,
      touched: new Set(),
    }
    // Resolve the player's wave first on a simultaneous projectile impact.
    // A last kill cancels hostile shots so defeat and clear cannot both fire.
    if (owner.kind === 'hero') this.projectiles.unshift(shot)
    else this.projectiles.push(shot)
  }

  private fly() {
    for (let i = 0; i < this.projectiles.length; i++) {
      const shot = this.projectiles[i]
      if (shot.kind === 'star' || shot.kind === 'comet') {
        const owner = this.fighter(shot.sourceId)!
        const move = shot.move
        // Preserve the exact hand position for one rendered frame. Close
        // opponents can still be hit between the caster and that point.
        if (++shot.age > 0) flyStar(shot)
        shot.progress = shot.age / shot.life
        const trail = shot.age === 0 ? ASTRAL_MUZZLES[move].x + 36 : undefined
        this.connect(owner, move, true, shot, trail, shot.touched)
        const spent = shot.touched.size > 0 && (this.duel || !pierces(move))
        if (
          spent ||
          shot.age >= shot.life ||
          shot.x < (this.duelBounds?.left ?? 0) ||
          shot.x > (this.duelBounds?.right ?? this.width) ||
          shot.y < this.minY - 65 ||
          shot.y > this.maxY + 65
        ) {
          this.projectiles.splice(i--, 1)
        }
        continue
      }
      shot.x += shot.vx
      shot.y += shot.vy
      shot.progress = ++shot.age / shot.life
      let expired = false
      if (shot.kind === 'wave') {
        const owner = this.fighter(shot.sourceId)!
        this.connect(owner, 'wave', true, shot, undefined, shot.touched)
        if (this.duelBounds) {
          expired = shot.touched.size > 0 || shot.x < this.duelBounds.left || shot.x > this.duelBounds.right
        }
      } else {
        expired =
          this.cleared ||
          this.incoming(
            shot.sourceId,
            shot.kind,
            shot.damage,
            shot.dir,
            (target) =>
              Math.abs(target.x - shot.x) < 36 && Math.abs(target.y - shot.y) < 25 && target.z < shot.z + 27,
          )
      }
      if (
        expired ||
        shot.age >= shot.life ||
        shot.x < 0 ||
        shot.x > this.width ||
        shot.y < this.minY - 47 ||
        shot.y > this.maxY + 47
      ) {
        this.projectiles.splice(i--, 1)
      }
    }
  }
}
