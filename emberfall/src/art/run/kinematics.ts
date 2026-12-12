import { blend, clamp } from '../../util/math'
import type { Cut, Joint, Point, Rig, Segment } from './rig'

// Atlas pixels per world pixel, full two-step length, and support fraction.
export const DENSITY = 1.2
export const STRIDE = 320
export const STANCE = 0.36
export const LAND = 0.143
const LANE_SPAN = STRIDE * 0.55
export const guardX = (guard: Rig['guard'], far: boolean, lead: number) =>
  (far ? -1 : 1) === lead ? guard.front : guard.rear
const TAU = Math.PI * 2
const deg = Math.PI / 180
const smooth = (s: number) => clamp(s) ** 2 * (3 - 2 * clamp(s))
const distance = (a: Point, b: Point) => Math.hypot(b[0] - a[0], b[1] - a[1])
const angle = (a: Point, b: Point) => Math.atan2(b[1] - a[1], b[0] - a[0])
const vec = (x: number, y: number, a: number): Point => [
  x * Math.cos(a) - y * Math.sin(a),
  x * Math.sin(a) + y * Math.cos(a),
]

export interface Stride {
  /** One complete cycle per two steps, 0 = near heel touching down. */
  phase: number
  /** Travel per cycle projected along the facing axis. */
  span: number
  /** 0 while settling into guard, 1 at full sprint. */
  effort: number
  /** Stride weight from standing to running. */
  weight: number
  /** Projected change of lanes per cycle, in the same coordinate system as span. */
  depth?: number
  lead?: number
  turn?: number
  pin?: { far: boolean; x: number; y: number }
}
export const fullStride = (phase: number): Stride => ({ phase, span: STRIDE, effort: 1, weight: 1 })

// Cubic interpolation with end velocities in units per cycle. The foot must
// enter and leave ground contact at exactly the speed of the passing floor.
function hermite(a: number, b: number, va: number, vb: number, t: number, dt: number) {
  const u = 1 - t
  return blend(a, b, t * t * (3 - 2 * t)) + t * u * dt * (u * va - t * vb)
}

type Target = readonly [x: number, y: number, pitch: number]

const lateralOffset = (depth: number, far: boolean) => ((far ? -14 : 14) * Math.abs(depth)) / LANE_SPAN
const frontEdge = (depth: number) => (STANCE / 2) * depth - 0.08 * Math.abs(depth)

/** Reference on the floor before the boot rolls around the toe. */
export function ground(p: number, span: number, depth: number, far: boolean): Point {
  return [(LAND - p) * span + lateralOffset(depth, far), frontEdge(depth) - p * depth]
}

/** Position of the point directly below the ankle, relative to the ground. */
function soleAt(
  p: number,
  span: number,
  effort: number,
  toe: number,
  length: number,
  clearance: number,
  depth: number,
): Target {
  const lane = clamp(Math.abs(depth) / LANE_SPAN)
  const roll = (0.34 - 0.15 * lane) * effort
  const front = frontEdge(depth)
  const rear = front - STANCE * depth
  const push = (pitch: number): Target => [toe * (1 - Math.cos(pitch)), -toe * Math.sin(pitch), pitch]
  if (p <= STANCE) {
    const [x, y, a] = push(roll * smooth((p - 0.25) / (STANCE - 0.25)))
    return [(LAND - p) * span + x, y + front - p * depth, a]
  }
  const [x, y] = push(roll)
  const height = (0.25 + effort * 0.75) * (1 - 0.43 * lane)
  const swingEffort = effort * (1 - 0.52 * lane)
  const swing = (span / STRIDE) * (length / 111)
  const lift = clearance - length * 0.55
  // Lift the heel behind the knee, swing through under the hip, then extend
  // and retract before contact. The toe stays on the ground during roll-off.
  const keys: [number, number, number, number, number, number, number][] = [
    [STANCE, (LAND - STANCE) * span + x, y + rear, roll, -span, -depth, 0],
    [
      0.46,
      -107 * swing,
      -(lift + 10) * height + 0.54 * rear,
      0.93 * swingEffort,
      -0.49 * span,
      -170 * height - 1.5 * rear,
      6.5 * swingEffort,
    ],
    [0.58, -85 * swing, -64 * height, 1.41 * swingEffort, 1.6 * span, 0, -0.5 * swingEffort],
    [0.77, 31 * swing, -43 * height, 0.5 * swingEffort, 1.94 * span, 48 * height, -6.4 * swingEffort],
    [0.897, 92 * swing, -lift * height + 0.33 * front, -0.25 * swingEffort, 0, 138 * height + front * 4, 0],
    [1, LAND * span, front, 0, -span, -depth, 0],
  ]
  const i = keys.findIndex((k) => k[0] >= p)
  const a = keys[i - 1],
    b = keys[i],
    dt = b[0] - a[0]
  const component = (j: number) => hermite(a[j], b[j], a[j + 3], b[j + 3], (p - a[0]) / dt, dt)
  return [component(1), component(2), component(3)]
}

