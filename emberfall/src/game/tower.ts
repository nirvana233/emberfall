import { Combat, type CombatEvent, type FoeKind, type HeroStats, type HeroStyle, type Realm } from '../combat'
import type { Profile } from '../progression/profile'
import { SLOTS, sellPrice, type Gear, type Potion } from '../progression/equipment'
import { clamp, rng } from '../util/math'
import { isHeroStyle, isSkill, SKILL_IDS, WIDTH, type Group, type Stage } from './content'

export const BLESSINGS = {
  sun: { name: '烈阳锋芒', description: '攻击力提高 16%。', limit: 3, tint: '#ffba47' },
  aegis: { name: '苍穹壁垒', description: '生命上限提高 22%，防御力增加 20。', limit: 3, tint: '#6cbeff' },
  lens: {
    name: '鹰眼星盘',
    description: '暴击率提高 12 个百分点，移动速度提高 8%。',
    limit: 3,
    tint: '#72f5a7',
  },
  bell: {
    name: '时光回响',
    description: '所有技能冷却缩短 15%，法力上限增加 35。',
    limit: 3,
    tint: '#cea2ff',
  },
  comet: {
    name: '炽星连奏',
    description: '每达成 10 次连击，恢复 5% 生命与 12 点法力。',
    limit: 2,
    tint: '#ff8665',
  },
  moon: { name: '银月倩影', description: '完美闪避时额外恢复 12% 生命值。', limit: 2, tint: '#8be6ff' },
  spring: {
    name: '星莲绽放',
    description: '进入下一层及之后每层时，额外恢复 20% 生命值。',
    limit: 2,
    tint: '#ff9cd9',
  },
  flame: { name: '不灭凤火', description: '每层开战时额外获得 40 点奥义能量。', limit: 2, tint: '#ff9f50' },
  vial: {
    name: '旅人补给',
    description: '立即回满生命与法力，额外获得两瓶红药与两瓶蓝药。',
    limit: 3,
    tint: '#8ee5ff',
  },
  crown: {
    name: '诸星之冠',
    description: '六种技能的等级全部提高 1 级，可超过原本上限。',
    limit: 3,
    tint: '#e2b1ff',
  },
}
export type Blessing = keyof typeof BLESSINGS
export const SEALS = Object.keys(BLESSINGS) as Blessing[]
export const TOWER_TOP = 12
export const TOWER_AREAS = ['terrace', 'orrery', 'zenith'] as const
export const TOWER_NAMES = ['云海露台', '黄铜星仪', '天穹之冠']
type TowerRun = {
  seed: number
  style: HeroStyle
  picked: Blessing[]
  completed: number
  life: number
  mana: number
  rage: number
  charge: number
  stock: Record<Potion, number>
  ticks: number
  kills: number
  damage: number
  taken: number
  combo: number
  dodges: number
  gold: number
  xp: number
}
export type TowerHistory = { best: number; time: number; wins: number; checkpoint?: TowerRun }
export const emptyTower = (): TowerHistory => ({ best: 0, time: 0, wins: 0 })
export const towerTier = (i: number) => Math.floor(i / 4)
export const towerBoss = (i: number) => i % 4 === 3
export const towerRealm = (i: number): Realm => ([2, 4, 6, 7, 9, 11].includes(i) ? 'sea' : 'sky')

export function validTower(history: TowerHistory) {
  const bounded = (n: number, cap = 1e12) => Number.isSafeInteger(n) && n >= 0 && n <= cap
  if (!history || !bounded(history.best, TOWER_TOP) || !bounded(history.time) || !bounded(history.wins))
    return false
  const r = history.checkpoint
  if (r === undefined) return true
  if (
    !isHeroStyle(r.style) ||
    !bounded(r.completed, TOWER_TOP - 1) ||
    !bounded(r.seed) ||
    !bounded(r.charge, 3)
  )
    return false
  if (
    !Array.isArray(r.picked) ||
    ![r.completed, r.completed - 1].includes(r.picked.length) ||
    !r.picked.every((id) => SEALS.includes(id))
  )
    return false
  if (!SEALS.every((id) => r.picked.filter((item) => item === id).length <= BLESSINGS[id].limit)) return false
  return (
    Number.isFinite(r.life) &&
    r.life > 0 &&
    r.life <= 1 &&
    Number.isFinite(r.mana) &&
    r.mana >= 0 &&
    r.mana <= 1 &&
    Number.isFinite(r.rage) &&
    r.rage >= 0 &&
    r.rage <= 100 &&
    bounded(r.stock.hp, 12) &&
    bounded(r.stock.mp, 12) &&
    [r.ticks, r.kills, r.damage, r.taken, r.combo, r.dodges, r.gold, r.xp].every((n) => bounded(n))
  )
}
export const createTower = (
  style: HeroStyle,
  seed = Math.floor(Math.random() * 0x40000000) + 1,
): TowerRun => ({
  style,
  seed,
  picked: [],
  completed: 0,
  life: 1,
  mana: 1,
  rage: 50,
  charge: 0,
  stock: { hp: 4, mp: 3 },
  ticks: 0,
  kills: 0,
  damage: 0,
  taken: 0,
  combo: 0,
  dodges: 0,
  gold: 0,
  xp: 0,
})

