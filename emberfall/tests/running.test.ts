import assert from 'node:assert/strict'
import test from 'node:test'
import { Combat, type Hero, type HeroStyle } from '../src/combat'
import { Session } from '../src/game/session'
import { MatchLink } from '../src/party/link'
import { packInput } from '../src/party/trial'
import { Profile } from '../src/progression/profile'
import { Gait } from '../src/art/run/gait'
import { pack } from '../src/art/run/sheet'
import { DENSITY, STANCE, STRIDE, fullStride, skeleton } from '../src/art/run/kinematics'
import type { Point, Joint, Rig } from '../src/art/run/rig'
import { wind } from '../src/art/run/wind'
import { frost } from '../src/art/run/frost'
import { thunder } from '../src/art/run/thunder'
import { astral } from '../src/art/run/astral'
import sword from '../public/art/hero/hero.json'
import ice from '../public/art/frost/frost.json'
import storm from '../public/art/thunder/thunder.json'
import stars from '../public/art/astral/astral.json'

const rigs: Record<HeroStyle, Rig> = { wind, frost, thunder, astral }
const atlases = { wind: sword, frost: ice, thunder: storm, astral: stars }

function project({ x, y, cut, scale, angle }: Joint, p: Point): Point {
  const dx = (p[0] - cut.pivot[0]) * scale,
    dy = (p[1] - cut.pivot[1]) * scale
  return [x + Math.cos(angle) * dx - Math.sin(angle) * dy, y + Math.sin(angle) * dx + Math.cos(angle) * dy]
}

function setup(style: HeroStyle = 'wind') {
  const room = new Combat({ style, x: 2500, y: 1900, width: 5000, minY: 0, maxY: 4000 })
  const h = room.hero
  const gait = new Gait(h, room.tick, rigs[style])
  const step = (x: number, y = 0, ratio = 1) => {
    room.step({ x, y })
    return gait.advance(h, room.tick, ratio)
  }
  return { room, h, gait, step }
}

test('running joints have a source, a stable layer order and anchored ankles throughout a stride', () => {
  for (const style of Object.keys(rigs) as HeroStyle[]) {
    const r = rigs[style]
    const parts = [...r.layers, r.thigh, r.shin, r.foot]
    for (const part of parts) {
      assert.ok(part.frame in atlases[style].frames, style + ' missing ' + part.frame)
      assert.ok(part.clip.startsWith('M') && part.clip.endsWith('Z'))
    }
    r.layers.forEach((layer, i) => {
      if (layer.parent === undefined) return
      assert.ok(layer.parent < i)
      if (layer.behind) assert.ok(r.layers[layer.parent].behind)
    })
    let lastY = 0
    for (let i = 0; i <= 60; i++) {
      const phase = (i % 60) / 60,
        joints = skeleton(r, fullStride(phase))
      assert.equal(joints.length, r.layers.length + 6)
      for (const j of joints) {
        assert.ok(Number.isFinite(j.x + j.y + j.angle))
        assert.ok(j.scale >= 1 && j.scale < 1.04, style + ' overextended at ' + phase)
      }
      for (const far of [false, true]) {
        const part = (cut: Joint['cut']) => joints.find((j) => j.far === far && j.cut === cut)!
        const ankle = part(r.foot),
          knee = part(r.shin),
          hip = part(r.thigh)
        const [ax, ay] = project(knee, r.shin.end),
          [kx, ky] = project(hip, r.thigh.end)
        assert.ok(Math.hypot(ax - ankle.x, ay - ankle.y) < 1e-6)
        assert.ok(Math.hypot(kx - knee.x, ky - knee.y) < 1e-6)
        const toe = project(ankle, r.foot.toe)[1]
        assert.ok(toe < 0.001, style + ' toe under floor at ' + phase)
        if ((phase + (far ? 0.5 : 0)) % 1 <= STANCE) assert.ok(Math.abs(toe) < 0.001)
        if (!far) {
          if (i) assert.ok(Math.abs(lastY - hip.y) < 0.9, 'a sudden hip jump')
          lastY = hip.y
        }
      }
    }
  }
})

test('grounded boots stay on one spot across equipment speeds, mirroring, lanes and viewport scales', () => {
  for (const style of Object.keys(rigs) as HeroStyle[]) {
    for (const [x, y, ratio, speed] of [
      [1, 0, 1, 1],
      [-1, 0, 1.26, 1.195],
      [0.3, 0, 0.94, 1],
      [0, 1, 1, 1],
      [-0.8, -0.6, 1.12, 1],
    ]) {
      const { step, gait, h, room } = setup(style)
      room.setStats({ speed })
      const rig = rigs[style]
      let previous: Point | undefined
      let contacts = 0,
        samples = 0
      for (let i = 0; i < 136; i++) {
        const stepEvent = step(x, y, ratio)
        const phase = gait.phase % 0.5
        if (stepEvent) {
          contacts++
          assert.ok(phase < 0.08)
        }
        if (phase > STANCE || i < 6) {
          previous = undefined
          continue
        }
        const ankle = skeleton(rig, gait).find((j) => j.cut === rig.foot && j.far === gait.phase >= 0.5)!
        const [ax, ay] = project(ankle, rig.foot.toe)
        const current: Point = [h.x + (ax * gait.facing * ratio) / DENSITY, h.y + ay / (DENSITY * ratio)]
        if (previous) {
          assert.ok(
            Math.hypot(previous[0] - current[0], previous[1] - current[1]) < 0.001,
            style + ' support drift',
          )
          samples++
        }
        previous = current
      }
      assert.ok(contacts >= 3 && samples >= 50)
    }
  }
})

