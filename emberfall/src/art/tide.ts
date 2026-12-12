import { ATTACKS } from '../combat/foes'
import type { FoeAttack, FoeKind, FoeMotion } from '../combat/types'
import poses from '../../tools/tide/pivots.json'

type Frame = keyof typeof poses.frames
type Track = ReadonlyArray<readonly [number, Frame]>
type Motion = Exclude<FoeMotion, 'attack' | 'windup'>

// Ground and air travel come from combat physics. Every drawing, including
// the unsupported poses, is aligned to its own projected center of support.
const body: Record<FoeKind, Record<Motion, Track>> = {
  grunt: {
    idle: [
      [0, 'crab0'],
      [19, 'crab1'],
      [41, 'crab2'],
      [58, 'crab4'],
      [79, 'crab5'],
    ],
    move: [
      [0, 'scurry0'],
      [17, 'scurry1'],
      [34, 'scurry2'],
      [50, 'scurry3'],
      [67, 'scurry4'],
      [84, 'scurry5'],
    ],
    hurt: [
      [0, 'shell0'],
      [32, 'shell1'],
      [67, 'shell0'],
      [88, 'crab5'],
    ],
    air: [
      [0, 'shell1'],
      [17, 'shell2'],
      [64, 'shell3'],
    ],
    down: [
      [0, 'shell4'],
      [44, 'shell5'],
      [71, 'cutlass0'],
      [90, 'crab0'],
    ],
    dead: [
      [0, 'shell1'],
      [12, 'shell2'],
      [28, 'shell3'],
      [42, 'shell4'],
    ],
  },
  caster: {
    idle: [
      [0, 'jelly0'],
      [20, 'jelly1'],
      [36, 'jelly2'],
      [51, 'jelly3'],
      [63, 'jelly4'],
      [81, 'jelly5'],
    ],
    move: [
      [0, 'glide0'],
      [17, 'glide1'],
      [34, 'glide2'],
      [50, 'glide3'],
      [67, 'glide4'],
      [84, 'glide5'],
    ],
    hurt: [
      [0, 'ebb0'],
      [33, 'ebb1'],
      [72, 'ebb0'],
      [88, 'pulse0'],
    ],
    air: [
      [0, 'ebb1'],
      [17, 'ebb2'],
      [63, 'ebb3'],
    ],
    down: [
      [0, 'ebb4'],
      [44, 'ebb5'],
      [76, 'pulse0'],
      [92, 'jelly0'],
    ],
    dead: [
      [0, 'ebb0'],
      [11, 'ebb2'],
      [26, 'ebb3'],
      [42, 'ebb4'],
    ],
  },
  brute: {
    idle: [
      [0, 'captain0'],
      [22, 'captain1'],
      [43, 'captain2'],
      [61, 'captain4'],
      [80, 'captain5'],
    ],
    move: [
      [0, 'jog0'],
      [17, 'jog1'],
      [34, 'jog2'],
      [50, 'jog3'],
      [67, 'jog4'],
      [84, 'jog5'],
    ],
    hurt: [
      [0, 'wreck0'],
      [28, 'wreck1'],
      [68, 'wreck0'],
      [92, 'captain5'],
    ],
    air: [
      [0, 'wreck1'],
      [17, 'wreck2'],
      [58, 'wreck3'],
    ],
    down: [
      [0, 'wreck4'],
      [45, 'wreck5'],
      [74, 'anchor0'],
      [91, 'captain0'],
    ],
    dead: [
      [0, 'wreck1'],
      [11, 'wreck2'],
      [26, 'wreck3'],
      [42, 'wreck4'],
    ],
  },
  boss: {
    idle: [
      [0, 'wyrm0'],
      [21, 'wyrm1'],
      [43, 'wyrm2'],
      [62, 'wyrm4'],
      [78, 'wyrm1'],
      [89, 'wyrm5'],
    ],
    move: [
      [0, 'flight0'],
      [17, 'flight1'],
      [34, 'flight2'],
      [50, 'flight3'],
      [67, 'flight4'],
      [84, 'flight5'],
    ],
    hurt: [
      [0, 'recoil0'],
      [30, 'recoil1'],
      [65, 'recoil2'],
      [90, 'recoil0'],
    ],
    air: [
      [0, 'recoil2'],
      [19, 'recoil3'],
      [60, 'recoil4'],
    ],
    down: [
      [0, 'ruin5'],
      [39, 'ruin3'],
      [64, 'recoil5'],
      [83, 'wyrm5'],
      [95, 'wyrm0'],
    ],
    dead: [
      [0, 'ruin0'],
      [13, 'ruin1'],
      [34, 'ruin2'],
      [47, 'ruin3'],
      [60, 'ruin4'],
      [72, 'ruin5'],
    ],
  },
}

