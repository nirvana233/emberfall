import { emptyDuels, validDuels, type DuelHistory } from '../party/duel'
import { emptyTower, validTower, type TowerHistory } from '../game/tower'
import { DEFAULT_AUDIO, type AudioSettings } from '../audio'
import type { HeroStats, Skill, HeroStyle, Realm } from '../combat'
import { CHAPTER, MODES, SKILL_IDS, isHeroStyle } from '../game/content'
import { clamp } from '../util/math'
import {
  bonus,
  type Gear,
  gearName,
  enhancePrice,
  levelCost,
  MAX_GEAR,
  MAX_LEVEL,
  MAX_PLUS,
  MAX_SKILL,
  POTIONS,
  type Potion,
  sellPrice,
  shopPrice,
  skillPrice,
  SLOTS,
  type Slot,
  STAT_KEYS,
} from './equipment'

export const SAVE = 'emberfall.save.v1'
export type Settings = AudioSettings & {
  shake: boolean
  flashes: boolean
  numbers: boolean
  controls: 'classic' | 'wasd'
  touch: boolean
}
export type RecordBook = {
  kills: number
  combo: number
  dodges: number
  victories: number
  upgrades: number
  casts: number
}
export const QUESTS: {
  name: string
  desc: string
  target: keyof RecordBook
  count: number
  prize: number
}[] = [
  { name: '初试锋芒', desc: '击败 3 只魔物', target: 'kills', count: 3, prize: 80 },
  { name: '行云流水', desc: '在一次连击中打出 15 击', target: 'combo', count: 15, prize: 160 },
  { name: '战技大师', desc: '施放 12 次技能', target: 'casts', count: 12, prize: 120 },
  { name: '千锤百炼', desc: '共强化 3 次装备', target: 'upgrades', count: 3, prize: 200 },
  { name: '不动如风', desc: '成功触发 3 次完美闪避', target: 'dodges', count: 3, prize: 260 },
  { name: '守望苍穹', desc: '击败烬王阿刻隆', target: 'victories', count: 1, prize: 500 },
]
export interface Run {
  realm: Realm
  mode: number
  area: number
  wave: number
  phase: 'ready' | 'clear' | 'won'
  hp: number
  mp: number
  charge: number
  rage: number
  ticks: number
  kills: number
  combo: number
  damage: number
  taken: number
  revives: number
  gold: number
  xp: number
  gearCount: number
  dodges: number
  seed: number
  claimed: number[]
}
export type Save = {
  version: 1
  arena: DuelHistory
  tower: TowerHistory
  style: HeroStyle
  level: number
  xp: number
  gold: number
  hp: number
  mp: number
  points: number
  items: Gear[]
  nextId: number
  equipped: Record<Slot, number>
  skills: HeroStats['skills']
  highest: number[]
  best: number[]
  sea: number[]
  seaBest: number[]
  stats: RecordBook
  claimed: number[]
  settings: Settings
  run: Run
  inTown: boolean
}
export function startRun(area = 0, mode = 0, realm: Realm = 'sky'): Run {
  return {
    realm,
    mode,
    area,
    wave: 0,
    phase: 'ready',
    hp: 0,
    mp: 0,
    charge: 0,
    rage: 35,
    ticks: 0,
    kills: 0,
    combo: 0,
    damage: 0,
    taken: 0,
    revives: 0,
    gold: 0,
    xp: 0,
    gearCount: 0,
    dodges: 0,
    seed: Math.floor(Math.random() * 0x40000000) + 1,
    claimed: [],
  }
}
function newSave(): Save {
  return {
    version: 1,
    arena: emptyDuels(),
    tower: emptyTower(),
    style: 'wind',
    level: 1,
    xp: 0,
    gold: 380,
    hp: 5,
    mp: 4,
    points: 1,
    items: SLOTS.map((slot, i) => ({ slot, tier: 1, id: i + 1, plus: 0 })),
    nextId: 5,
    equipped: { weapon: 1, armor: 2, boots: 3, charm: 4 },
    skills: { rise: 1, rush: 1, spin: 1, slam: 1, wave: 1, ultimate: 1 },
    highest: [0, -1, -1],
    best: [0, 0, 0],
    sea: [-1, -1, -1],
    seaBest: [0, 0, 0],
    stats: { kills: 0, combo: 0, dodges: 0, victories: 0, upgrades: 0, casts: 0 },
    claimed: [],
    settings: {
      ...DEFAULT_AUDIO,
      shake: true,
      flashes: true,
      numbers: true,
      controls: 'classic',
      touch: false,
    },
    run: startRun(),
    inTown: false,
  }
}
function valid(data: Save) {
  const within = (v: number, lo: number, hi: number) => Number.isSafeInteger(v) && v >= lo && v <= hi
  if (
    !validDuels(data.arena) ||
    !validTower(data.tower) ||
    data.version !== 1 ||
    !within(data.level, 1, MAX_LEVEL) ||
    !within(data.gold, 0, 1e12)
  )
    return false
  if (
    ![
      data.xp,
      data.hp,
      data.mp,
      data.points,
      data.nextId,
      ...Object.keys(newSave().stats).map((k) => data.stats[k as keyof RecordBook]),
    ].every((v) => within(v, 0, 1e12))
  )
    return false
  if (
    !Array.isArray(data.items) ||
    data.items.length > MAX_GEAR + 4 ||
    new Set(data.items.map((i) => i.id)).size !== data.items.length
  )
    return false
  if (
    !data.items.every(
      (i) =>
        SLOTS.includes(i.slot) &&
        within(i.tier, 1, 4) &&
        within(i.plus, 0, MAX_PLUS) &&
        within(i.id, 1, data.nextId - 1),
    )
  )
    return false
  if (!SLOTS.every((k) => data.items.some((i) => i.id === data.equipped[k] && i.slot === k))) return false
  if (!SKILL_IDS.every((s) => within(data.skills[s], 1, MAX_SKILL))) return false
  const { run: r, settings: s } = data
  if ((r.realm !== 'sky' && r.realm !== 'sea') || !isHeroStyle(data.style) || !within(r.charge, 0, 3))
    return false
  const STAGES = CHAPTER[r.realm].stages
  if (!MODES.every((_, i) => within(data.sea[i], -1, STAGES.length - 1) && within(data.seaBest[i], 0, 1e12)))
    return false
  if (
    !within(r.mode, 0, MODES.length - 1) ||
    !within(r.area, 0, STAGES.length - 1) ||
    !within(r.wave, 0, STAGES[r.area].waves.length - 1)
  )
    return false
  if (!['ready', 'clear', 'won'].includes(r.phase) || (r.phase === 'won' && r.area !== STAGES.length - 1))
    return false
  if (!Array.isArray(data.sea) || !Array.isArray(data.seaBest)) return false
  if (r.phase === 'clear' && r.area === STAGES.length - 1) return false
  if (
    !Array.isArray(data.claimed) ||
    !Array.isArray(r.claimed) ||
    !Array.isArray(data.highest) ||
    !Array.isArray(data.best)
  )
    return false
  if (
    !MODES.every(
      (_, i) => within(data.highest[i], i === 0 ? 0 : -1, STAGES.length - 1) && within(data.best[i], 0, 1e12),
    )
  )
    return false
  if (![data.sea, data.seaBest, data.highest, data.best].every((a) => a.length === MODES.length)) return false
  if (!within(data.hp, 0, 99) || !within(data.mp, 0, 99) || r.rage > 100) return false
  const unique = (values: number[], n: number) =>
    new Set(values).size === values.length && values.every((v) => within(v, 0, n - 1))
  const size = STAGES[r.area].waves[r.wave].length
  if (!unique(data.claimed, QUESTS.length) || !unique(r.claimed, size)) return false
  if (r.phase === 'ready' && r.claimed.length >= size) return false
  if ((r.realm === 'sky' ? data.highest : data.sea)[r.mode] < r.area) return false
  if (
    ![
      r.gold,
      r.xp,
      r.ticks,
      r.kills,
      r.damage,
      r.combo,
      r.taken,
      r.dodges,
      r.gearCount,
      r.revives,
      r.seed,
    ].every((v) => within(v, 0, 1e12)) ||
    ![r.hp, r.mp, r.rage].every((v) => Number.isFinite(v) && v >= 0 && v < 1e6)
  )
    return false
  return (
    (s.controls === 'classic' || s.controls === 'wasd') &&
    [s.master, s.music, s.sfx].every((v) => typeof v === 'number' && v >= 0 && v <= 1) &&
    [s.muted, s.shake, s.numbers, s.flashes, s.touch, data.inTown].every((v) => typeof v === 'boolean')
  )
}
/** The preview and the portable build may have different storage origins.
 * Accept only a full, usable checkpoint. A failed import leaves the old save intact. */
