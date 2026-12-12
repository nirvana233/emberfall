import { Duel, DUEL_ROUTE, GRADES, type Grade } from '../party/duel'
import { Tower, createTower, type Blessing } from './tower'
import {
  Trial,
  TRIAL_REWARD,
  TRIAL_ROUTE,
  companion,
  packInput,
  type PartyMode,
  type HeroInput,
  type Seat,
} from '../party/trial'
import type { MatchLink } from '../party/link'
import { Combat } from '../combat/combat'
import type { CombatEvent, FoeKind, HeroStyle, Realm } from '../combat'
import { Profile, no, startRun, yes, type Result, type Save } from '../progression/profile'
import { POTIONS, sellPrice, SLOTS, type Gear, type Potion } from '../progression/equipment'
import { clamp, rng } from '../util/math'
import { EXIT_X, HAVEN, isSkill, LOOT_VALUE, MODES, CHAPTER, WIDTH, HEROES } from './content'

export type Phase = 'ready' | 'combat' | 'interlude' | 'clear' | 'defeat' | 'won' | 'town' | 'choice'
export type DuelSetup = {
  mode: PartyMode
  grade?: Grade
  training?: boolean | 'guided'
  opponent: HeroStyle
  style?: HeroStyle
  seat?: Seat
  link?: MatchLink
  seed?: number
}
export type GameEvent =
  | CombatEvent
  | { type: 'duel-go' | 'duel-ko' | 'duel-point' | 'drill-clear' }
  | { type: 'walk'; x: number; y: number }
  | { type: 'room' | 'wave' | 'clear' | 'defeat' | 'won' }
  | { type: 'revive'; heroId?: number }
  | { type: 'blessing' }
  | { type: 'handoff'; reason: string }
  | { type: 'level'; level: number }
  | { type: 'restore'; potion: Potion; amount: number; heroId?: number }
  | { type: 'reward'; x: number; y: number; gold: number; xp: number; gear: Gear | null; sold: boolean }

type Death = Extract<CombatEvent, { type: 'death' }>
const MAX_POTIONS = 99
export const POTION_TICKS = 210

/** Owns the persistent adventure and the transient combat for the current area.
 * Checkpoints remember individual drops, so a reload never awards a slain foe twice.
 */
