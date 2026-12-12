/**
 * Coordinate system for the side-view skeleton. Cuts are vector masks over
 * existing atlas frames, in source pixels measured from each frame's top left.
 * All measurements below use that same density. The camera scale is applied
 * once, to the whole assembled character. Positive angles turn clockwise.
 */
export type Point = readonly [number, number]
export type Cut = {
  frame: string
  /** Closed SVG clip path, in the frame's native pixels. */
  clip: string
  /** Local centre of rotation. */
  pivot: Point
  /** Centre of a charged gauntlet in its original frame. */
  glove?: Point
}
export type Segment = Cut & { end: Point }
export type Boot = Cut & {
  /** Floor directly beneath ankle (pivot) and front edge of sole, foot flat. */
  sole: Point
  toe: Point
}
export type Layer = Cut & {
  /** Earlier layer index. When present, at and rotation are relative to this joint. */
  parent?: number
  /** Position of the pivot relative to the hip, before torso rotation. */
  at: Point
  /** Local angle of the resting texture and corrections for drawing the
   * arm back from guard. Lift peaks midway through that short transition. */
  angle?: number
  guard?: number
  lift?: number
  /** How much torso tilt the joint compensates for. */
  stabilize?: number
  /** Degrees over one stride, positive at near-leg touchdown. */
  swing?: number
  /** Phase delay, in fractions of a full two-step stride. */
  delay?: number
  /** Secondary motion in degrees, twice a stride, for hair and fabric. */
  flutter?: number
  /** Draw before either leg. Otherwise draw over both, in listed order. */
  behind?: boolean
}
export type Rig = {
  /** Distance between hip and sole at mid-stance (lowest point). */
  height: number
  /** Standing guard, matched to the idle drawing. Lean is in degrees, rise
   * and ankle offsets on the ground are in the native atlas coordinates. */
  guard: { lean: number; rise: number; rear: number; front: number }
  thigh: Segment
  shin: Segment
  foot: Boot
  /** Back-to-front drawing order. */
  layers: readonly Layer[]
}

/** One rigid piece of the animated puppet, still in atlas pixels. */
export interface Joint {
  cut: Cut
  x: number
  y: number
  angle: number
  scale: number
  far: boolean
}
