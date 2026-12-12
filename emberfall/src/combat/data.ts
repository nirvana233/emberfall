import type { AstralShot, FoeKind, HeroMotion, HeroStats, HeroStyle, Skill } from './types'

export const HZ = 60
export const COMBO_TICKS = 120
export const DASH_COOLDOWN = 42
/** Arena damage uses the common scale after adding any passive ATK bonus.
 * All defensive windows are in active ticks, excluding hitstop. */
export const DUEL_RULES = {
  damageScale: 0.8,
  shatter: 0.35,
  discharge: 0.45,
  hurtDash: 4,
  downDash: 14,
  wakeGuard: 18,
  breakGuard: 42,
  perfectGuard: 16,
  perfectCooldown: 20,
} as const
export const BASE_STATS: HeroStats = {
  maxHp: 1200,
  maxMp: 180,
  atk: 100,
  def: 50,
  crit: 0.15,
  speed: 1,
  skills: { rise: 1, rush: 1, spin: 1, slam: 1, wave: 1, ultimate: 1 },
}

export const HERO_MOTIONS: Record<HeroMotion, number> = {
  idle: 72,
  run: 26,
  jump: 46,
  dash: 16,
  slash1: 20,
  slash2: 21,
  slash3: 31,
  aerial: 19,
  rise: 31,
  rush: 26,
  spin: 43,
  slam: 40,
  wave: 30,
  ultimate: 83,
  hurt: 12,
  down: 24,
  dead: 46,
}
export interface SkillInfo {
  /** Cooldown in ticks, base combined damage as a multiplier on attack. */
  cooldown: number
  mp: number
  power: number
  hits: number
}
export const SKILLS: Record<Skill, SkillInfo> = {
  rise: { cooldown: 126, mp: 10, power: 1.65, hits: 1 },
  rush: { cooldown: 204, mp: 15, power: 2.16, hits: 3 },
  spin: { cooldown: 360, mp: 24, power: 2.94, hits: 6 },
  slam: { cooldown: 414, mp: 28, power: 3.25, hits: 1 },
  wave: { cooldown: 300, mp: 21, power: 2.52, hits: 1 },
  ultimate: { cooldown: 720, mp: 0, power: 7.7, hits: 9 },
}
/** Direct damage only. Every fourth frost contact triggers a separate bonus. */
export const FROST_SKILLS: Record<Skill, SkillInfo> = {
  rise: { cooldown: 102, mp: 9, power: 1.52, hits: 1 },
  rush: { cooldown: 174, mp: 14, power: 1.98, hits: 3 },
  spin: { cooldown: 294, mp: 22, power: 2.54, hits: 6 },
  slam: { cooldown: 360, mp: 26, power: 3.05, hits: 1 },
  wave: { cooldown: 240, mp: 17, power: 2.36, hits: 1 },
  ultimate: { cooldown: 660, mp: 0, power: 6.7, hits: 9 },
}
export const FROST = { threshold: 4, window: 180, freeze: 24, shatter: 0.75 }
/** Direct damage only. Discharges add fixed attack multipliers once per cast. */
export const THUNDER_SKILLS: Record<Skill, SkillInfo> = {
  rise: { cooldown: 114, mp: 11, power: 1.56, hits: 1 },
  rush: { cooldown: 180, mp: 16, power: 2.25, hits: 3 },
  spin: { cooldown: 330, mp: 22, power: 2.65, hits: 6 },
  slam: { cooldown: 390, mp: 28, power: 3.05, hits: 1 },
  wave: { cooldown: 282, mp: 19, power: 2.12, hits: 1 },
  ultimate: { cooldown: 690, mp: 0, power: 7.2, hits: 9 },
}
export const THUNDER = {
  threshold: 3,
  perfect: 2,
  bonus: 1.4,
  chain: [0.8, 0.6],
  range: 330,
  speed: 1.12,
  reach: 0.88,
  dashCooldown: 32,
} as const
/** Ranges are measured from the caster's feet and refunds in active ticks. */
export const ASTRAL = {
  range: 620,
  standOff: 500,
  riseRange: 430,
  riseRadius: 108,
  riseDepth: 72,
  rushRange: 310,
  spinRadius: 285,
  spinDepth: 108,
  slamRange: 520,
  slamRadius: 162,
  slamDepth: 86,
  waveRange: 1080,
  ultimateRange: 700,
  ultimateFocus: 300,
  refundTicks: 60,
  refundMp: 10,
  duelRefundTicks: 24,
  duelRefundMp: 5,
} as const
/** Forward and upward hand offsets from the animated foot anchor. */
export const ASTRAL_MUZZLES = {
  slash1: { x: 73, z: 152 },
  slash2: { x: 97, z: 151 },
  slash3: { x: 104, z: 125 },
  aerial: { x: 88, z: 82 },
  wave: { x: 77, z: 139 },
} as const satisfies Record<AstralShot, { x: number; z: number }>
export const ASTRAL_SKILLS: Record<Skill, SkillInfo> = {
  rise: { cooldown: 180, mp: 15, power: 1.82, hits: 1 },
  rush: { cooldown: 248, mp: 18, power: 1.95, hits: 3 },
  spin: { cooldown: 426, mp: 28, power: 3.12, hits: 6 },
  slam: { cooldown: 480, mp: 32, power: 3.55, hits: 1 },
  wave: { cooldown: 368, mp: 26, power: 2.76, hits: 1 },
  ultimate: { cooldown: 720, mp: 0, power: 7.8, hits: 9 },
}
const skillBooks = { wind: SKILLS, frost: FROST_SKILLS, thunder: THUNDER_SKILLS, astral: ASTRAL_SKILLS }
export const skillsFor = (style: HeroStyle = 'wind') => skillBooks[style]
export const dashCooldownFor = (style: HeroStyle = 'wind') =>
  style === 'thunder' ? THUNDER.dashCooldown : DASH_COOLDOWN
export const FOE_INFO: Record<FoeKind, { hp: number; atk: number; height: number; speed: number }> = {
  grunt: { hp: 450, atk: 75, height: 140, speed: 3.6 },
  caster: { hp: 380, atk: 98, height: 165, speed: 2.9 },
  brute: { hp: 1320, atk: 150, height: 200, speed: 3.2 },
  boss: { hp: 7450, atk: 164, height: 275, speed: 4.0 },
}