/** The first few floors teach lanes. Later floors mix both ranged and armored targets.
 * Patterns and blessings are locked to the seed even after reloading a checkpoint. */
function floor(seed: number, index: number): Stage {
  const band = towerTier(index),
    boss = towerBoss(index)
  const rand = rng(seed + index * 75013)
  const crowd: Record<string, FoeKind> = { g: 'grunt', b: 'brute', c: 'caster', k: 'boss' }
  const layouts = [
    'ggcg',
    'bgcg',
    'gbcgc',
    'k',
    'bggbc',
    'bggccg',
    'gcbgbc',
    'kgc',
    'bbgcgg',
    'bgbggcc',
    'bcbgcgb',
    'kggc',
  ]
  const slots = [
    [843, 510],
    [928, 660],
    [1280, 595],
    [1430, 504],
    [1580, 658],
    [1143, 512],
    [1720, 588],
  ]
  const wave: Group = [...layouts[index]].map((code, i) => {
    if (code === 'k') return ['boss', 1120, 568]
    const [x, y] = slots[i]
    return [crowd[code], x + Math.round(rand() * 133) - 60, clamp(Math.round(y + rand() * 23) - 12, 492, 676)]
  })
  return {
    id: TOWER_AREAS[band],
    title: TOWER_NAMES[band],
    story: '星陨之塔第 ' + (index + 1) + ' 层',
    danger: 1.04 + index * 0.146,
    music: boss ? 'eclipse' : 'tower',
    waves: [wave],
  }
}

export type FloorReward = { gold: number; xp: number; gear: Gear | null; sold: boolean; levelled: number }
type Healing = { potion: Potion; amount: number }

/** A run is checkpointed only at a floor boundary. Floor rewards and the
 * corresponding choice are committed together so re-entering cannot pay twice. */