export function skeleton(rig: Rig, stride: Stride): Joint[] {
  const { phase, span, weight, effort, depth = 0, lead = 1, turn = 0 } = stride
  const cycle = TAU * phase
  const run = effort * weight
  const rise = 0.5 + 0.5 * Math.cos(2 * cycle + 0.95)
  const hipX = Math.sin(cycle) * 1.6 * run
  const lane = Math.abs(depth) / LANE_SPAN
  const hipY =
    -rig.height - blend(rig.guard.rise, (5 + 3 * effort) * rise + 6 * (1 - effort) - lane * 10, weight)
  const tilt = blend(
    rig.guard.lean * deg,
    -0.3 * (1 - effort) + (0.017 * Math.sin(cycle - 0.52) - 0.19 * lane) * effort,
    weight,
  )
  const lean = blend(tilt, -0.55, turn)
  const result: Joint[] = []
  function add(cut: Cut, x: number, y: number, angle: number, far = false, scale = 1) {
    result.push({ cut, x, y, angle, far, scale })
  }
  const layers: Joint[] = []
  const reach = weight * (1 - 0.57 * turn)
  const transition = Math.sin(Math.PI * reach)
  function upper(behind: boolean) {
    for (const [index, layer] of rig.layers.entries()) {
      if (!!layer.behind !== behind) continue
      const parent = layer.parent === undefined ? undefined : layers[layer.parent]
      const origin = parent?.angle ?? lean
      const [dx, dy] = vec(...layer.at, origin)
      const t = cycle - TAU * (layer.delay ?? 0)
      const rotation = (layer.swing ?? 0) * Math.cos(t) + (layer.flutter ?? 0) * Math.sin(t * 2)
      const rest = (layer.angle ?? 0) + (layer.guard ?? 0) * (1 - reach) + (layer.lift ?? 0) * transition
      add(
        layer,
        (parent?.x ?? hipX) + dx,
        (parent?.y ?? hipY) + dy,
        origin - lean * (layer.stabilize ?? 0) + deg * (rest + rotation * (0.38 * weight + 0.62 * run)),
      )
      layers[index] = result[result.length - 1]
    }
  }
  const { thigh, shin, foot } = rig
  const a = distance(thigh.pivot, thigh.end),
    b = distance(shin.pivot, shin.end)
  const toe = distance(foot.sole, foot.toe)
  function leg(far: boolean) {
    const p = (phase + (far ? 0.5 : 0)) % 1
    const [sx, sy, tilt] = soleAt(
      p,
      span,
      effort,
      toe,
      a + b,
      rig.height + 8 - distance(foot.sole, foot.pivot),
      depth,
    )
    const pitch = tilt * weight - angle(foot.sole, foot.toe)
    // Blend the point touching the ground, then recover the ankle. Blending
    // ankle positions directly lets the toe sink during a rolling stop.
    const [fx, fy] = vec(foot.toe[0] - foot.pivot[0], foot.toe[1] - foot.pivot[1], pitch)
    const lateral = lateralOffset(depth, far)
    const pin = stride.pin?.far === far ? stride.pin : undefined
    // Let go with zero relative velocity on either side of stance. A
    // fixed per-tick decay would jerk the boot backwards at slow speeds.
    const hold = pin ? 1 - smooth(Math.min(p - STANCE, 1 - p) / (0.5 - STANCE)) : 0
    const tx = blend(guardX(rig.guard, far, lead) + toe, sx + lateral + toe * Math.cos(tilt), weight)
    const ax = tx - fx + (pin?.x ?? 0) * hold
    const ay = (sy + toe * Math.sin(tilt)) * weight - fy + (pin?.y ?? 0) * hold
    const dx = ax - hipX,
      dy = ay - hipY,
      reach = Math.hypot(dx, dy)
    const stretch = 1 + 0.023 * Math.log1p(Math.exp((reach / ((a + b) * 0.992) - 1) / 0.023))
    const d = reach / stretch
    // Two rigid segments. Choose the forward-facing solution of the two
    // circles, including on mirrored and backwards steps.
    const flex = Math.acos(clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1))
    const thighAngle = Math.atan2(dy, dx) - flex
    const kx = hipX + Math.cos(thighAngle) * a * stretch
    const ky = hipY + Math.sin(thighAngle) * a * stretch
    const segment = (piece: Segment, x: number, y: number, rad: number) =>
      add(piece, x, y, rad - angle(piece.pivot, piece.end), far, stretch)
    add(foot, ax, ay, pitch, far)
    segment(shin, kx, ky, Math.atan2(ay - ky, ax - kx))
    segment(thigh, hipX, hipY, thighAngle)
  }
  upper(true)
  leg(true)
  leg(false)
  upper(false)
  return result
}