export const MAX_SAVE_BYTES = 131072
export function decodeSave(raw: string): Save | null {
  if (raw.length > MAX_SAVE_BYTES) return null
  try {
    const parsed = JSON.parse(raw)
    if (parsed?.version !== 1 || !parsed.run) return null
    // Saves from the single-hero edition predate the second chapter.
    parsed.run.realm ??= 'sky'
    parsed.run.charge ??= 0
    parsed.arena ??= emptyDuels()
    const medals = parsed.arena?.medals
    if (medals && !Object.hasOwn(medals, 'astral')) medals.astral = 0
    parsed.tower ??= emptyTower()
    parsed.style ??= 'wind'
    parsed.sea ??= [parsed.stats?.victories ? 0 : -1, -1, -1]
    parsed.seaBest ??= [0, 0, 0]
    return valid(parsed) ? parsed : null
  } catch {
    return null
  }
}
export type Result = { ok: boolean; text: string }
export const yes = (text: string): Result => ({ ok: true, text })
export const no = (text: string): Result => ({ ok: false, text })

/** All equipment and currency mutations are validated here, never by the view. */
export class Profile {
  data: Save = newSave()
  persistent = true
  revision = 0
  // Two same-origin pages may represent different points in the adventure.
  // Never let a stale tab overwrite a newer save during pagehide or autosave.
  stale = false
  private stored: string | null = null
  private storage?: Pick<Storage, 'getItem' | 'setItem'>
  constructor(storage?: Pick<Storage, 'getItem' | 'setItem'>) {
    try {
      this.storage = storage ?? globalThis.localStorage
      const raw = (this.stored = this.storage?.getItem(SAVE) ?? null)
      if (raw) this.data = decodeSave(raw) ?? this.data
    } catch {
      this.persistent = false
    }
  }
  highest(realm: Realm) {
    return realm === 'sky' ? this.data.highest : this.data.sea
  }
  best(realm: Realm) {
    return realm === 'sky' ? this.data.best : this.data.seaBest
  }
  get style() {
    return this.data.style
  }
  get settings() {
    return this.data.settings
  }
  get run() {
    return this.data.run
  }
  checkStorage() {
    if (this.stale || !this.storage) return
    try {
      if (this.storage.getItem(SAVE) !== this.stored) {
        this.stale = true
        this.persistent = false
      }
    } catch {
      this.persistent = false
    }
  }
  save() {
    this.revision++
    if (!this.storage || this.stale) return
    try {
      const raw = JSON.stringify(this.data)
      if (this.storage.getItem(SAVE) !== this.stored) {
        this.stale = true
        this.persistent = false
        return
      }
      if (raw !== this.stored) this.storage.setItem(SAVE, raw)
      this.stored = raw
      this.persistent = true
    } catch {
      this.persistent = false
    }
  }
  gear(id: number) {
    return this.data.items.find((g) => g.id === id)
  }
  active(slot: Slot) {
    return this.gear(this.data.equipped[slot])!
  }
  wearing(item: Gear) {
    return this.data.equipped[item.slot] === item.id
  }
  get bag() {
    return this.data.items.filter((g) => !this.wearing(g))
  }
  get stats(): HeroStats {
    const d = this.data,
      l = d.level - 1
    const result: HeroStats = {
      maxHp: 1100 + 52 * l,
      maxMp: 160 + 6 * l,
      atk: 88 + 4 * l,
      def: 32 + 3 * l,
      crit: 0.11,
      speed: 0.98,
      skills: { ...d.skills },
    }
    for (const s of SLOTS) {
      const b = bonus(this.active(s))
      for (const k of STAT_KEYS) result[k] += b[k] ?? 0
    }
    return result
  }
  get pending() {
    return QUESTS.filter((q, i) => !this.data.claimed.includes(i) && this.data.stats[q.target] >= q.count)
      .length
  }
  addXP(xp: number) {
    const d = this.data
    const before = d.level
    d.xp += xp
    while (d.level < MAX_LEVEL && d.xp >= levelCost(d.level)) {
      d.xp -= levelCost(d.level++)
      d.points++
    }
    if (d.level >= MAX_LEVEL) d.xp = 0
    return d.level - before
  }
  addItem(slot: Slot, tier: number): Gear | null {
    if (this.bag.length >= MAX_GEAR || !SLOTS.includes(slot) || ![1, 2, 3, 4].includes(tier)) return null
    const gear = { id: this.data.nextId++, slot, tier, plus: 0 }
    this.data.items.push(gear)
    return gear
  }
  claimQuest(index: number): Result {
    const d = this.data,
      q = QUESTS[index]
    if (!q || d.stats[q.target] < q.count || d.claimed.includes(index)) return no('当前无法领取')
    d.gold += q.prize
    d.claimed.push(index)
    this.save()
    return yes('委托完成  +' + q.prize + ' 金币')
  }
  equip(id: number): Result {
    const g = this.gear(id)
    if (!g || this.wearing(g)) return no('装备已穿戴')
    this.data.equipped[g.slot] = id
    this.save()
    return yes('已装备 ' + gearName(g, this.style))
  }
  enhance(id: number): Result {
    const g = this.gear(id)
    if (!g || g.plus >= MAX_PLUS) return no('已强化至上限')
    const price = enhancePrice(g)
    if (this.data.gold < price) return no('金币不足')
    this.data.gold -= price
    this.data.stats.upgrades++
    g.plus++
    this.save()
    return yes('强化成功  ' + gearName(g, this.style))
  }
  sell(id: number): Result {
    const g = this.gear(id)
    if (!g || this.wearing(g)) return no('穿戴中的装备无法出售')
    const n = sellPrice(g)
    this.data.items = this.data.items.filter((i) => i.id !== id)
    this.data.gold += n
    this.save()
    return yes('已出售  +' + n + ' 金币')
  }
  buyItem(slot: Slot, tier: number): Result {
    if (![2, 3].includes(tier)) return no('商品不可用')
    const price = shopPrice(tier)
    if (this.data.gold < price) return no('金币不足')
    const added = this.addItem(slot, tier)
    if (!added) return no('背包已满')
    this.data.gold -= price
    this.save()
    return yes('获得 ' + gearName(added, this.style))
  }
  buyPotion(id: Potion): Result {
    const price = POTIONS[id].cost
    if (this.data[id] >= 99) return no('药剂已达携带上限')
    if (this.data.gold < price) return no('金币不足')
    this.data.gold -= price
    this.data[id]++
    this.save()
    return yes('获得 ' + POTIONS[id].name)
  }
  learn(skill: Skill): Result {
    if (!SKILL_IDS.includes(skill)) return no('未知技能')
    const d = this.data,
      level = d.skills[skill]
    if (level >= MAX_SKILL) return no('技能已满级')
    if (d.points < 1) return no('升级角色可获得技能点')
    if (d.gold < skillPrice(level)) return no('金币不足')
    d.points--
    d.gold -= skillPrice(level)
    d.skills[skill]++
    this.save()
    return yes('技能提升至 Lv.' + (level + 1))
  }
  resetSkills(): Result {
    const d = this.data
    let n = 0
    for (const k of SKILL_IDS) {
      n += d.skills[k] - 1
      d.skills[k] = 1
    }
    if (!n) return no('尚未分配技能点')
    d.points += n
    this.save()
    return yes('已返还 ' + n + ' 点技能点')
  }
  unlocked(mode: number, area: number, realm: Realm = 'sky') {
    return (
      Number.isInteger(mode) &&
      Number.isInteger(area) &&
      mode >= 0 &&
      mode < MODES.length &&
      area >= 0 &&
      area <= clamp(this.highest(realm)[mode], -1, CHAPTER[realm].stages.length - 1)
    )
  }
}
