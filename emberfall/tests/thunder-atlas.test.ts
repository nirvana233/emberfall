import assert from 'node:assert/strict'
import test from 'node:test'
import sharp from 'sharp'
import { thunderPose } from '../src/art/thunder'
import { HERO_MOTIONS } from '../src/combat/data'
import { MOVES, type Move } from '../src/combat/moves'
import { progress } from '../src/combat/shared'
import type { HeroMotion } from '../src/combat/types'
import atlas from '../public/art/thunder/thunder.json'

type Drawing = keyof typeof atlas.frames
const at = (motion: HeroMotion, age: number, tick = age) =>
  thunderPose(motion, progress(age, HERO_MOTIONS[motion]), tick)

test('Thunder uses every drawing with its own pivot on the combat clock', () => {
  const all = new Set<Drawing>()
  for (const motion of Object.keys(HERO_MOTIONS) as HeroMotion[]) {
    const drawings = new Set<Drawing>()
    for (let age = 0; age < HERO_MOTIONS[motion]; age++) {
      const pose = at(motion, age)
      assert.equal(pose.key, 'thunder')
      const { pivot } = atlas.frames[pose.frame]
      assert.deepEqual([pose.originX, pose.originY], [pivot.x, pivot.y], pose.frame)
      assert.deepEqual(thunderPose(motion, NaN, age + HERO_MOTIONS[motion]), pose)
      drawings.add(pose.frame)
      all.add(pose.frame)
    }
    assert.ok(drawings.size >= 3, motion + ' has too few poses')
  }
  assert.deepEqual([...all].sort(), Object.keys(atlas.frames).sort())
})

test('Thunder punches, kicks and palms connect on the damage tick and hold through hit stop', () => {
  const strikes: Record<Move, Drawing[]> = {
    slash1: ['jab3'],
    slash2: ['cross3'],
    slash3: ['kick3'],
    aerial: ['dive3'],
    rise: ['rise2'],
    rush: ['dash4', 'cross3', 'dash5'],
    slam: ['crash4'],
    wave: ['palm4'],
    spin: ['spin1', 'spin4', 'spin1', 'spin4', 'spin1', 'spin4'],
    ultimate: ['jab3', 'cross3', 'dash5', 'rise2', 'jab3', 'cross3', 'dash4', 'palm4', 'roar3'],
  }
  for (const motion of Object.keys(MOVES) as Move[]) {
    const { frames, stop } = MOVES[motion]
    assert.deepEqual(
      frames.map((t) => at(motion, t).frame),
      strikes[motion],
      motion,
    )
    for (const t of frames) {
      const contact = at(motion, t)
      assert.notEqual(at(motion, t - 1).frame, contact.frame, motion + ' struck early')
      assert.deepEqual(at(motion, t, t + stop), contact, motion + ' advanced during hit stop')
    }
  }
})

test('Thunder sprites have clear margins and the planted boots stay fixed through breathing and spins', async () => {
  const {
    data,
    info: { width, height },
  } = await sharp('public/art/thunder/thunder.png').ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  assert.deepEqual(atlas.meta.size, { w: width, h: height })
  assert.ok(Math.max(width, height) <= 4096)
  const { scale } = at('idle', 0)
  const taken = new Uint8Array(width * height)
  for (const [
    name,
    {
      frame: { x, y, w, h },
      pivot,
    },
  ] of Object.entries(atlas.frames)) {
    assert.ok(x > 0 && y > 0 && x + w < width && y + h < height, name + ' clipped')
    let opaque = 0
    let left = Infinity
    let right = -Infinity
    for (let row = -1; row <= h; row++) {
      for (let col = -1; col <= w; col++) {
        const index = (y + row) * width + x + col
        const alpha = data[index * 4 + 3]
        if (col < 0 || row < 0 || col === w || row === h) {
          if (alpha > 4) assert.fail(name + ' bleeds into the margin')
          continue
        }
        if (taken[index]) assert.fail(name + ' overlaps another frame')
        taken[index] = 1
        if (alpha < 128) continue
        opaque++
        // Measure the actual opaque soles relative to the Phaser origin.
        if (row >= h - 4) {
          const offset = (col - pivot.x * w) * scale
          left = Math.min(left, offset)
          right = Math.max(right, offset)
        }
      }
    }
    assert.ok(opaque * scale ** 2 > 8000, name + ' incomplete')
    if (/^(idle|breathe)/.test(name)) {
      assert.equal(pivot.y, 1)
      assert.ok(Math.abs(h * scale - 202) < 5, name + ' unexpected height')
      assert.ok(Math.abs(left + 87) < 2 && Math.abs(right - 87) < 2, name + ' sliding boots')
    }
    if (/^(spin|sweep)/.test(name)) {
      assert.equal(pivot.y, 1)
      assert.ok(left <= 0 && right >= 0 && right - left < 20, name + ' off the spin axis')
    }
  }
})

test('Thunder panels fit the HUD, ultimate banner and transparent roster slot', async () => {
  for (const [key, w, h, alpha] of [
    ['portrait', 384, 384, false],
    ['cutin', 1800, 600, false],
    ['victory', 800, 1200, true],
  ] as const) {
    const { width, height, hasAlpha } = await sharp('public/art/thunder/' + key + '.webp').metadata()
    assert.deepEqual([width, height, hasAlpha], [w, h, alpha], key)
  }
})