export class Tower {
  readonly stages: Stage[]
  readonly run: TowerRun
  constructor(saved: TowerRun) {
    this.run = structuredClone(saved)
    this.stages = Array.from({ length: TOWER_TOP }, (_, i) => floor(saved.seed, i))
  }
  get index() {
    return this.run.picked.length
  }
  get stage() {
    return this.stages[this.index]
  }
  get boss() {
    return towerBoss(this.index)
  }
  get cleared() {
    return this.run.completed > this.index
  }
  get won() {
    return this.run.completed >= TOWER_TOP
  }
  get realm() {
    return towerRealm(this.index)
  }
  count(key: Blessing) {
    return this.run.picked.filter((v) => v === key).length
  }
  get options() {
    if (!this.cleared || this.won) return []
    const random = rng(this.run.seed + 94117 * this.run.completed)
    const pool = SEALS.filter((id) => this.count(id) < BLESSINGS[id].limit)
    const offer: Blessing[] = []
    // Guarantee one recovery choice for a low-health survivor.
    if (this.run.life < 0.4) {
      const heal = pool.findIndex((id) => ['spring', 'vial', 'aegis'].includes(id))
      if (heal >= 0) offer.push(pool.splice(heal, 1)[0])
    }
    while (offer.length < 3) offer.push(pool.splice(Math.floor(random() * pool.length), 1)[0])
    return offer
  }
  choose(key: Blessing) {
    if (!this.options.includes(key)) return false
    const r = this.run
    r.picked.push(key)
    if (key === 'vial') {
      r.stock.hp += 2
      r.stock.mp += 2
      r.life = r.mana = 1
    }
    r.life = clamp(r.life + 0.15 + 0.2 * this.count('spring'))
    r.mana = clamp(r.mana + 0.36)
    r.rage = Math.min(100, r.rage + this.count('flame') * 40)
    return true
  }
  checkpoint(p: Profile) {
    p.data.tower.checkpoint = structuredClone(this.run)
    p.save()
  }
  combat(base: HeroStats) {
    const stats = structuredClone(base)
    stats.atk = Math.round(stats.atk * (1 + this.count('sun') * 0.16))
    stats.def += 20 * this.count('aegis')
    stats.maxHp = Math.round(stats.maxHp * (1 + 0.22 * this.count('aegis')))
    stats.maxMp += 35 * this.count('bell')
    stats.crit += 0.12 * this.count('lens')
    stats.speed *= 1 + 0.08 * this.count('lens')
    for (const skill of SKILL_IDS) stats.skills[skill] += this.count('crown')
    const r = this.run
    const c = new Combat({
      seed: r.seed + this.index,
      realm: this.realm,
      style: r.style,
      stats,
      width: WIDTH,
      minY: 492,
      maxY: 676,
      x: 392,
      y: 596,
      hp: Math.max(1, Math.round(r.life * stats.maxHp)),
      mp: Math.round(r.mana * stats.maxMp),
      rage: r.rage,
      charge: r.charge,
      difficulty: this.stage.danger,
    })
    if (!this.cleared)
      this.stage.waves[0].forEach(([kind, x, y]) => c.spawn(kind, x, y, { level: 5 + this.index * 2 }))
    return c
  }
  observe(e: CombatEvent, c: Combat): Healing | undefined {
    const r = this.run,
      h = c.hero
    let heal = 0,
      mp = 0
    if (e.type === 'action' && e.kind === 'hero' && isSkill(e.motion)) {
      h.cooldowns[e.motion] = Math.round(h.cooldowns[e.motion] * (1 - 0.15 * this.count('bell')))
    } else if (e.type === 'hit') {
      if (e.kind === 'hero') r.taken += e.damage
      else {
        r.damage += e.damage
        r.combo = Math.max(r.combo, e.combo)
        if (e.combo > 0 && e.combo % 10 === 0) {
          const n = this.count('comet')
          heal = Math.round(h.maxHp * 0.05 * n)
          mp = 12 * n
        }
      }
    } else if (e.type === 'perfect') {
      r.dodges++
      heal = Math.round(h.maxHp * 0.12 * this.count('moon'))
    } else if (e.type === 'death' && e.kind !== 'hero') r.kills++
    if (heal || mp) {
      const hp = h.hp,
        oldMp = h.mp
      if (c.heal(heal, mp))
        return h.hp > hp
          ? { potion: 'hp', amount: Math.round(h.hp - hp) }
          : { potion: 'mp', amount: Math.ceil(h.mp - oldMp) }
    }
  }
  finish(c: Combat, p: Profile): FloorReward | undefined {
    if (!c.cleared || this.cleared || c.defeated) return
    const r = this.run,
      d = p.data,
      h = c.hero
    r.completed++
    r.life = h.hp / h.maxHp
    r.mana = clamp(h.mp / h.maxMp)
    r.rage = h.rage
    r.charge = h.charge
    let gold = this.boss ? 200 + 15 * r.completed : 55 + 8 * r.completed
    const xp = this.boss ? 120 + 10 * r.completed : 35 + 5 * r.completed
    let gear: Gear | null = null,
      sold = false
    if (this.boss) {
      const slot = SLOTS[(r.seed + towerTier(this.index)) % 4],
        tier = towerTier(this.index) + 2
      gear = p.addItem(slot, tier)
      if (!gear) {
        sold = true
        gold += sellPrice({ id: 0, slot, tier, plus: 0 })
      }
    }
    r.gold += gold
    r.xp += xp
    d.gold += gold
    const levelled = p.addXP(xp)
    d.tower.best = Math.max(d.tower.best, r.completed)
    d.tower.checkpoint = this.won ? undefined : structuredClone(r)
    if (this.won) {
      d.tower.time = Math.min(d.tower.time || Infinity, r.ticks)
      d.tower.wins++
    }
    p.save()
    return { gold, xp, gear, sold, levelled }
  }
}
