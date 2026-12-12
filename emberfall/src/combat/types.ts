/**
 * Simulation units: world pixels, ticks at 60 Hz and normalized probabilities.
 * +x goes right, +y goes toward the viewer along the ground, +z is height.
 * Render the foot at (x, y - z) and sort/shadow using y alone.
 */
export type Direction = 1 | -1
export type HeroId = 0 | -1
export type HeroStyle = 'wind' | 'frost' | 'thunder' | 'astral'
export type Realm = 'sky' | 'sea'
export type Skill = 'rise' | 'rush' | 'spin' | 'slam' | 'wave' | 'ultimate'
export type HeroMotion =
  | 'idle'
  | 'run'
  | 'jump'
  | 'dash'
  | 'slash1'
  | 'slash2'
  | 'slash3'
  | 'aerial'
  | Skill
  | 'hurt'
  | 'down'
  | 'dead'
export type FoeMotion = 'idle' | 'move' | 'windup' | 'attack' | 'hurt' | 'air' | 'down' | 'dead'
export type FoeKind = 'grunt' | 'caster' | 'brute' | 'boss'
export type FoeAttack = 'slash' | 'bolt' | 'smash' | 'cleave' | 'charge' | 'quake' | 'barrage'
export type Button = 'attack' | 'jump' | 'dash' | Skill
export type Input = Record<Button, boolean> & {
  x: number
  y: number
  /** Optional pointer-selected opponent. Only affects legal in-range targets. */
  targetId?: number
}

export interface HeroStats {
  maxHp: number
  maxMp: number
  atk: number
  def: number
  /** Chance in [0, 1]. Base critical multiplier 1.65. */
  crit: number
  /** Movement rate. Base 1. */
  speed: number
  skills: Record<Skill, number>
}
export type StatPatch = Partial<Omit<HeroStats, 'skills'>> & { skills?: Partial<HeroStats['skills']> }
export interface FighterOptions {
  style?: HeroStyle
  x?: number
  y?: number
  stats?: StatPatch
  hp?: number
  mp?: number
  rage?: number
  /** Initial thunder charges, ignored by the other styles. */
  charge?: number
}
/** Inclusive world x limits, measured at the fighters' feet. */
export interface DuelBounds {
  left: number
  right: number
}
export interface CombatOptions extends FighterOptions {
  seed?: number
  width?: number
  minY?: number
  maxY?: number
  realm?: Realm
  partner?: FighterOptions
  /** Fight the second hero instead of sharing the room with an ally. */
  duel?: boolean
  /** Only used in duels. Defaults to the ordinary room insets. */
  duelBounds?: DuelBounds
  /** Multiplier on enemy HP and attack. */
  difficulty?: number
}
export interface SpawnOptions {
  /** Displayed level. Adjust difficulty or scale for combat strength. */
  level?: number
  /** Absolute HP or attack overrides. */
  hp?: number
  atk?: number
  /** Stacks multiplicatively with the room's difficulty. */
  scale?: number
}
export interface Position {
  x: number
  y: number
  z: number
  dir: Direction
}
export type Focus = Pick<Position, 'x' | 'y' | 'z'>
export type AstralShot = 'slash1' | 'slash2' | 'slash3' | 'aerial' | 'wave'
interface Body extends Position {
  id: number
  hp: number
  maxHp: number
  /** Normalized progress of the current sprite animation. */
  progress: number
  /** Number of active ticks left with damage immunity. */
  invulnerable: number
  /** Can take damage but resists stagger. */
  armor: boolean
  vx: number
  vy: number
  vz: number
}
export interface Hero extends Body {
  kind: 'hero'
  id: HeroId
  style: HeroStyle
  motion: HeroMotion
  mp: number
  maxMp: number
  /** Ultimate readiness, 0..100. */
  rage: number
  /** Thunder charges, 0..3. At three, the next connecting skill discharges. */
  charge: number
  /** All cooldowns use active ticks remaining. */
  cooldowns: Record<Skill, number>
  dashCooldown: number
}
export interface Foe extends Body {
  kind: FoeKind
  targetId: HeroId
  /** Frost marks shared between attackers, consumed on the fourth hit. */
  marks: number
  /** Remaining local freeze in active ticks. Bosses always report zero. */
  frozen: number
  motion: FoeMotion
  level: number
  atk: number
  phase: 1 | 2
  /** Phase-two attack snapshot, fixed at the start of the current windup. */
  empowered: boolean
  attack: FoeAttack | null
}
export interface Telegraph {
  id: number
  sourceId: number
  attack: FoeAttack
  shape: 'line' | 'ellipse'
  /** Center of ellipse or origin of line. */
  x: number
  y: number
  /** Endpoint of a line, otherwise equal to center. */
  x2: number
  y2: number
  /** Horizontal / depth radii. A line uses ry as lane half-width. */
  rx: number
  ry: number
  /** Ticks remaining until first damaging frame (or release of a projectile). */
  remaining: number
  duration: number
  progress: number
}
export interface Projectile extends Position {
  id: number
  sourceId: number
  kind: 'wave' | 'bolt' | 'barrage' | 'quake' | 'star' | 'comet'
  /** Astral projectiles retain their source move even during the next cast. */
  move?: AstralShot
  vx: number
  vy: number
  vz?: number
  progress: number
}
interface ActorEvent extends Position {
  /** Acting character and its facing at the point of the event. */
  id: number
  kind: 'hero' | FoeKind
}
type ActionEvent = ActorEvent & {
  /** Astral impact center, or a projectile's hand position on release. */
  focus?: Focus
} & (
    | { kind: 'hero'; motion: HeroMotion; attack?: undefined }
    | { kind: FoeKind; motion: FoeMotion; attack?: FoeAttack }
  )
export type CombatEvent =
  /** Jump, dash, attack start, or beginning of an enemy wind-up / attack. */
  | (ActionEvent & { type: 'action' })
  /** One per active slash or projectile release, including a whiff. Index starts at 0. */
  | (ActionEvent & { type: 'strike'; index: number; final: boolean })
  /** Target position (z at impact height), incoming direction, and source move. */
  | (ActorEvent & {
      type: 'hit'
      sourceId: number
      move: HeroMotion | FoeAttack
      damage: number
      crit: boolean
      kill: boolean
      launch: boolean
      armor: boolean
      combo: number
      /** A fourth frost hit added a glacier shatter to this damage. */
      shatter?: boolean
      /** First contact of an Astral finisher refunded mana and cooldowns. */
      reflux?: boolean
      /** New thunder charge when this hit changes it. Zero means a discharge. */
      charge?: number
      /** 1 is the empowered direct hit, 2 and 3 are its two possible jumps. */
      arc?: 1 | 2 | 3
      /** World coordinates of the previous end of this arc, at impact height. */
      arcFrom?: Pick<Position, 'x' | 'y' | 'z'>
    })
  /** Actor that died. Sent once, immediately on lethal hit, at its foot. */
  | (ActorEvent & { type: 'death'; sourceId?: number })
  | (ActorEvent & { type: 'land' })
  | (ActorEvent & { type: 'phase'; phase: 2 })
  | (ActorEvent & { type: 'perfect' })
  /** Insufficient resource or skill on cooldown, on a new keypress only. */
  | (ActorEvent & { type: 'denied'; button: Skill | 'dash'; reason: 'mp' | 'rage' | 'cooldown' })