// Wind-up keys are percentages, including during phase two. Strike keys are
// ticks relative to the first impact or projectile spawn frame. The crab
// snaps backwards at +13. The two casters fire again at +10 and +15.
const openingSwipe: Track = [
  [-6, 'rake2'],
  [-4, 'rake3'],
  [0, 'rake4'],
  [5, 'rake5'],
]
const tailStrike: Track = [
  ...openingSwipe,
  [7, 'tail0'],
  [9, 'tail1'],
  [11, 'tail2'],
  [14, 'tail3'],
  [16, 'tail4'],
  [21, 'tail5'],
  [24, 'wyrm0'],
]
const attacks: Record<FoeAttack, { prepare: Track; strike: Track }> = {
  slash: {
    prepare: [
      [0, 'crab3'],
      [21, 'cutlass0'],
      [50, 'cutlass1'],
      [78, 'cutlass2'],
    ],
    strike: [
      [-5, 'cutlass2'],
      [-3, 'cutlass3'],
      [0, 'cutlass4'],
      [4, 'cutlass5'],
      [6, 'snap0'],
      [8, 'snap1'],
      [11, 'snap2'],
      [13, 'snap3'],
      [16, 'snap4'],
      [18, 'snap5'],
    ],
  },
  bolt: {
    prepare: [
      [0, 'jelly1'],
      [17, 'pulse0'],
      [47, 'pulse1'],
      [73, 'pulse2'],
    ],
    strike: [
      [-5, 'pulse2'],
      [-3, 'pulse3'],
      [0, 'pulse4'],
      [5, 'pulse5'],
      [8, 'pulse3'],
      [10, 'pulse4'],
      [14, 'pulse5'],
      [18, 'pulse1'],
      [21, 'jelly0'],
    ],
  },
  smash: {
    prepare: [
      [0, 'captain3'],
      [19, 'anchor0'],
      [46, 'anchor1'],
      [76, 'anchor2'],
    ],
    strike: [
      [-6, 'anchor2'],
      [-3, 'anchor3'],
      [0, 'anchor4'],
      [8, 'anchor5'],
      [18, 'anchor0'],
      [25, 'captain0'],
    ],
  },
  cleave: {
    prepare: [
      [0, 'rake0'],
      [30, 'rake1'],
      [69, 'rake2'],
    ],
    strike: [...openingSwipe, [16, 'rake0'], [21, 'wyrm0']],
  },
  charge: {
    prepare: [
      [0, 'wyrm1'],
      [19, 'wyrm3'],
      [44, 'wyrm5'],
      [63, 'rush0'],
    ],
    strike: [
      [-7, 'rush0'],
      [-3, 'rush1'],
      [0, 'rush2'],
      [5, 'rush3'],
      [15, 'rush4'],
      [19, 'rush5'],
      [27, 'rush0'],
      [32, 'wyrm0'],
    ],
  },
  quake: {
    prepare: [
      [0, 'wyrm2'],
      [18, 'wyrm3'],
      [34, 'crush0'],
      [59, 'crush1'],
      [75, 'crush2'],
    ],
    strike: [
      [-7, 'crush2'],
      [-5, 'crush3'],
      [0, 'crush4'],
      [8, 'crush5'],
      [22, 'crush0'],
      [31, 'wyrm0'],
    ],
  },
  barrage: {
    prepare: [
      [0, 'blizzard0'],
      [26, 'blizzard1'],
      [64, 'blizzard2'],
    ],
    strike: [
      [-6, 'blizzard2'],
      [-3, 'blizzard3'],
      [0, 'blizzard4'],
      [7, 'blizzard3'],
      [10, 'blizzard2'],
      [13, 'blizzard3'],
      [15, 'blizzard4'],
      [20, 'blizzard5'],
      [24, 'wyrm0'],
    ],
  },
}

const defaultMove: Record<FoeKind, FoeAttack> = {
  grunt: 'slash',
  caster: 'bolt',
  brute: 'smash',
  boss: 'cleave',
}

function sample(keys: Track, position: number): Frame {
  let i = keys.length - 1
  while (i > 0 && keys[i][0] > position + 1e-6) i--
  return keys[i][1]
}

export function tidePose(
  kind: FoeKind,
  motion: FoeMotion,
  progress: number,
  tick: number,
  attack: FoeAttack | null = null,
  backstrike = true,
) {
  let frame: Frame
  if (motion === 'attack' || motion === 'windup') {
    const id = attack ?? defaultMove[kind]
    const spec = ATTACKS[id]
    const strike = id === 'cleave' && backstrike ? tailStrike : attacks[id].strike
    frame =
      motion === 'attack'
        ? sample(strike, progress * (spec.duration - 1) - spec.active)
        : sample(attacks[id].prepare, progress * 100)
  } else {
    const time = motion === 'idle' ? (tick % 75) / 75 : progress
    frame = sample(body[kind][motion], time * 100)
  }
  const [originX, y] = poses.frames[frame]
  const hover =
    kind === 'caster' && (motion === 'idle' || motion === 'move')
      ? 0.029 * Math.sin((tick * Math.PI * 2) / 75 + Math.PI)
      : 0
  return { key: 'tide', frame, scale: poses.scale, originX, originY: y + hover }
}
