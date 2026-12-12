import assert from 'node:assert/strict'
import test from 'node:test'
import sharp from 'sharp'
import { frostPose } from '../src/art/frost'
import { HERO_MOTIONS } from '../src/combat/data'
import { MOVES, type Move } from '../src/combat/moves'
import { progress } from '../src/combat/shared'
import type { HeroMotion } from '../src/combat/types'
import atlas from '../public/art/frost/frost.json'

type Frame = keyof typeof atlas.frames
const at = (motion: HeroMotion, age: number, tick = age) =>
  frostPose(motion, progress(age, HERO_MOTIONS[motion]), tick)

test('all Frost poses are reachable and anchored to their atlas pivots', () => {
  const used = new Set<Frame>()
  for (const motion of Object.keys(HERO_MOTIONS) as HeroMotion[]) {
    const frames = new Set<Frame>()
    for (let t = 0; t < HERO_MOTIONS[motion]; t++) {
      const pose = at(motion, t)
      assert.equal(pose.key, 'frost')
      const { pivot, frame } = atlas.frames[pose.frame]
      assert.deepEqual([pose.originX, pose.originY], [pivot.x, pivot.y], pose.frame)
      if (motion === 'idle') {
        assert.equal(pivot.y, 1, pose.frame + ' must stand on the ground')
        assert.ok(Math.abs(frame.h * pose.scale - 193) <= 6, pose.frame + ' idle height')
      }
      frames.add(pose.frame)
      used.add(pose.frame)
    }
    assert.ok(frames.size > 1, motion + ' needs animation')
  }
  assert.deepEqual([...used].sort(), Object.keys(atlas.frames).sort())
})

test('Frost contact poses begin on damage ticks and hold during hit stop', () => {
  const contacts: Record<Move, Frame[]> = {
    slash1: ['cut3'],
    slash2: ['sweep3'],
    slash3: ['lift2'],
    aerial: ['dive3'],
    rise: ['rise1'],
    rush: ['pierce1', 'pierce3', 'pierce5'],
    spin: ['twirl1', 'twirl4', 'twirl1', 'twirl4', 'twirl1', 'twirl4'],
    slam: ['plunge4'],
    wave: ['moon4'],
    ultimate: [
      'phantom0',
      'phantom1',
      'phantom2',
      'phantom3',
      'phantom4',
      'phantom5',
      'twirl1',
      'twirl4',
      'eclipse4',
    ],
  }
  for (const motion of Object.keys(MOVES) as Move[]) {
    const { frames, stop } = MOVES[motion]
    assert.deepEqual(
      frames.map((t) => at(motion, t).frame),
      contacts[motion],
      motion,
    )
    for (const t of frames) {
      const contact = at(motion, t)
      assert.notEqual(at(motion, t - 1).frame, contact.frame, motion + ' struck early')
      assert.deepEqual(at(motion, t, t + stop), contact, motion + ' advanced during hit stop')
    }
  }
})

test('Frost sprite rectangles contain artwork with a transparent margin on every side', async () => {
  const {
    data,
    info: { width, height },
  } = await sharp('public/art/frost/frost.png').ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  assert.deepEqual(atlas.meta.size, { w: width, h: height })
  const { scale } = at('idle', 0)
  const occupied = new Uint8Array(width * height)
  for (const [
    name,
    {
      frame: { x, y, w, h },
    },
  ] of Object.entries(atlas.frames)) {
    assert.ok(x > 0 && y > 0 && x + w < width && y + h < height, name + ' clipped')
    let opaque = 0
    for (let row = y - 1; row <= y + h; row++) {
      for (let col = x - 1; col <= x + w; col++) {
        const index = row * width + col
        const alpha = data[index * 4 + 3]
        if (row < y || row >= y + h || col < x || col >= x + w) {
          if (alpha > 4) assert.fail(name + ' missing transparent margin')
        } else {
          if (occupied[index]) assert.fail(name + ' overlaps another sprite')
          occupied[index] = 1
          if (alpha >= 128) opaque++
        }
      }
    }
    assert.ok(opaque * scale ** 2 > 8000, name + ' incomplete')
  }
})
