import { ATTACKS } from '../combat/foes'
import type { FoeAttack, FoeKind, FoeMotion } from '../combat/types'
import poses from '../../tools/foes/pivots.json'

type Frame = keyof typeof poses.frames
type Track = ReadonlyArray<readonly [number, Frame]>
type BodyMotion = Exclude<FoeMotion, 'windup' | 'attack'>

// Velocity and airborne displacement come from the combat simulation. These
// keys choose the drawings between contacts, in percent of a complete motion.
const body: Record<FoeKind, Record<BodyMotion, Track>> = {
  grunt: {
    idle: [
      [0, 'raider0'],
      [18, 'raider1'],
      [34, 'raider2'],
      [60, 'raider1'],
      [76, 'grunt0'],
      [87, 'raider3'],
    ],
    move: [
      [0, 'sprint0'],
      [17, 'sprint1'],
      [34, 'sprint2'],
      [50, 'sprint3'],
      [67, 'sprint4'],
      [84, 'sprint5'],
    ],
    hurt: [
      [0, 'raider8'],
      [30, 'grunt10'],
      [73, 'raider8'],
      [90, 'grunt0'],
    ],
    air: [
      [0, 'grunt10'],
      [17, 'raider9'],
      [62, 'raider10'],
    ],
    down: [
      [0, 'grunt11'],
      [45, 'raider11'],
      [71, 'raider7'],
      [91, 'grunt0'],
    ],
    dead: [
      [0, 'raider8'],
      [10, 'raider9'],
      [25, 'raider10'],
      [41, 'grunt11'],
    ],
  },
  caster: {
    idle: [
      [0, 'witch0'],
      [13, 'witch1'],
      [29, 'witch2'],
      [48, 'caster1'],
      [58, 'witch1'],
      [72, 'witch3'],
      [85, 'caster0'],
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
      [0, 'witch8'],
      [31, 'caster10'],
      [78, 'witch8'],
    ],
    air: [
      [0, 'caster10'],
      [16, 'witch9'],
      [55, 'witch10'],
    ],
    down: [
      [0, 'caster11'],
      [46, 'witch11'],
      [71, 'witch7'],
      [89, 'witch0'],
    ],
    dead: [
      [0, 'witch8'],
      [11, 'witch9'],
      [24, 'witch10'],
      [42, 'caster11'],
    ],
  },
  brute: {
    idle: [
      [0, 'maul0'],
      [24, 'maul1'],
      [44, 'maul2'],
      [57, 'maul1'],
      [78, 'maul3'],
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
      [0, 'brute10'],
      [28, 'maul8'],
      [74, 'brute10'],
    ],
    air: [
      [0, 'maul8'],
      [17, 'maul9'],
      [59, 'maul10'],
    ],
    down: [
      [0, 'brute11'],
      [46, 'maul11'],
      [79, 'brute0'],
    ],
    dead: [
      [0, 'brute10'],
      [10, 'maul9'],
      [24, 'maul10'],
      [42, 'brute11'],
    ],
  },
  boss: {
    idle: [
      [0, 'oni0'],
      [27, 'oni1'],
      [46, 'oni2'],
      [69, 'oni1'],
      [88, 'oni0'],
    ],
    move: [
      [0, 'run0'],
      [17, 'run1'],
      [34, 'run2'],
      [50, 'run3'],
      [67, 'run4'],
      [84, 'run5'],
    ],
    hurt: [
      [0, 'defeat0'],
      [41, 'oni4'],
      [78, 'defeat0'],
    ],
    air: [
      [0, 'oni4'],
      [24, 'defeat1'],
      [64, 'defeat2'],
    ],
    down: [
      [0, 'oni5'],
      [37, 'defeat4'],
      [69, 'defeat3'],
      [92, 'oni0'],
    ],
    dead: [
      [0, 'oni4'],
      [15, 'defeat3'],
      [42, 'defeat4'],
      [67, 'defeat5'],
      [75, 'oni5'],
    ],
  },
}