test('cadence follows travel, hit stop and walls hold the clock, combat always takes priority', () => {
  const { room, h, gait, step } = setup()
  const start = h.x
  for (let i = 0; i < 20; i++) step(1)
  assert.ok(Math.abs(gait.phase - ((h.x - start) * DENSITY) / STRIDE) < 1e-6)
  const phase = gait.phase
  room.hitstop = 6
  for (let i = 0; i < 6; i++) assert.equal(step(1), undefined)
  assert.equal(gait.phase, phase)
  room.step({ attack: true })
  assert.equal(gait.advance(h, room.tick, 1), undefined)
  assert.equal(h.motion, 'slash1')
  assert.equal(gait.weight, 0)
  const wall = new Combat({ width: 700, x: 625 })
  const stopped = new Gait(wall.hero, 0, wind)
  for (let i = 0; i < 75; i++) {
    wall.step({ x: 1 })
    const contact = stopped.advance(wall.hero, wall.tick, 1)
    if (i > 10) {
      assert.equal(contact, undefined)
      assert.equal(stopped.weight, 0)
    }
  }
  wall.step({ x: -1 })
  stopped.advance(wall.hero, wall.tick, 1)
  assert.ok(stopped.weight > 0)
  assert.equal(stopped.facing, -1)
})

test('backsteps keep facing the opponent and turns settle without latching the previous stride', () => {
  const h: Pick<Hero, 'x' | 'y' | 'z' | 'dir' | 'motion'> = { x: 600, y: 540, z: 0, dir: 1, motion: 'run' }
  const gait = new Gait(h, 0, wind)
  let prev = STANCE
  for (let i = 1; i <= 20; i++) {
    h.x -= 7.25
    gait.advance(h, i, 1)
    assert.equal(gait.facing, 1)
    assert.ok((prev - gait.phase + 1) % 1 < 0.06)
    prev = gait.phase
  }
  h.dir = -1
  for (let i = 21; i <= 30; i++) {
    h.x -= 7.25
    gait.advance(h, i, 1)
  }
  assert.equal(gait.facing, -1)
  assert.equal(gait.turn, 0)
  h.motion = 'idle'
  for (let i = 31; i <= 36; i++) assert.equal(gait.advance(h, i, 1), undefined)
  assert.equal(gait.weight, 0)
  h.motion = 'run'
  h.x += 7.25
  h.dir = 1
  gait.advance(h, 37, 1)
  assert.ok(gait.phase < 0.04 && gait.weight < 0.25)
})

test('releasing after a one- or two-tick turn completes the pivot before guard', () => {
  for (const taps of [1, 2]) {
    const { gait, h, step } = setup()
    for (let i = 0; i < 24; i++) step(1)
    for (let i = 0; i < taps; i++) step(-1)
    assert.equal(h.dir, -1)
    for (let i = 0; i < 3; i++) assert.equal(step(0), undefined)
    assert.ok(gait.weight > 0)
    assert.equal(gait.facing, h.dir)
    for (let i = 0; i < 3; i++) step(0)
    assert.equal(gait.weight, 0)
    assert.equal(gait.turn, 0)
  }
})

test('a nearly vertical stick with horizontal noise never alternates between forward and reverse', () => {
  const { gait, step } = setup()
  const footfalls: number[] = []
  let previous = 0
  for (let tick = 1; tick <= 100; tick++) {
    if (step(tick % 2 ? 0.01 : -0.01, 1)) footfalls.push(tick)
    assert.ok(gait.depth > 160)
    assert.ok((gait.phase - previous + 1) % 1 < 0.05)
    previous = gait.phase
  }
  assert.ok(footfalls.length >= 6)
  for (let i = 1; i < footfalls.length; i++) assert.ok(footfalls[i] - footfalls[i - 1] <= 15)
})