export class Session {
  combat!: Combat
  phase!: Phase
  clock = 0
  age = 0
  portalHold = 0
  awaitingInput = false
  cooldown: Record<Potion, number> = { hp: 0, mp: 0 }
  duel?: Duel
  tower?: Tower
  trial?: Trial
  partyMode?: PartyMode
  seat: Seat = 0
  link?: MatchLink
  private solo?: {
    combat: Combat
    phase: Phase
    age: number
    cooldown: Record<Potion, number>
    portalHold: number
  }
  private pendingSupply: HeroInput = {}
  private spawns = new Map<number, number>()
  private emit: (event: GameEvent) => void
  constructor(
    public profile: Profile,
    emit: (event: GameEvent) => void = () => {},
  ) {
    this.emit = emit
    this.load()
  }
  get challenge() {
    return !!(this.trial || this.tower || this.duel)
  }
  get run() {
    return this.profile.run
  }
  get player() {
    return this.combat.heroes[this.seat]
  }
  get partner() {
    return this.combat.heroes[1 - this.seat]
  }
  get stock() {
    return this.tower?.run.stock ?? this.trial?.stock[this.seat] ?? this.profile.data
  }
  get area() {
    return this.duel?.round ?? this.tower?.index ?? this.trial?.round ?? this.run.area
  }
  get realm() {
    return this.duel ? 'sky' : (this.tower?.realm ?? this.trial?.realm ?? this.run.realm)
  }
  get style() {
    return this.challenge ? this.player.style : this.profile.style
  }
  get chapter() {
    return CHAPTER[this.realm]
  }
  get route() {
    return this.duel ? DUEL_ROUTE : (this.tower?.stages ?? (this.trial ? TRIAL_ROUTE : this.chapter.stages))
  }
  get stage() {
    return this.route[this.area]
  }
  get finalArea() {
    return this.duel
      ? false
      : (this.tower?.boss ?? (this.trial ? this.area >= 1 : this.area === this.route.length - 1))
  }
  get canSwap() {
    return !this.challenge && (this.town || this.phase === 'clear' || this.phase === 'ready')
  }
  changeHero(style: HeroStyle): Result {
    if (!this.canSwap) return no('可在城镇、接战前或清场后切换角色')
    if (this.style === style) return no('该角色已在队伍中')
    this.save()
    const { x, y, dir } = this.player
    this.profile.data.style = style
    this.load()
    Object.assign(this.player, { x, y, dir })
    this.save()
    this.emit({ type: 'room' })
    return yes(HEROES[style].name + ' 出战')
  }
  get place() {
    return this.phase === 'town' ? HAVEN : this.stage
  }
  get mode() {
    return MODES[this.run.mode]
  }
  get wave() {
    return this.stage.waves[this.run.wave]
  }
  get waveCount() {
    return this.stage.waves.length
  }
  get areaTotal() {
    return this.stage.waves.flat().length
  }
  get areaKilled() {
    if (this.duel) return 0
    if (this.tower) return this.areaTotal - this.combat.foes.filter((f) => f.hp).length
    return (
      this.trial?.roundKills ??
      this.stage.waves.slice(0, this.run.wave).flat().length + this.run.claimed.length
    )
  }
  get getUpCost() {
    return this.run.revives === 0 ? 0 : 100
  }
  get finished() {
    return this.phase === 'choice' || this.phase === 'defeat' || this.phase === 'won'
  }
  get town() {
    return this.phase === 'town'
  }
  get score() {
    const r = this.run
    const pts =
      r.combo +
      Math.min(12, r.dodges * 4) +
      (r.taken === 0 ? 22 : r.taken < 900 ? 10 : 0) +
      (r.ticks < 7200 ? 14 : r.ticks < 14400 ? 8 : 0) -
      r.revives * 9
    return pts >= 62 ? 'SSS' : pts >= 49 ? 'SS' : pts >= 35 ? 'S' : pts >= 23 ? 'A' : 'B'
  }
  private setPhase(phase: Phase) {
    this.phase = phase
    this.age = 0
  }
  private load() {
    this.awaitingInput = false
    const p = this.profile,
      r = this.run,
      town = p.data.inTown,
      stats = p.stats
    this.setPhase(town ? 'town' : r.phase)
    this.portalHold = 0
    this.cooldown = { hp: 0, mp: 0 }
    this.combat = new Combat({
      stats,
      style: p.style,
      realm: this.realm,
      width: WIDTH,
      seed: r.seed + r.area * 200,
      difficulty: this.stage.danger * this.mode.ratio,
      // Keep feet on the horizontal playable slab even in the deepest lane.
      minY: 492,
      maxY: 676,
      hp: town ? stats.maxHp : r.hp || stats.maxHp,
      mp: town || !r.hp ? stats.maxMp : r.mp,
      rage: town ? 100 : r.rage,
      charge: town ? 3 : r.charge,
      x: town ? 1030 : this.phase === 'clear' ? 1180 : 385,
      y: 592,
    })
    if (this.phase === 'ready') this.spawnWave()
  }
  private spawnWave() {
    const r = this.run
    this.spawns.clear()
    this.wave.forEach(([kind, x, y], index) => {
      if (r.claimed.includes(index)) return
      if (r.wave > 0 && Math.abs(x - this.combat.hero.x) < 240) {
        x = clamp(this.combat.hero.x + (x < this.combat.hero.x ? -1 : 1) * 350, 90, WIDTH - 90)
      }
      const foe = this.combat.spawn(kind, x, y, {
        level: r.area + r.mode * 5 + (r.realm === 'sea' ? 6 : 0) + (kind === 'boss' ? 3 : 1),
      })
      this.spawns.set(foe.id, index)
    })
  }
  private changeRoom() {
    this.load()
    this.save()
    this.emit({ type: 'room' })
  }
  save() {
    if (this.challenge) return
    const r = this.run,
      h = this.combat.hero
    if (!this.town && h.hp > 0) {
      r.hp = h.hp
      r.mp = h.mp
      r.rage = h.rage
      if (h.style === 'thunder') r.charge = h.charge
    }
    this.profile.save()
  }
  restore(data: Save) {
    if (this.challenge) return false
    this.profile.data = data
    this.changeRoom()
    return true
  }
  syncStats() {
    if (this.challenge) return
    this.combat.setStats(this.profile.stats)
    this.save()
  }
  /** A clear can be exited by walking into the gate, clicking it, or pressing Enter. */
  next(fromTown = false) {
    const atGate = this.phase === 'clear' || (fromTown && this.town && this.run.phase === 'clear')
    if (!atGate || this.finalArea || this.challenge) return false
    this.save()
    this.profile.data.inTown = false
    const r = this.run
    r.area++
    r.wave = 0
    r.claimed = []
    r.phase = 'ready'
    this.changeRoom()
    return true
  }
  retreat() {
    if (this.town || this.challenge) return
    this.save()
    const p = this.profile,
      r = this.run
    r.hp = p.stats.maxHp
    r.mp = p.stats.maxMp
    p.data.inTown = true
    this.changeRoom()
  }
  resume() {
    if (!this.town || this.run.phase === 'won') return false
    this.profile.data.inTown = false
    this.changeRoom()
    return true
  }
  start(area: number, mode: number, realm: Realm = this.realm) {
    if (this.challenge || !this.profile.unlocked(mode, area, realm)) return false
    this.profile.data.run = startRun(area, mode, realm)
    this.profile.data.inTown = false
    this.changeRoom()
    return true
  }
  retry() {
    if (this.challenge || this.phase !== 'defeat') return false
    const r = this.run
    r.hp = this.profile.stats.maxHp
    r.mp = this.profile.stats.maxMp
    r.rage = 35
    r.charge = 0
    r.revives++
    this.changeRoom()
    return true
  }
  revive(): Result {
    if (this.challenge || this.phase !== 'defeat') return no('当前无法复活')
    const cost = this.getUpCost
    if (this.profile.data.gold < cost) return no('金币不足，可免费重试')
    if (!this.combat.revive()) return no('当前无法复活')
    this.profile.data.gold -= cost
    this.run.revives++
    this.setPhase('ready')
    this.save()
    this.emit({ type: 'revive' })
    return yes('重燃剑心')
  }
  potion(potion: Potion): Result {
    if (this.duel) return no('竞技场中无法使用药剂')
    const d = this.stock,
      h = this.player
    if (this.finished || h.hp <= 0) return no('当前无法使用')
    if (this.cooldown[potion] > 0) return no('药剂正在冷却')
    if (this.trial) {
      if (this.phase !== 'combat') return no('战斗开始后可使用补给')
      if (!this.stock[potion]) return no('试炼补给已用尽')
      if (h[potion] >= (potion === 'hp' ? h.maxHp : h.maxMp))
        return no(potion === 'hp' ? '生命值已满' : '法力值已满')
      this.pendingSupply[potion] = true
      return yes(POTIONS[potion].name)
    }
    if (d[potion] <= 0) return no(this.tower ? '星塔补给已用尽' : '药剂已用尽，可前往商店补充')
    const effect = POTIONS[potion].effect
    const before = h[potion]
    if (
      !this.combat.heal(
        potion === 'hp' ? Math.round(h.maxHp * effect) : 0,
        potion === 'mp' ? Math.round(h.maxMp * effect) : 0,
      )
    )
      return no(potion === 'hp' ? '生命值已满' : '法力值已满')
    d[potion]--
    this.cooldown[potion] = POTION_TICKS
    this.emit({ type: 'restore', potion, amount: Math.round(h[potion] - before) })
    this.save()
    return yes(POTIONS[potion].name)
  }
  private suspend() {
    this.awaitingInput = false
    this.save()
    this.solo = {
      combat: this.combat,
      phase: this.phase,
      age: this.age,
      cooldown: this.cooldown,
      portalHold: this.portalHold,
    }
  }
  enterTower(resume = true, seed?: number) {
    if (this.challenge || this.finished) return false
    this.suspend()
    const saved = resume ? this.profile.data.tower.checkpoint : undefined
    this.tower = new Tower(saved ?? createTower(this.style, seed))
    this.tower.checkpoint(this.profile)
    this.enterFloor()
    return true
  }
  retryTower() {
    if (!this.tower || (this.phase !== 'won' && this.phase !== 'defeat')) return false
    // Preserve the original suspended adventure, even when its hero differs
    // from the one in the tower checkpoint. Load just the new first floor.
    this.tower = new Tower(createTower(this.tower.run.style))
    this.tower.checkpoint(this.profile)
    this.enterFloor()
    return true
  }
  private enterFloor() {
    const t = this.tower!
    this.combat = t.combat(this.profile.stats)
    this.cooldown = { hp: 0, mp: 0 }
    this.setPhase(t.cleared ? 'choice' : 'ready')
    this.emit({ type: 'room' })
    if (t.cleared) this.emit({ type: 'blessing' })
  }
  chooseBlessing(key: Blessing) {
    const t = this.tower
    if (!t || this.phase !== 'choice' || !t.choose(key)) return false
    t.checkpoint(this.profile)
    this.enterFloor()
    return true
  }
  private stepTower(input: HeroInput) {
    const t = this.tower!,
      c = this.combat
    if (this.phase === 'combat') {
      t.run.ticks++
      for (const e of c.step(input)) {
        this.emit(e)
        const healed = t.observe(e, c)
        if (healed) this.emit({ type: 'restore', ...healed })
      }
      if (c.defeated) {
        this.setPhase('defeat')
        this.profile.data.tower.checkpoint = undefined
        this.profile.save()
        return
      }
      const loot = t.finish(c, this.profile)
      if (loot) {
        this.setPhase(t.won ? 'won' : 'choice')
        c.projectiles.length = 0
        this.emit({ type: 'reward', x: c.hero.x, y: c.hero.y, ...loot })
        if (loot.levelled) this.emit({ type: 'level', level: this.profile.data.level })
      }
      return
    }
    c.step({})
    if (this.phase === 'choice' && this.age === 58) this.emit({ type: 'blessing' })
    if (this.phase === 'won' && this.age === 100) this.emit({ type: 'won' })
    if (this.phase === 'defeat' && this.age === 65) this.emit({ type: 'defeat' })
  }
  startDuel(setup: DuelSetup) {
    if (
      this.challenge ||
      this.finished ||
      (setup.mode === 'online' && !setup.link) ||
      (setup.training && setup.mode !== 'companion')
    )
      return false
    this.suspend()
    const { style = this.profile.style, opponent, seed = Math.floor(Math.random() * 0x40000000) + 1 } = setup
    this.partyMode = setup.mode
    this.link = setup.link
    this.seat = setup.seat ?? 0
    this.duel = new Duel(seed, style, opponent, setup.grade, setup.training)
    this.cooldown = { hp: 0, mp: 0 }
    this.syncDuel()
    this.emit({ type: 'room' })
    return true
  }
  practice(action: 'reset' | 'toggle' | 'coach') {
    const d = this.duel
    if (!d?.training) return false
    if (action === 'toggle') d.targetMoving = !d.targetMoving
    else {
      if (action === 'coach') {
        d.coach.next()
        d.targetMoving = false
      }
      d.resetTraining()
      this.syncDuel()
      this.emit({ type: 'room' })
    }
    return true
  }
  private syncDuel() {
    const d = this.duel!
    this.combat = d.combat
    this.age = d.age
    this.phase = d.done ? (d.winner === this.seat ? 'won' : 'defeat') : d.phase
  }
  private replayDuel(a: number, b: number) {
    const d = this.duel!
    if (d.done) return
    const events = d.step(a, b)
    this.syncDuel()
    for (const e of events) {
      if (e.type === 'duel-room') this.emit({ type: 'room' })
      else if (e.type === 'duel-end') {
        // Only an unassisted win against the chosen CPU grade can earn its
        // one-time medal. A disconnected online exhibition pays no reward.
        if (this.partyMode === 'companion' && !d.exhibition && this.phase === 'won') {
          const medal = 1 << d.grade
          const medals = this.profile.data.arena.medals
          if (!(medals[d.style] & medal)) {
            medals[d.style] |= medal
            const { gold, xp } = GRADES[d.grade]
            this.profile.data.gold += gold
            this.profile.addXP(xp)
            d.prize = { gold, xp }
            this.profile.save()
          }
        }
        this.emit({ type: this.phase === 'won' ? 'won' : 'defeat' })
      } else this.emit(e)
    }
  }
  private stepDuel(input: HeroInput, second: HeroInput, onReplayStep?: () => void) {
    const d = this.duel!
    if (d.done) return
    const mask = packInput(input)
    if (this.link?.lost) {
      const reason = this.link.lost
      this.link = undefined
      this.partyMode = 'companion'
      d.exhibition = true
      this.emit({ type: 'handoff', reason })
    }
    if (this.link) {
      this.link.play(d, mask, (a, b) => {
        this.replayDuel(a, b)
        onReplayStep?.()
      })
      return
    }
    const other = this.partyMode === 'couch' ? packInput(second) : d.auto(this.seat === 0 ? 1 : 0)
    if (this.seat === 0) this.replayDuel(mask, other)
    else this.replayDuel(other, mask)
  }
  /** A challenge suspends the current encounter, including its actors, drops
   * and potion timers. No challenge health or per-run score is serialized. */
  startTrial(
    mode: PartyMode,
    style: HeroStyle = this.style,
    seed = Math.floor(Math.random() * 0x40000000) + 1,
    seat: Seat = 0,
    link?: MatchLink,
    ally?: HeroStyle,
  ) {
    if (this.challenge || this.finished || (mode === 'online' && !link)) return false
    this.suspend()
    this.trial = new Trial(seed, style, ally)
    this.seat = seat
    this.partyMode = mode
    this.link = link
    this.pendingSupply = {}
    this.syncTrial()
    this.emit({ type: 'room' })
    return true
  }
  private syncTrial() {
    const t = this.trial!
    this.combat = t.combat
    this.cooldown = t.cooldowns[this.seat]
    this.age = t.age
    this.phase = t.phase
  }
  leaveTrial() {
    if (!this.solo) return false
    this.link?.close()
    this.link = undefined
    Object.assign(this, this.solo)
    this.solo = undefined
    this.trial = undefined
    this.tower = undefined
    this.duel = undefined
    this.partyMode = undefined
    // An enemy may be one tick from impact in the suspended adventure.
    // Resume on a fresh combat input, not while the player is changing scenes.
    this.awaitingInput = this.phase === 'combat' || this.phase === 'interlude'
    this.seat = 0
    this.syncStats()
    this.emit({ type: 'room' })
    return true
  }
  private replay(a: number, b: number) {
    const t = this.trial!
    const events = t.step(a, b)
    this.syncTrial()
    for (const e of events) {
      switch (e.type) {
        case 'team-heal':
          this.emit({ type: 'restore', amount: e.amount, potion: e.supply, heroId: -e.seat })
          break
        case 'team-revive':
          this.emit({ type: 'revive', heroId: -e.seat })
          break
        case 'team-room':
          this.emit({ type: 'room' })
          break
        case 'team-victory':
          this.profile.data.gold += TRIAL_REWARD.gold
          this.profile.addXP(TRIAL_REWARD.xp)
          this.profile.save()
          this.emit({ type: 'won' })
          break
        case 'team-failure':
          this.emit({ type: 'defeat' })
          break
        default:
          this.emit(e)
      }
    }
  }
  private stepTrial(input: HeroInput, second: HeroInput, onReplayStep?: () => void) {
    const t = this.trial!
    if (t.done) return
    const self = packInput({ ...input, ...this.pendingSupply })
    this.pendingSupply = {}
    if (this.link?.lost) {
      const reason = this.link.lost
      this.link = undefined
      this.partyMode = 'companion'
      this.emit({ type: 'handoff', reason })
    }
    if (this.link) {
      this.link.play(t, self, (a, b) => {
        this.replay(a, b)
        onReplayStep?.()
      })
      return
    }
    const ally = this.partyMode === 'couch' ? packInput(second) : companion(t, this.seat === 0 ? 1 : 0)
    if (this.seat === 0) this.replay(self, ally)
    else this.replay(ally, self)
  }
  /** A network catch-up can include several changes of direction before the
   * next render. Let presentation sample each replayed position in order. */
  step(input: HeroInput, second: HeroInput = {}, onReplayStep?: () => void) {
    this.clock++
    if (this.duel) {
      this.stepDuel(input, second, onReplayStep)
      return
    }
    if (this.trial) {
      this.stepTrial(input, second, onReplayStep)
      return
    }
    if (this.awaitingInput) {
      if (!Object.values(input).some(Boolean)) return
      this.awaitingInput = false
    }
    this.age++
    if (this.cooldown.hp > 0) this.cooldown.hp--
    if (this.cooldown.mp > 0) this.cooldown.mp--
    if (this.phase === 'ready') {
      if (!Object.values(input).some((v) => !!v)) return
      this.setPhase('combat')
    }
    if (this.tower) {
      this.stepTower(input)
      return
    }
    if (this.phase === 'combat') this.run.ticks++
    const events = this.combat.step(this.finished ? {} : input)
    if (this.town) {
      this.combat.hero.mp = this.combat.hero.maxMp
      this.combat.hero.rage = 100
    }
    for (const e of events) {
      this.emit(e)
      if (this.phase === 'combat') this.process(e)
    }
    if (this.phase === 'combat') {
      if (this.combat.defeated) {
        this.setPhase('defeat')
        this.save()
        return
      }
      if (this.combat.cleared) {
        if (this.run.wave + 1 < this.waveCount) {
          this.run.wave++
          this.run.claimed = []
          this.setPhase('interlude')
          this.save()
        } else this.finishRoom()
      } else if (this.age % 180 === 0) this.save()
    } else if (this.phase === 'interlude' && this.age === 88) {
      this.spawnWave()
      this.setPhase('combat')
      this.emit({ type: 'wave' })
    } else if (this.phase === 'clear') {
      if (this.combat.hero.x >= EXIT_X - 52 && (input.x ?? 0) > 0 && this.age >= 52) this.portalHold++
      else this.portalHold = 0
      if (this.portalHold >= 6) this.next()
    } else if (this.phase === 'defeat' && this.age === 64) this.emit({ type: 'defeat' })
    else if (this.phase === 'won' && this.age === 114) this.emit({ type: 'won' })
  }
  private process(e: CombatEvent) {
    const r = this.run,
      d = this.profile.data
    if (e.type === 'hit') {
      if (e.kind === 'hero') r.taken += e.damage
      else {
        r.damage += e.damage
        r.combo = Math.max(r.combo, e.combo)
        d.stats.combo = Math.max(d.stats.combo, e.combo)
      }
    } else if (e.type === 'action' && e.kind === 'hero' && isSkill(e.motion)) d.stats.casts++
    else if (e.type === 'perfect') {
      r.dodges++
      d.stats.dodges++
    } else if (e.type === 'death' && e.kind !== 'hero') this.loot(e, e.kind)
  }
  private loot(e: Death, kind: FoeKind) {
    const p = this.profile,
      d = p.data,
      r = p.run
    const index = this.spawns.get(e.id)
    if (index === undefined || r.claimed.includes(index)) return
    r.claimed.push(index)
    r.kills++
    d.stats.kills++
    const [baseGold, baseXP] = LOOT_VALUE[kind]
    let gold = Math.round(baseGold * this.mode.gain)
    const xp = Math.round(baseXP * this.mode.gain)
    const levelled = p.addXP(xp)
    let gear: Gear | null = null,
      sold = false
    // Reward every wave, plus occasional extra drops. A full inventory auto-sells the new piece.
    const rand = rng(r.seed + r.area * 91 + r.wave * 7 + index)
    if (r.claimed.length === this.wave.length || rand() < 0.11) {
      const sea = this.realm === 'sea'
      const first = !sea && r.area === 0 && r.mode === 0 && r.claimed.length === this.wave.length
      const tier =
        sea && (kind === 'boss' || rand() < 0.12 + r.mode * 0.12)
          ? 4
          : sea && rand() < 0.7
            ? 3
            : kind === 'boss' || (!first && rand() < 0.065 * (r.mode + 1))
              ? 3
              : first || rand() < 0.58 + r.mode * 0.1
                ? 2
                : 1
      const slot = first ? 'weapon' : SLOTS[Math.floor(rand() * 4)]
      gear = p.addItem(slot, tier)
      if (!gear) {
        sold = true
        gold += sellPrice({ id: 0, slot, tier, plus: 0 })
      } else r.gearCount++
    }
    r.gold += gold
    d.gold += gold
    r.xp += xp
    this.emit({ type: 'reward', x: e.x, y: e.y, xp, gold, gear, sold })
    if (levelled) {
      this.combat.setStats(p.stats)
      this.combat.heal(140, 45)
      this.emit({ type: 'level', level: d.level })
    }
    if (!this.combat.cleared) this.save()
  }
  private finishRoom() {
    const p = this.profile,
      r = p.run,
      d = p.data,
      h = this.combat.hero
    const boss = this.finalArea
    const highest = p.highest(this.realm),
      best = p.best(this.realm)
    this.combat.heal(Math.round(h.maxHp * 0.2), Math.round(h.maxMp * 0.4))
    this.combat.projectiles.length = 0
    d.hp = Math.min(MAX_POTIONS, d.hp + 1)
    d.mp = Math.min(MAX_POTIONS, d.mp + 1)
    if (boss) {
      this.setPhase('won')
      r.phase = 'won'
      d.stats.victories++
      if (this.realm === 'sky') d.sea[r.mode] = Math.max(0, d.sea[r.mode])
      if (r.mode + 1 < MODES.length) highest[r.mode + 1] = Math.max(0, highest[r.mode + 1])
      if (r.kills >= this.route.reduce((n, s) => n + s.waves.flat().length, 0)) {
        best[r.mode] = Math.min(best[r.mode] || Infinity, r.ticks)
      }
    } else {
      this.setPhase('clear')
      r.phase = 'clear'
      highest[r.mode] = Math.max(highest[r.mode], r.area + 1)
      this.emit({ type: 'clear' })
    }
    this.save()
  }
}
