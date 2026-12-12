import { asset } from '../util/asset'
import type { FoeKind, HeroMotion, Skill, Realm, HeroStyle } from '../combat'
import type { Music } from '../audio'

export const HERO_IDS: HeroStyle[] = ['wind', 'frost', 'thunder', 'astral']
export const isHeroStyle = (value: unknown): value is HeroStyle => HERO_IDS.includes(value as HeroStyle)
export const HEROES = {
  wind: {
    name: '苍岚',
    job: '逐风剑士',
    trait: '疾风连斩',
    text: '突进穿阵，擅长浮空追击。普攻回蓝，奥义爆发高。',
  },
  frost: {
    name: '霜翎',
    job: '凝霜剑姬',
    trait: '霜痕破碎',
    text: '技能冷却快。3 秒内叠满 4 层霜痕，追加伤害并冻结小怪。',
  },
  thunder: {
    name: '曜鸣',
    job: '雷霆拳师',
    trait: '雷印连锁',
    text: '拳脚迅捷，贴身爆发。叠满 3 枚雷印，下个技能命中时释放连锁闪电。',
  },
  astral: {
    name: '绯璃',
    job: '星火术师',
    trait: '星火回流',
    text: '远程施法。第三段普攻穿透敌人，命中后回蓝并缩短普通技能冷却。',
  },
}
export const heroArt = (style: HeroStyle, key: 'victory' | 'cutin' | 'portrait') =>
  asset('./art/' + (style === 'wind' ? (key === 'portrait' ? 'ui' : 'hero') : style) + '/' + key + '.webp')
export const skillIcon = (style: HeroStyle, key: Skill) =>
  ({ wind: '', frost: 'i', thunder: 't', astral: 'm' })[style] + key
export const TITLE = '烬刃 · 苍穹遗迹'
export const WIDTH = 2020
export const EXIT_X = WIDTH - 129
export const EXIT_Y = 559
export const STAGE_H = 810
export const SKILL_IDS: Skill[] = ['rise', 'rush', 'spin', 'slam', 'wave', 'ultimate']
export const SKILL_TEXT: Record<Skill, { name: string; tag: string; detail: string; tint: string }> = {
  rise: {
    name: '挑月斩',
    tag: '浮空',
    detail: '剑锋自下而上划出弯月，挑飞前方敌人。可衔接空中追击。',
    tint: '#68d4ff',
  },
  rush: {
    name: '流火突袭',
    tag: '突进',
    detail: '向前疾驰，连续斩击沿途的敌人。可在空中施放。',
    tint: '#ff9249',
  },
  spin: {
    name: '风涡剑舞',
    tag: '聚怪',
    detail: '回旋挥剑，以疾风将周围敌人卷向自己，连续造成六次伤害。',
    tint: '#66f5ad',
  },
  slam: { name: '碎岳击', tag: '重击', detail: '腾空后将剑砸进地面，震飞落点附近的敌人。', tint: '#ffca5c' },
  wave: {
    name: '弦月剑气',
    tag: '远程',
    detail: '挥出一道穿透剑气，击中前方同一行的多个敌人。',
    tint: '#d2a3ff',
  },
  ultimate: {
    name: '烬天断空',
    tag: '奥义',
    detail: '消耗全部剑意，展开疾风连斩，最后以重剑终结。命中敌人或完美闪避可积攒剑意。',
    tint: '#ff756c',
  },
}
export const FROST_TEXT: typeof SKILL_TEXT = {
  rise: {
    name: '冰弧挑斩',
    tag: '浮空',
    detail: '挑起一道锋利的冰弧，将前方的敌人击至空中。',
    tint: '#84daff',
  },
  rush: {
    name: '寒星穿刺',
    tag: '突进',
    detail: '在一瞬间穿过前方敌人，连续突刺三次并留下霜痕。',
    tint: '#72f2ec',
  },
  spin: {
    name: '飞花缭乱',
    tag: '聚怪',
    detail: '缤纷花瓣随剑刃回旋，将敌人聚拢。六次连击可快速触发霜痕破碎。',
    tint: '#ff99df',
  },
  slam: {
    name: '冰川断层',
    tag: '重击',
    detail: '落地时震裂冰层，唤出冰棱，击飞周围的敌人。',
    tint: '#a4cfff',
  },
  wave: {
    name: '双月流光',
    tag: '远程',
    detail: '两道相叠的月光凝成寒冰剑气，贯穿整条线路的敌人。',
    tint: '#5cdffd',
  },
  ultimate: {
    name: '霜华月蚀',
    tag: '奥义',
    detail: '消耗全部剑意，于寒月下展开九重幻影剑舞。霜痕在剑光间接连破碎。',
    tint: '#ff94f7',
  },
}
export const THUNDER_TEXT: typeof SKILL_TEXT = {
  rise: {
    name: '雷鸣升拳',
    tag: '浮空',
    detail: '凝聚雷光向上轰拳，将面前的敌人挑向空中。',
    tint: '#ffdb5a',
  },
  rush: {
    name: '霹雳连打',
    tag: '突进',
    detail: '以雷霆步前冲并接连出拳三次。空中也可发动。',
    tint: '#4cf4ff',
  },
  spin: { name: '回天旋踢', tag: '聚怪', detail: '六段旋踢卷起疾风，将敌人向身边吸附。', tint: '#88ff94' },
  slam: {
    name: '震地崩拳',
    tag: '重击',
    detail: '跃至空中，用力砸向地面，冲击波击飞周围敌人。',
    tint: '#ff7d47',
  },
  wave: {
    name: '奔雷掌',
    tag: '远程',
    detail: '双掌推出一束雷光。雷印蓄满时，连锁闪电可跳向两侧敌人。',
    tint: '#c997ff',
  },
  ultimate: {
    name: '狮王天轰',
    tag: '奥义',
    detail: '消耗全部斗气，挥出八记重拳，在最后一击唤出雷狮撼动全场。',
    tint: '#ffbe37',
  },
}
export const ASTRAL_TEXT: typeof SKILL_TEXT = {
  rise: {
    name: '星火柱',
    tag: '浮空',
    detail: '在目标脚下升起星焰，挑起火柱范围内的敌人。适合衔接陨石。',
    tint: '#ffad5c',
  },
  rush: {
    name: '流星闪',
    tag: '闪烁',
    detail: '化作流光向前闪烁，沿途造成三段伤害。可在空中施放。',
    tint: '#66edff',
  },
  spin: {
    name: '星涡',
    tag: '聚怪',
    detail: '展开引力法阵，将身边的敌人卷入星涡，连续造成六次伤害。',
    tint: '#ce89ff',
  },
  slam: {
    name: '坠星陨落',
    tag: '重击',
    detail: '跃起召来一颗炽热的陨石，轰击目标所在区域，震飞周围的敌人。',
    tint: '#ff836a',
  },
  wave: {
    name: '彗星长歌',
    tag: '贯穿',
    detail: '唤出一颗划过战场的彗星，对同一行的敌人造成穿透伤害。',
    tint: '#80efff',
  },
  ultimate: {
    name: '不死鸟降临',
    tag: '奥义',
    detail: '消耗全部星辉，浮空吟唱。火凤凰展开双翼，以九重星焰横扫前方战场。',
    tint: '#ffcf50',
  },
}
const descriptions = { wind: SKILL_TEXT, frost: FROST_TEXT, thunder: THUNDER_TEXT, astral: ASTRAL_TEXT }
export const skillText = (style: HeroStyle) => descriptions[style]
export const resourceName = (style: HeroStyle) =>
  style === 'thunder' ? '斗气' : style === 'astral' ? '星辉' : '剑意'
