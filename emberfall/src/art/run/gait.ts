import type { Direction, Hero } from '../../combat'
import { blend, clamp } from '../../util/math'
import type { Rig } from './rig'
import { DENSITY, LAND, STANCE, STRIDE, ground, guardX, type Stride } from './kinematics'

type Travel = Pick<Hero, 'x' | 'y' | 'z' | 'dir' | 'motion'>

interface Footfall {
  x: number
  y: number
  effort: number
}

/**
 * A visual clock. Sample once per active combat step, *after* walls, arena
 * separation and couch co-op limits. Never feed any of it back to combat.
 */
export class Gait implements Stride {
  phase = 0
  span = STRIDE
  depth = 0
  effort = 1
  lead = 1
  turn = 0
  facing: Direction
  pin?: { far: boolean; x: number; y: number }
  private support?: { far: boolean; x: number; y: number }
  private x: number
  private y: number
  private tick: number
  private lastContact = -Infinity
  private transition = 0
  private backwards = false

  private guard: Rig['guard']
  constructor(h: Travel, tick: number, rig: Rig) {
    this.guard = rig.guard
    this.x = h.x
    this.y = h.y
    this.facing = h.dir
    this.tick = tick
  }

  get weight() {
    return this.transition / 6
  }

  advance(h: Travel, tick: number, ratio: number): Footfall | undefined {
    // A repeated tick may be a hit stop or a network stall. Hold that pose.
    if (this.tick === tick) return
    const ticks = Math.max(1, tick - this.tick)
    const dx = (h.x - this.x) / ratio,
      dy = (h.y - this.y) * ratio
    this.x = h.x
    this.y = h.y
    this.tick = tick
    if (h.z !== 0 || (h.motion !== 'run' && h.motion !== 'idle')) {
      this.transition = this.turn = 0
      this.support = this.pin = undefined
      this.facing = h.dir
      return
    }
    // Roll through a compact pose on a quick reversal. The input, hit tests
    // and attacks change sides instantly. Complete the pivot even when the
    // opposite key was tapped for only one tick before braking.
    const entering = !this.transition
    if (entering) this.facing = h.dir
    if (this.facing !== h.dir) {
      this.turn = Math.min(1, this.turn + ticks / 3)
      if (this.turn === 1) {
        this.facing = h.dir
        this.phase = (1 + STANCE - this.phase) % 1
        this.lead *= -1
        this.support = this.pin = undefined
      }
    } else this.turn = Math.max(0, this.turn - ticks / 4)
    const distance = Math.hypot(dx, dy)
    if (h.motion === 'idle' || distance < 0.001) {
      this.transition = Math.max(0, this.transition - ticks)
      if (!this.transition) {
        this.facing = h.dir
        this.turn = 0
      }
      this.support = undefined
      if (this.pin) {
        const fade = this.transition / (this.transition + ticks)
        this.pin.x *= fade
        this.pin.y *= fade
      }
      return
    }
    // Use a cone with hysteresis. Small horizontal stick noise during a
    // lane change must not switch the animation in and out of reverse.
    const forward = (dx * this.facing) / distance
    const backing = forward < (this.backwards && !entering ? -0.16 : -0.32)
    this.backwards = backing
    const speed = Math.hypot(dx * ratio, dy / (0.72 * ratio)) / ticks
    const pace = clamp(speed / 7.25)
    const effort = backing && this.facing === h.dir ? pace * 0.51 : pace
    const ease = entering ? 1 : 1 - 0.66 ** ticks
    this.effort = blend(this.effort, effort, ease)
    const across = Math.abs(dx) / distance
    const length = blend(132, STRIDE, this.effort) * blend(0.55, 1, across)
    this.span = blend(this.span, length * forward * (backing ? -1 : 1), ease)
    this.depth = blend(this.depth, ((length * dy) / distance) * (backing ? -1 : 1), ease)
    if (entering) {
      this.phase = backing ? STANCE : 0
      this.lead = backing ? -1 : 1
    }
    this.transition = Math.min(6, this.transition + ticks)
    const old = this.phase
    const next = old + ((distance * DENSITY) / length) * (backing ? -1 : 1)
    this.phase = next - Math.floor(next)
    if (this.weight === 1) this.lead = Math.cos((this.phase + 0.05) * 2 * Math.PI) >= 0 ? 1 : -1

    if (this.phase % 0.5 > STANCE) {
      this.support = undefined
      return
    }
    // Begin from the wider fighting stance. Hold the leading foot in place
    // until the first toe-off, without carrying that offset to later steps.
    const start = entering && !backing ? clamp(this.guard.front - LAND * STRIDE, 0, 24) * across : 0
    const { x, y } = this.plant(ratio, start)
    const mark = backing ? STANCE : 0
    if (
      Math.floor((old - mark) * 2) === Math.floor((next - mark) * 2) ||
      tick - this.lastContact < 6 ||
      this.turn
    )
      return
    this.lastContact = tick
    return { x, y, effort: this.effort }
  }

  // Keep the same world-space contact through changes of stick pressure.
  // Limit reach if a player changes lanes in the middle of a step.
  private plant(ratio: number, start: number) {
    const far = this.phase >= 0.5
    const [sx, sy] = ground(this.phase % 0.5, this.span, this.depth, far)
    const scaleX = (this.facing * ratio) / DENSITY,
      scaleY = 1 / (ratio * DENSITY)
    const base = { far, x: this.x + sx * scaleX, y: this.y + sy * scaleY }
    if (this.support?.far !== far) this.support = { ...base, x: base.x + start * scaleX }
    const x = clamp((this.support.x - base.x) / scaleX, -16, 24)
    const y = clamp((this.support.y - base.y) / scaleY, -10, 10)
    this.pin = {
      far,
      x: x + (sx - guardX(this.guard, far, this.lead)) * (1 - this.weight),
      y: y + sy * (1 - this.weight),
    }
    return this.support
  }
}
