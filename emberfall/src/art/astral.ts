import type { HeroMotion } from '../combat/types'
import { HERO_MOTIONS } from '../combat/data'
import poses from '../../tools/astral/pivots.json'

type Drawing = keyof typeof poses.frames
type Track = ReadonlyArray<readonly [number, Drawing]>

// Each standing sweep has two contacts, with palms opening on the first
// impact and pushing down six ticks later. Boots stay on the same marks.
function sweep(t: number): Track {
  return [
    [t, 'pulse5'],
    [t + 2, 'pulse0'],
    [t + 3, 'vortex1'],
    [t + 4, 'pulse1'],
    [t + 5, 'vortex2'],
    [t + 7, 'pulse2'],
    [t + 8, 'pulse3'],
    [t + 9, 'pulse4'],
  ]
}

function chant(t: number): Track {
  return [
    [t, 'chant1'],
    [t + 2, 'chant2'],
    [t + 5, 'chant3'],
    [t + 7, 'chant4'],
    [t + 10, 'chant5'],
    [t + 12, 'chant0'],
  ]
}

// Ticks are counted in active simulation time. The caster's hands stay on
// the launch point during hit stop, even as particles keep moving.
// Airborne poses keep the same floor pivot while the engine applies height.
const animations: Record<HeroMotion, Track> = {
  idle: [
    [0, 'idle0'],
    [7, 'breathe1'],
    [12, 'idle1'],
    [17, 'idle2'],
    [24, 'breathe2'],
    [32, 'breathe3'],
    [38, 'idle3'],
    [44, 'idle4'],
    [50, 'breathe4'],
    [56, 'breathe5'],
    [61, 'breathe0'],
    [65, 'idle5'],
  ],
  run: [
    [0, 'run0'],
    [2, 'run1'],
    [3, 'run2'],
    [4, 'pass1'],
    [5, 'pass4'],
    [6, 'pass5'],
    [7, 'step3'],
    [9, 'step4'],
    [11, 'step5'],
    [13, 'step0'],
    [15, 'step1'],
    [16, 'pass0'],
    [17, 'pass1'],
    [19, 'pass2'],
    [20, 'run3'],
    [22, 'run4'],
    [24, 'run5'],
  ],
  jump: [
    [0, 'jump1'],
    [6, 'jump2'],
    [16, 'jump3'],
    [30, 'jump4'],
    [42, 'jump5'],
  ],
  dash: [
    [0, 'dash0'],
    [2, 'dash1'],
    [4, 'dash2'],
    [9, 'dash3'],
    [11, 'dash4'],
    [13, 'dash5'],
    [15, 'rise0'],
  ],
  slash1: [
    [0, 'spark0'],
    [2, 'spark1'],
    [4, 'spark2'],
    [5, 'spark3'],
    [9, 'spark4'],
    [12, 'spark5'],
    [17, 'idle0'],
  ],
  slash2: [
    [0, 'arc0'],
    [2, 'arc1'],
    [4, 'arc2'],
    [5, 'arc3'],
    [8, 'arc4'],
    [13, 'arc5'],
    [17, 'spark0'],
    [19, 'idle0'],
  ],
  slash3: [
    [0, 'burst0'],
    [3, 'burst1'],
    [6, 'burst2'],
    [8, 'burst3'],
    [12, 'recoil0'],
    [15, 'recoil1'],
    [18, 'recoil2'],
    [21, 'recoil3'],
    [24, 'recoil4'],
    [27, 'recoil5'],
    [30, 'idle0'],
  ],
  aerial: [
    [0, 'dive0'],
    [1, 'dive1'],
    [3, 'dive2'],
    [4, 'dive3'],
    [8, 'dive4'],
    [12, 'dive5'],
    [16, 'jump4'],
  ],
  rise: [
    [0, 'rise0'],
    [3, 'rise1'],
    [7, 'rise2'],
    [10, 'rise3'],
    [15, 'rise4'],
    [22, 'rise5'],
    [28, 'idle2'],
  ],
  rush: [
    [0, 'blink0'],
    [2, 'blink1'],
    [5, 'blink2'],
    [10, 'blink3'],
    [13, 'blink4'],
    [15, 'blink5'],
    [20, 'burst5'],
    [23, 'arc0'],
    [25, 'idle0'],
  ],
  spin: [
    [0, 'vortex0'],
    ...sweep(2),
    ...sweep(14),
    ...sweep(26),
    [38, 'pulse5'],
    [40, 'vortex3'],
    [42, 'idle0'],
  ],
  slam: [
    [0, 'meteor0'],
    [3, 'meteor1'],
    [10, 'meteor2'],
    [17, 'meteor3'],
    [24, 'meteor4'],
    [31, 'meteor5'],
    [36, 'jump0'],
    [39, 'rise0'],
  ],
  wave: [
    [0, 'beam0'],
    [3, 'beam1'],
    [6, 'beam2'],
    [8, 'beam3'],
    [9, 'beam4'],
    [15, 'beam5'],
    [20, 'beam4'],
    [23, 'burst5'],
    [26, 'recoil4'],
    [28, 'recoil5'],
  ],
  ultimate: [
    [0, 'prayer0'],
    [4, 'prayer1'],
    [8, 'prayer2'],
    [11, 'prayer3'],
    [14, 'prayer4'],
    [17, 'prayer5'],
    ...chant(20),
    ...chant(35),
    [50, 'chant1'],
    [52, 'chant2'],
    [55, 'chant3'],
    [57, 'phoenix0'],
    [60, 'phoenix1'],
    [63, 'phoenix3'],
    [65, 'phoenix4'],
    [72, 'phoenix5'],
    [77, 'prayer0'],
    [81, 'idle0'],
  ],
  hurt: [
    [0, 'fall0'],
    [3, 'recover1'],
    [6, 'recover2'],
    [9, 'recover0'],
  ],
  down: [
    [0, 'fall0'],
    [2, 'fall1'],
    [5, 'fall2'],
    [8, 'fall3'],
    [11, 'fall4'],
    [14, 'fall5'],
    [16, 'recover3'],
    [18, 'recover4'],
    [21, 'recover5'],
    [23, 'rise0'],
  ],
  dead: [
    [0, 'recover1'],
    [4, 'fall0'],
    [8, 'fall1'],
    [13, 'fall2'],
    [19, 'fall3'],
    [26, 'fall4'],
  ],
}

export function astralPose(motion: HeroMotion, progress: number, tick: number) {
  const track = animations[motion]
  const duration = HERO_MOTIONS[motion]
  const now = Number.isFinite(progress) ? progress * (duration - 1) + 1e-6 : tick % duration
  let i = track.length - 1
  while (i > 0 && track[i][0] > now) i--
  const frame = track[i][1]
  const [originX, originY] = poses.frames[frame]
  return { key: 'astral', frame, scale: poses.scale, originX, originY }
}