export const FOE_NAMES: Record<FoeKind, string> = {
  grunt: '棘牙斥候',
  caster: '幽焰巫师',
  brute: '铁甲重卫',
  boss: '烬狱之王 · 阿刻隆',
}
export const SEA_NAMES: typeof FOE_NAMES = {
  grunt: '赤钳海盗',
  caster: '浮光水母',
  brute: '铁锚守卫',
  boss: '寒渊龙王 · 维斯塔',
}
export const foeNames = (realm: Realm) => (realm === 'sea' ? SEA_NAMES : FOE_NAMES)
export function isSkill(key: string | HeroMotion): key is Skill {
  return SKILL_IDS.includes(key as Skill)
}
export type Group = [FoeKind, number, number][]
export type Place =
  | 'vale'
  | 'grove'
  | 'dusk'
  | 'moon'
  | 'altar'
  | 'haven'
  | 'beach'
  | 'coral'
  | 'ruins'
  | 'harbor'
  | 'palace'
  | 'terrace'
  | 'orrery'
  | 'zenith'
  | 'arena'
export const HAVEN = {
  id: 'haven' as const,
  title: '白曜城',
  story: '铁匠铺的炉火正旺。强化你的装备，补充药剂，再出发。',
  music: 'haven' as const,
}
export type Stage = {
  id: Exclude<Place, 'haven'>
  title: string
  story: string
  music: Music
  waves: Group[]
  danger: number
}
export const STAGES: Stage[] = [
  {
    id: 'vale',
    title: '落枫长桥',
    story: '棘牙族截断了通往白曜城的古桥。穿过桥头，追上夺走火种的巫师。',
    music: 'day',
    danger: 1,
    waves: [
      [
        ['grunt', 813, 537],
        ['grunt', 1010, 637],
        ['caster', 1250, 515],
      ],
    ],
  },
  {
    id: 'grove',
    title: '低语之森',
    story: '古老的守林人已化为石像。别让林间的重卫堵住去路。',
    music: 'day',
    danger: 1.035,
    waves: [
      [
        ['grunt', 760, 612],
        ['grunt', 928, 495],
        ['brute', 1225, 586],
      ],
      [
        ['caster', 1540, 536],
        ['grunt', 1430, 665],
        ['grunt', 445, 550],
      ],
    ],
  },
  {
    id: 'dusk',
    title: '暮钟城垣',
    story: '暮钟响起，城头却没有守军。击溃巡逻队，夺回通往祭坛的城门。',
    music: 'dusk',
    danger: 1.105,
    waves: [
      [
        ['brute', 836, 543],
        ['caster', 1224, 645],
        ['caster', 1380, 491],
      ],
      [
        ['grunt', 500, 633],
        ['brute', 1474, 590],
        ['grunt', 1240, 515],
        ['caster', 1710, 495],
      ],
    ],
  },
  {
    id: 'moon',
    title: '星月回廊',
    story: '月光照亮了悬浮的断石。烬王的最后一支卫队守在回廊尽头。',
    music: 'night',
    danger: 1.17,
    waves: [
      [
        ['brute', 951, 640],
        ['brute', 1183, 515],
        ['grunt', 741, 533],
        ['grunt', 1440, 578],
      ],
      [
        ['brute', 1270, 560],
        ['caster', 457, 596],
        ['caster', 1510, 498],
        ['grunt', 1525, 636],
      ],
    ],
  },
  {
    id: 'altar',
    title: '烬王祭坛',
    story: '封印破碎，阿刻隆从岩浆中苏醒。躲开它的战斧，夺回苍穹火种。',
    music: 'boss',
    danger: 1.22,
    waves: [[['boss', 1100, 565]]],
  },
]
export const MODES = [
  { name: '普通', ratio: 1, gain: 1, note: '穿越五个区域，击败烬王。' },
  { name: '冒险', ratio: 1.57, gain: 1.55, note: '敌人更强，掉落更多金币与稀有装备。' },
  { name: '王者', ratio: 2.28, gain: 2.25, note: '迎战最强的烬王，争夺最高评价。' },
]
export const LOOT_VALUE: Record<FoeKind, [number, number]> = {
  grunt: [26, 31],
  caster: [32, 38],
  brute: [52, 60],
  boss: [320, 260],
}
export const TIDE_STAGES: Stage[] = [
  {
    id: 'beach',
    title: '沐阳浅滩',
    music: 'surf',
    danger: 1.26,
    story: '火种指向远海。搁浅的商船旁，赤钳海盗正在抢夺龙宫航图。',
    waves: [
      [
        ['grunt', 750, 542],
        ['grunt', 914, 630],
        ['caster', 1240, 553],
      ],
      [
        ['grunt', 490, 620],
        ['brute', 1340, 536],
        ['caster', 1640, 623],
      ],
    ],
  },
  {
    id: 'coral',
    title: '珊瑚圣堂',
    music: 'reef',
    danger: 1.31,
    story: '海下的圣堂传来低沉的吟咏。绕开水母的法球，穿过珊瑚林。',
    waves: [
      [
        ['caster', 810, 611],
        ['caster', 1110, 510],
        ['grunt', 808, 512],
        ['grunt', 1440, 579],
      ],
      [
        ['brute', 1488, 570],
        ['caster', 1670, 500],
        ['caster', 432, 600],
        ['grunt', 1435, 659],
      ],
    ],
  },
  {
    id: 'ruins',
    title: '沉日神殿',
    music: 'reef',
    danger: 1.36,
    story: '潮水漫过了巨像的指尖。击退铁锚守卫，抢在日落前登上北行的船。',
    waves: [
      [
        ['brute', 845, 511],
        ['brute', 1060, 652],
        ['grunt', 860, 646],
        ['caster', 1320, 560],
      ],
      [
        ['caster', 445, 532],
        ['grunt', 510, 632],
        ['brute', 1510, 514],
        ['grunt', 1600, 553],
        ['caster', 1765, 650],
      ],
    ],
  },
  {
    id: 'harbor',
    title: '极夜冻港',
    music: 'aurora',
    danger: 1.4,
    story: '航道已被坚冰封死。避开锚击的余震，循着极光寻找龙王的宫殿。',
    waves: [
      [
        ['brute', 825, 580],
        ['caster', 1220, 503],
        ['brute', 1345, 614],
        ['caster', 1590, 510],
      ],
      [
        ['brute', 504, 586],
        ['caster', 295, 510],
        ['brute', 1388, 506],
        ['grunt', 1530, 557],
        ['caster', 1630, 656],
      ],
    ],
  },
  {
    id: 'palace',
    title: '寒渊龙宫',
    music: 'dragon',
    danger: 1.55,
    story: '维斯塔在冰封的王座前展开双翼。击败寒渊之主，让春风重返北海。',
    waves: [[['boss', 1100, 565]]],
  },
]
export const CHAPTER: Record<Realm, { name: string; stages: Stage[]; atlas: string }> = {
  sky: { name: '苍穹遗迹', stages: STAGES, atlas: 'atlas' },
  sea: { name: '冰潮海域', stages: TIDE_STAGES, atlas: 'ocean' },
}
export const rankCode = (index: number, realm: Realm = 'sky') => (realm === 'sky' ? '1-' : '2-') + (index + 1)
export const pad = (n: number) => String(n).padStart(2, '0')
export const clock = (ticks: number) => pad(Math.floor(ticks / 3600)) + ':' + pad(Math.floor(ticks / 60) % 60)
export const goldLabel = (n: number) => n.toLocaleString('en-US')
export const icon = (id: string) => asset('./art/icons/' + id + '.webp')
export const place = (id: Place) => asset('./art/places/' + id + '.webp')