test('cached cutouts have valid masks, enough separation and correct pivots after packing', () => {
  for (const style of Object.keys(rigs) as HeroStyle[]) {
    const rig = rigs[style]
    const frames: Record<string, { frame: { w: number; h: number } }> = atlases[style].frames
    const joints = skeleton(rig, fullStride(0))
    const { width, height, cells } = pack(joints)
    assert.ok(width * height < 512 * 512)
    assert.equal(cells.length, joints.length)
    for (const [i, c] of cells.entries()) {
      assert.equal(c.cut, joints[c.index].cut)
      const { w, h } = frames[c.cut.frame].frame
      assert.ok(c.left >= 0 && c.top >= 0 && c.left + c.width <= w && c.top + c.height <= h)
      const [px, py] = c.cut.pivot
      assert.ok(px >= 0 && px < w && py >= 0 && py < h)
      assert.match(c.cut.clip, /^[MLQCZHV0-9 .,\-]+$/)
      assert.ok(
        c.x >= 2 &&
          c.y >= 2 &&
          c.width > 0 &&
          c.height > 0 &&
          c.x + c.width < width &&
          c.y + c.height < height,
      )
      for (const b of cells.slice(0, i)) {
        assert.ok(
          c.x + c.width + 2 <= b.x ||
            b.x + b.width + 2 <= c.x ||
            c.y + c.height + 2 <= b.y ||
            b.y + b.height + 2 <= c.y,
        )
      }
    }
  }
})

test('network catch-up samples the entire path, even when the final displacement is zero', () => {
  for (const duel of [false, true]) {
    for (const stop of [false, true]) {
      // Replay the same frames through MatchLink, once separately and once
      // with 12 at a time. No socket or wall clock is involved.
      function replay(batch: boolean) {
        const frames: { index: number; a: number; b: number }[] = []
        const link: MatchLink = Object.assign(Object.create(MatchLink.prototype), { frames, completed: true })
        const s = new Session(new Profile())
        if (duel) {
          assert.ok(s.startDuel({ mode: 'online', style: 'thunder', opponent: 'wind', link, seed: 13 }))
        } else assert.ok(s.startTrial('online', 'thunder', 13, 0, link, 'wind'))
        const game = (s.duel ?? s.trial)!
        const gait = new Gait(s.player, s.combat.tick, thunder)
        const sample = () => gait.advance(s.player, s.combat.tick, 1)
        const play = () => s.step({}, {}, sample)
        const push = (x: number) =>
          frames.push({ index: game.frame + frames.length, a: packInput({ x }), b: 0 })
        for (let i = 0; i < game.delay; i++) {
          push(0)
          play()
        }
        assert.equal(game.phase, 'combat')
        for (let i = 0; i < 24; i++) {
          push(1)
          play()
        }
        const before = s.player.x
        for (let i = 0; i < 12; i++) {
          push(stop ? (i < 11 ? 1 : 0) : i < 6 ? 1 : -1)
          if (!batch) play()
        }
        if (batch) {
          push(0)
          push(0)
          play()
          assert.equal(frames.length, 2)
        }
        assert.equal(gait.weight, stop ? 5 / 6 : 1)
        if (!stop && !duel) assert.ok(Math.abs(s.player.x - before) < 1e-5)
        return { gait, checksum: game.checksum() }
      }
      assert.deepEqual(replay(true), replay(false))
    }
  }
})

test('the first foot plants through acceleration and the rolling toe stays level on a stop', () => {
  for (const style of Object.keys(rigs) as HeroStyle[]) {
    const rig = rigs[style]
    const { step, h, gait } = setup(style)
    let planted: Point | undefined
    let contacts = 0
    for (let i = 1; i <= 240; i++) {
      if (step(0.66 + 0.32 * Math.sin(0.12 * i))) contacts++
      if (gait.phase % 0.5 > STANCE) {
        planted = undefined
        continue
      }
      const foot = skeleton(rig, gait).find((j) => j.cut === rig.foot && j.far === gait.phase >= 0.5)!
      const [x, y] = project(foot, rig.foot.toe)
      const toe: Point = [h.x + x / DENSITY, h.y + y / DENSITY]
      if (planted) assert.ok(Math.hypot(toe[0] - planted[0], toe[1] - planted[1]) < 0.001)
      planted = toe
    }
    assert.ok(contacts > 8)
    const stop = setup(style)
    for (let i = 0; i < 20 && stop.gait.phase < 0.32; i++) stop.step(1)
    assert.ok(stop.gait.phase > 0.32 && stop.gait.phase < STANCE)
    for (let i = 0; i < 5; i++) {
      stop.step(0)
      const planted = skeleton(rig, stop.gait).find((j) => j.cut === rig.foot && !j.far)!
      assert.ok(Math.abs(project(planted, rig.foot.toe)[1]) < 0.001)
    }
  }
})

test('blade tips stay clear of the floor during starts, diagonal runs and pivots', () => {
  for (const [rig, layer, tip] of [
    [wind, 7, [1, 159]],
    [frost, 11, [0.5, 150]],
  ] as const) {
    for (const [span, depth] of [
      [STRIDE, 0],
      [210, 165],
      [0, 176],
      [135, -192],
    ]) {
      for (let i = 0; i < 24; i++) {
        for (let w = 1; w <= 6; w++) {
          for (const turn of [0, 1 / 3, 2 / 3, 0.75, 1]) {
            const pose = skeleton(rig, { phase: i / 24, span, depth, weight: w / 6, effort: 1, turn })
            const blade = pose.find((j) => j.cut === rig.layers[layer])!
            assert.ok(project(blade, tip)[1] < -2)
          }
        }
      }
    }
  }
})