// Telegraphs may shorten in the second phase. Once an attack is committed,
// all keyframes are relative to the active simulation tick. Zero means hit.
const moves: Record<FoeAttack, { windup: Track; strike: Track }> = {
  slash: {
    windup: [
      [0, 'grunt1'],
      [16, 'grunt6'],
      [46, 'raider4'],
      [72, 'raider5'],
      [93, 'grunt7'],
    ],
    strike: [
      [-5, 'grunt7'],
      [-3, 'raider6'],
      [0, 'grunt8'],
      [5, 'grunt9'],
      [12, 'raider7'],
      [17, 'grunt0'],
    ],
  },
  bolt: {
    windup: [
      [0, 'caster6'],
      [23, 'witch4'],
      [55, 'witch5'],
      [76, 'caster7'],
    ],
    strike: [
      [-5, 'caster7'],
      [-3, 'witch6'],
      [0, 'caster8'],
      [9, 'caster9'],
      [16, 'witch7'],
      [21, 'witch0'],
    ],
  },
  smash: {
    windup: [
      [0, 'brute1'],
      [22, 'brute6'],
      [49, 'maul6'],
      [76, 'brute7'],
    ],
    strike: [
      [-6, 'brute7'],
      [-4, 'maul7'],
      [0, 'brute8'],
      [6, 'brute9'],
      [17, 'maul11'],
      [23, 'brute0'],
    ],
  },
  cleave: {
    windup: [
      [0, 'cleave0'],
      [28, 'cleave1'],
      [72, 'cleave2'],
    ],
    strike: [
      [-6, 'cleave2'],
      [-4, 'cleave3'],
      [0, 'cleave4'],
      [6, 'cleave5'],
      [18, 'quake0'],
      [23, 'oni0'],
    ],
  },
  charge: {
    windup: [
      [0, 'oni1'],
      [14, 'oni3'],
      [43, 'cleave1'],
      [66, 'special0'],
    ],
    strike: [
      [-7, 'special0'],
      [0, 'special1'],
      [5, 'special2'],
      [15, 'special1'],
      [19, 'special0'],
      [29, 'quake0'],
      [34, 'oni0'],
    ],
  },
  quake: {
    windup: [
      [0, 'oni2'],
      [18, 'oni3'],
      [34, 'quake0'],
      [59, 'quake1'],
      [75, 'quake2'],
    ],
    strike: [
      [-7, 'quake2'],
      [-5, 'quake3'],
      [0, 'quake4'],
      [8, 'quake5'],
      [22, 'quake0'],
      [31, 'oni0'],
    ],
  },
  barrage: {
    windup: [
      [0, 'oni2'],
      [25, 'special3'],
      [68, 'special4'],
    ],
    strike: [
      [-6, 'special4'],
      [-3, 'cleave2'],
      [0, 'special5'],
      [13, 'cleave0'],
      [20, 'oni1'],
    ],
  },
}

const defaultMove: Record<FoeKind, FoeAttack> = {
  grunt: 'slash',
  caster: 'bolt',
  brute: 'smash',
  boss: 'cleave',
}

function sample(track: Track, time: number): Frame {
  let i = track.length - 1
  while (i > 0 && track[i][0] > time + 1e-6) i--
  return track[i][1]
}

/**
 * Poses face left. A negative scale mirrors around the original ground
 * anchor. Tick can include an actor-specific idle offset.
 */
export function foePose(
  kind: FoeKind,
  motion: FoeMotion,
  progress: number,
  tick: number,
  attack: FoeAttack | null = null,
) {
  let frame: Frame
  if (motion === 'attack' || motion === 'windup') {
    const move = attack ?? defaultMove[kind]
    const spec = ATTACKS[move]
    frame =
      motion === 'attack'
        ? sample(moves[move].strike, progress * (spec.duration - 1) - spec.active)
        : sample(moves[move].windup, progress * 100)
  } else {
    const time = motion === 'idle' ? (tick % 75) / 75 : progress
    frame = sample(body[kind][motion], time * 100)
  }
  const [originX, y] = poses.frames[frame]
  const hover =
    kind === 'caster' && (motion === 'idle' || motion === 'move')
      ? 0.025 * Math.sin((tick * Math.PI * 2) / 75)
      : 0
  return { key: 'foes', frame, scale: poses.scale, originX, originY: y + hover }
}
