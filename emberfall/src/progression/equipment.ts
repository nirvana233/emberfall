import type { HeroStats, HeroStyle } from '../combat'

export const SLOTS = ['weapon', 'armor', 'boots', 'charm'] as const
export const SLOT_TEXT = { weapon: '武器', armor: '防具', boots: '战靴', charm: '饰品' }
export const TIER_NAME = ['', '精良', '稀有', '传说', '神话']
export const GEAR_NAMES = {
  weapon: ['', '游侠长剑', '银翼流光', '烬羽裁决', '霜龙之牙'],
  armor: ['', '远行战衣', '风骑士甲', '赤焰战铠', '霜龙鳞甲'],
  boots: ['', '旅人皮靴', '逐星之靴', '踏火飞羽', '霜龙战靴'],
  charm: ['', '归途罗盘', '风灵之眼', '不灭之心', '霜龙之心'],
}
export const GEAR_TINT = ['', '#acd9ff', '#bca0ff', '#ffb958', '#62f8ff']
export type Slot = (typeof SLOTS)[number]
export type Gear = { id: number; slot: Slot; tier: number; plus: number }
export type StatKey = Exclude<keyof HeroStats, 'skills'>
export const STAT_NAME = {
  atk: '攻击力',
  def: '防御力',
  maxHp: '生命上限',
  maxMp: '法力上限',
  crit: '暴击率',
  speed: '移动速度',
}
export const STAT_KEYS: StatKey[] = ['atk', 'def', 'maxHp', 'maxMp', 'crit', 'speed']
export type Bonus = Partial<Record<StatKey, number>>
export const MAX_PLUS = 6
export const MAX_GEAR = 28
export const MAX_LEVEL = 30
export const MAX_SKILL = 5
const gloves = ['', '旅者拳套', '银翼护手', '烬羽狮爪', '霜龙之拳']
const foci = ['', '远星法珠', '银翼星盘', '烬羽之核', '霜龙灵珠']
export function gearName(gear: Gear, style?: HeroStyle) {
  const names =
    gear.slot === 'weapon' && style === 'thunder'
      ? gloves
      : gear.slot === 'weapon' && style === 'astral'
        ? foci
        : GEAR_NAMES[gear.slot]
  return names[gear.tier] + (gear.plus ? ' +' + gear.plus : '')
}
export function gearIcon(gear: Gear, style?: HeroStyle) {
  return (
    (gear.slot === 'weapon' && style === 'thunder'
      ? 'gauntlet'
      : gear.slot === 'weapon' && style === 'astral'
        ? 'focus'
        : gear.slot) + gear.tier
  )
}
export function bonus(gear: Gear): Bonus {
  const p = gear.plus
  const t = gear.tier - 1
  switch (gear.slot) {
    case 'weapon':
      return { atk: 12 + 10 * t + 4 * p, crit: (1 + 1 * t + 0.5 * p) / 100 }
    case 'armor':
      return { def: 12 + 14 * t + 5 * p, maxHp: 100 + 105 * t + 24 * p }
    case 'boots':
      return { speed: 0.02 + 0.035 * t + 0.015 * p, def: 6 + 7 * t + 2 * p }
    case 'charm':
      return { maxMp: 20 + 14 * t + 6 * p, crit: (3 + 4 * t + 0.75 * p) / 100 }
  }
}
export function formatStat(stat: StatKey, n: number) {
  if (stat === 'speed' || stat === 'crit') return Number((100 * n).toFixed(2)) + '%'
  return String(Math.round(n))
}
export const enhancePrice = (gear: Gear) => 35 * (gear.tier + 1) * (1 + gear.plus) + 15
export const sellPrice = (gear: Gear) => gear.tier * gear.tier * 37 + gear.plus * 60
export const shopPrice = (tier: number) => (tier === 2 ? 510 : 1930)
export const skillPrice = (level: number) => 40 * level
export const levelCost = (level: number) => 100 + (level - 1) * 35
export function gearScore(gear: Gear) {
  return (gear.tier - 1) * 3 + gear.plus
}
export type Potion = 'hp' | 'mp'
export const POTIONS = {
  hp: { name: '生命药剂', effect: 0.4, cost: 65, desc: '立即恢复 40% 生命值' },
  mp: { name: '魔力药剂', effect: 0.5, cost: 45, desc: '立即恢复 50% 法力值' },
}
