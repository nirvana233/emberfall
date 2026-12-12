import assert from 'node:assert/strict'
import test from 'node:test'
import sharp from 'sharp'
import atlas from '../public/art/tide/tide.json'
import pivots from '../tools/tide/pivots.json'
import { tidePose } from '../src/art/tide'
import { Combat, FOE_INFO, type FoeAttack, type FoeKind, type FoeMotion } from '../src/combat'
import { ATTACKS, windup } from '../src/combat/foes'

type Frame = keyof typeof atlas.frames
type BodyMotion = Exclude<FoeMotion, 'windup' | 'attack'>
type Strike = [offset: number, frame: Frame]

// One entry per strike event, including simultaneous left and right ice ridges.
const hits: Record<FoeAttack, { kind: FoeKind; normal: Strike[]; extra?: Strike[] }> = {
  slash: {
    kind: 'grunt',
    normal: [
      [0, 'cutlass4'],
      [13, 'snap3'],
    ],
  },
  bolt: {
    kind: 'caster',
    normal: [
      [0, 'pulse4'],
      [10, 'pulse4'],
    ],
  },
  smash: {
    kind: 'brute',
    normal: [
      [0, 'anchor4'],
      [16, 'anchor5'],
    ],
  },
  cleave: { kind: 'boss', normal: [[0, 'rake4']], extra: [[16, 'tail4']] },
  charge: {
    kind: 'boss',
    normal: [
      [0, 'rush2'],
      [21, 'rush5'],
    ],
  },
  quake: {
    kind: 'boss',
    normal: [
      [0, 'crush4'],
      [12, 'crush5'],
      [12, 'crush5'],
    ],
    extra: [
      [25, 'crush0'],
      [25, 'crush0'],
    ],
  },
  barrage: {
    kind: 'boss',
    normal: [
      [0, 'blizzard4'],
      [15, 'blizzard4'],
    ],
  },
}

test('tide has complete isolated sprites, matching pivots and level swimming poses', async () => {
  const {
    data,
    info: { width, height },
  } = await sharp('public/art/tide/' + atlas.meta.image)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  assert.deepEqual(atlas.meta.size, { w: width, h: height })
  assert.deepEqual(Object.keys(atlas.frames).sort(), Object.keys(pivots.frames).sort())
  const occupied = new Uint8Array(width * height)
  for (const name of Object.keys(atlas.frames) as Frame[]) {
    const {
      frame: { x, y, w, h },
      pivot,
    } = atlas.frames[name]
    assert.deepEqual([pivot.x, pivot.y], pivots.frames[name], name)
    assert.ok(pivot.x > 0.2 && pivot.x < 0.85 && pivot.y >= 0.8 && pivot.y < 1.65, name)
    assert.ok(x >= 2 && y >= 2 && x + w + 2 <= width && y + h + 2 <= height, name + ' clipped')
    let count = 0
    let sumY = 0
    for (let row = y - 2; row < y + h + 2; row++) {
      for (let col = x - 2; col < x + w + 2; col++) {
        const index = row * width + col
        const alpha = data[index * 4 + 3]
        if (row < y || row >= y + h || col < x || col >= x + w) {
          if (alpha > 4) assert.fail(name + ' missing transparent border')
          continue
        }
        if (occupied[index]) assert.fail(name + ' overlaps another frame')
        occupied[index] = 1
        if (alpha >= 128) {
          count++
          sumY += row - y
        }
      }
    }
    assert.ok(count * pivots.scale ** 2 > 7000, name + ' incomplete sprite')
    if (name.startsWith('glide')) {
      // The jellyfish stretches flat in mid-stroke. Its mass should stay
      // level above the shadow even as the drawing's height nearly halves.
      const elevation = (pivot.y * h - sumY / count) * pivots.scale
      assert.ok(Math.abs(elevation - 100) < 6, name + ' swim height')
    }
  }
})

test('tide motion tracks reach every frame at combat speed and use the correct ground anchors', () => {
  const used = new Set<Frame>()
  const durations: Record<BodyMotion, number> = { idle: 75, move: 34, hurt: 12, air: 30, down: 20, dead: 40 }
  function check(
    kind: FoeKind,
    motion: FoeMotion,
    duration: number,
    attack: FoeAttack | null = null,
    phase2 = false,
  ) {
    const frames = new Set<Frame>()
    for (let t = 0; t < duration; t++) {
      const pose = tidePose(kind, motion, t / (duration - 1), t, attack, phase2)
      const { frame, pivot } = atlas.frames[pose.frame]
      assert.equal(pose.key, 'tide')
      assert.equal(pose.scale, pivots.scale)
      assert.equal(pose.originX, pivot.x)
      const hover = kind === 'caster' && (motion === 'idle' || motion === 'move')
      assert.ok(Math.abs(pose.originY - pivot.y) <= (hover ? 0.03 : 0), pose.frame)
      if (motion === 'idle') {
        const height = pose.originY * frame.h * pose.scale
        assert.ok(Math.abs(height - FOE_INFO[kind].height) <= 14, pose.frame + ' idle size')
      }
      frames.add(pose.frame)
      used.add(pose.frame)
    }
    assert.ok(frames.size >= 2, kind + ' ' + motion + ' is static')
    if (motion === 'move') assert.equal(frames.size, 6)
    if (attack === 'cleave') assert.equal(frames.has('tail4'), phase2 && motion === 'attack')
  }
  for (const kind of Object.keys(FOE_INFO) as FoeKind[]) {
    for (const motion of Object.keys(durations) as BodyMotion[]) check(kind, motion, durations[motion])
  }
  for (const move of Object.keys(hits) as FoeAttack[]) {
    const { kind } = hits[move]
    const spec = ATTACKS[move]
    for (const phase2 of kind === 'boss' ? [false, true] : [false]) {
      check(kind, 'windup', spec.warning - spec.active - (phase2 ? 8 : 0), move, phase2)
      check(kind, 'attack', spec.duration, move, phase2)
    }
  }
  assert.deepEqual([...used].sort(), Object.keys(atlas.frames).sort())
})

test('sea combat strike events match the rendered contacts, second volleys and delayed impacts', () => {
  for (const move of Object.keys(hits) as FoeAttack[]) {
    const { kind, normal, extra = [] } = hits[move]
    for (const phase2 of kind === 'boss' ? [false, true] : [false]) {
      const room = new Combat({ realm: 'sea', x: 810, y: 571 })
      room.spawn(kind, 964, 571)
      const foe = room.foes[0]
      foe.phase = phase2 ? 2 : 1
      let id = 100
      windup(foe, move, room.hero, room, () => ++id)
      const actual: Strike[] = []
      for (let tick = 0; tick < 150 && foe.attack; tick++) {
        for (const event of room.step()) {
          if (event.type !== 'strike' || event.id !== foe.id) continue
          const pose = tidePose(kind, foe.motion, foe.progress, room.tick, foe.attack, foe.phase === 2)
          actual.push([foe.age - ATTACKS[move].active, pose.frame])
        }
      }
      assert.deepEqual(actual, phase2 ? [...normal, ...extra] : normal, move + ' phase ' + foe.phase)
    }
  }
})
