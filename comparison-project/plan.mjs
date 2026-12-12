// Isolated playthroughs start from a cleared stage. All coordinates are
// ordinary game coordinates; camera movement is the engine's own.
export const cases = {
  wind: {
    char: '苍岚',
    job: '逐风剑士',
    loc: '落枫长桥',
    realm: 'sky',
    area: 0,
    wave: 0,
    cleared: 3,
    seed: 633,
  },
  frost: {
    char: '霜翎',
    job: '凝霜剑姬',
    loc: '珊瑚圣堂',
    realm: 'sea',
    area: 1,
    wave: 1,
    cleared: 3,
    seed: 139,
  },
  thunder: {
    char: '曜鸣',
    job: '雷霆拳师',
    loc: '暮钟城垣',
    realm: 'sky',
    area: 2,
    wave: 1,
    cleared: 4,
    seed: 287,
  },
  astral: {
    char: '绯璃',
    job: '星火术师',
    loc: '星月回廊',
    realm: 'sky',
    area: 3,
    wave: 1,
    cleared: 4,
    seed: 27,
  },
}
export const width = 1440,
  height = 810,
  fps = 60
export const crop = { left: 232, top: 74, width: 912, height: 728 }
export const n = 228,
  right = 12,
  turn = 144,
  stop = 210
export const control = (f) =>
  f < right ? [] : f < turn ? ['ArrowRight'] : f < stop ? ['ArrowLeft'] : []
export function intro(style) {
  const speed = style === 'thunder' ? 8.12 : 7.25
  const ticks = Math.round((1180 - 465) / speed)
  return [
    [[], 8],
    [['ArrowLeft'], ticks],
    [['ArrowRight'], 1],
    [[], 72],
  ]
}
export const fileName = (f) => String(f).padStart(3, '0') + '.png'
export function saveData(style) {
  const { area, wave, seed, realm, cleared } = cases[style]
  return {
    version: 1,
    style,
    level: 12,
    xp: 0,
    gold: 650,
    hp: 5,
    mp: 4,
    points: 0,
    items: ['weapon', 'armor', 'boots', 'charm'].map((slot, i) => ({
      slot,
      id: i + 1,
      tier: 1,
      plus: 0,
    })),
    nextId: 5,
    equipped: { weapon: 1, armor: 2, boots: 3, charm: 4 },
    skills: { rise: 1, rush: 1, spin: 1, slam: 1, wave: 1, ultimate: 1 },
    highest: [4, 4, 4],
    sea: [4, 4, 4],
    best: [0, 0, 0],
    seaBest: [0, 0, 0],
    claimed: [],
    stats: { kills: 0, combo: 0, dodges: 0, victories: 0, upgrades: 0, casts: 0 },
    inTown: false,
    settings: {
      master: 0.88,
      music: 0,
      sfx: 0,
      muted: true,
      shake: false,
      flashes: true,
      numbers: true,
      controls: 'classic',
      touch: false,
    },
    run: {
      realm,
      mode: 0,
      area,
      wave,
      phase: 'clear',
      hp: 0,
      mp: 0,
      charge: style === 'thunder' ? 3 : 0,
      rage: 100,
      ticks: 0,
      kills: cleared,
      combo: 0,
      damage: 0,
      taken: 0,
      revives: 0,
      gold: 0,
      xp: 0,
      gearCount: 0,
      dodges: 0,
      seed,
      claimed: Array.from({ length: cleared }, (_, i) => i),
    },
  }
}
