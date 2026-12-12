import assert from 'node:assert/strict'
import test from 'node:test'
import sharp from 'sharp'
import { astralPose } from '../src/art/astral'
import { ASTRAL_MUZZLES, HERO_MOTIONS } from '../src/combat/data'
import { MOVES, type Move } from '../src/combat/moves'
import { progress } from '../src/combat/shared'
import type { AstralShot, HeroMotion } from '../src/combat/types'
import atlas from '../public/art/astral/astral.json'

type Drawing = keyof typeof atlas.frames
const at = (motion: HeroMotion, age: number, tick = age) =>
  astralPose(motion, progress(age, HERO_MOTIONS[motion]), tick)

test('Astral plays every drawing and reads the correct pivot on both clocks', () => {
  const seen = new Set<Drawing>()
  for (const motion of Object.keys(HERO_MOTIONS) as HeroMotion[]) {
    const frames = new Set<Drawing>()
    const duration = HERO_MOTIONS[motion]
    for (let t = 0; t < duration; t++) {
      const pose = at(motion, t)
      assert.equal(pose.key, 'astral')
      const { pivot } = atlas.frames[pose.frame]
      assert.deepEqual([pose.originX, pose.originY], [pivot.x, pivot.y], pose.frame)
      assert.deepEqual(astralPose(motion, NaN, duration + t), pose)
      frames.add(pose.frame)
      seen.add(pose.frame)
    }
    assert.ok(frames.size >= 4, motion + ' lacks animation')
  }
  assert.deepEqual([...seen].sort(), Object.keys(atlas.frames).sort())
})

test('Astral releases each spell on the active tick and holds contact through hit stop', () => {
  const release: Record<Move, Drawing[]> = {
    slash1: ['spark3'],
    slash2: ['arc3'],
    slash3: ['burst3'],
    aerial: ['dive3'],
    rise: ['rise2'],
    rush: ['blink2', 'blink3', 'blink5'],
    slam: ['meteor4'],
    wave: ['beam4'],
    spin: ['vortex1', 'pulse4', 'vortex1', 'pulse4', 'vortex1', 'pulse4'],
    ultimate: ['prayer5', 'chant2', 'chant4', 'chant0', 'chant2', 'chant4', 'chant0', 'chant2', 'phoenix4'],
  }
  for (const motion of Object.keys(MOVES) as Move[]) {
    const { frames, stop } = MOVES[motion]
    assert.deepEqual(
      frames.map((t) => at(motion, t).frame),
      release[motion],
      motion,
    )
    for (const t of frames) {
      const contact = at(motion, t)
      assert.notEqual(at(motion, t - 1).frame, contact.frame, motion + ' released early')
      assert.deepEqual(at(motion, t, t + stop), contact, motion + ' advanced through hit stop')
    }
  }
})

test('Astral atlas preserves clear margins, planted soles and bare hands at projectile origins', async () => {
  const {
    data,
    info: { width, height },
  } = await sharp('public/art/astral/astral.png').ensureAlpha().raw().toBuffer({ resolveWithObject: true })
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
        const i = (y + row) * width + x + col
        const alpha = data[i * 4 + 3]
        if (col < 0 || row < 0 || col === w || row === h) {
          if (alpha > 4) assert.fail(name + ' bleeds into its margin')
          continue
        }
        if (taken[i]) assert.fail(name + ' overlaps another drawing')
        taken[i] = 1
        if (alpha < 128) continue
        opaque++
        if (row >= h - 5) {
          const offset = (col - pivot.x * w) * scale
          left = Math.min(left, offset)
          right = Math.max(right, offset)
        }
      }
    }
    assert.ok(opaque * scale ** 2 > 8500, name + ' incomplete')
    if (/^(idle|breathe)/.test(name)) {
      assert.equal(pivot.y, 1)
      assert.ok(Math.abs(h * scale - 204) < 3, name + ' wrong height')
      assert.ok(Math.abs(left + 56) < 2 && Math.abs(right - 56) < 2, name + ' shifted feet')
    }
    if (/^(vortex|pulse)/.test(name)) {
      assert.equal(pivot.y, 1)
      assert.ok(Math.abs(left + 69) < 3 && Math.abs(right - 69) < 3, name + ' shifted stance')
    }
  }

  // Check nearby skin-coloured pixels on the final quantized page. A spell
  // can start a pixel beyond a fingertip but must stay attached to the hand.
  for (const move of Object.keys(ASTRAL_MUZZLES) as AstralShot[]) {
    const origin = ASTRAL_MUZZLES[move]
    const first = MOVES[move].frames[0]
    const end = move === 'wave' ? MOVES.wave.cancel : first + 1
    for (let t = first; t < end; t++) {
      const { frame } = at(move, t)
      const {
        frame: { x, y, w, h },
        pivot,
      } = atlas.frames[frame]
      const handX = pivot.x * w + origin.x / scale
      const handY = pivot.y * h - origin.z / scale
      let near = 0
      for (let row = 0; row < h; row++) {
        for (let col = 0; col < w; col++) {
          if (Math.hypot(col - handX, row - handY) * scale > 7) continue
          const p = ((y + row) * width + x + col) * 4
          const r = data[p],
            g = data[p + 1],
            b = data[p + 2]
          if (data[p + 3] >= 180 && r >= 195 && g >= 110 && g <= r - 10 && b >= 40 && b <= g) near++
        }
      }
      assert.ok(near >= 10, frame + ' no hand at the launch point of ' + move)
    }
  }
})

test('Astral portrait, cut-in and transparent full-body illustration fit their UI slots', async () => {
  for (const [name, w, h, alpha] of [
    ['portrait', 384, 384, false],
    ['cutin', 1800, 600, false],
    ['victory', 800, 1200, true],
  ] as const) {
    const panel = sharp('public/art/astral/' + name + '.webp')
    const { width, height, hasAlpha } = await panel.metadata()
    assert.deepEqual([width, height, hasAlpha], [w, h, alpha], name)
    if (alpha) {
      const pixels = await panel.extractChannel(3).raw().toBuffer()
      for (let y = 0; y < h; y++) {
        assert.equal(pixels[y * w] + pixels[(y + 1) * w - 1], 0)
      }
      for (let x = 0; x < w; x++) {
        assert.equal(pixels[x] + pixels[(h - 1) * w + x], 0)
      }
    }
  }
})
