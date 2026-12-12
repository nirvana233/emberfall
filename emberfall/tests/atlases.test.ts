import test from 'node:test'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import { foePose } from '../src/art/foes'
import { heroPose } from '../src/art/hero'
import { ATTACKS } from '../src/combat/foes'
import { FOE_INFO, HERO_MOTIONS } from '../src/combat/data'
import { MOVES, type Move } from '../src/combat/moves'
import type { FoeAttack, FoeKind, FoeMotion, HeroMotion } from '../src/combat/types'
import foes from '../public/art/foes/foes.json'
import hero from '../public/art/hero/hero.json'
import foePivots from '../tools/foes/pivots.json'
import heroPivots from '../tools/hero/pivots.json'

for (const [key, atlas, pivots] of [
  ['foes', foes, foePivots],
  ['hero', hero, heroPivots],
] as const) {
  test(key + ' atlas has complete drawings, matching pivots and transparent gutters', async () => {
    const {
      data,
      info: { width, height },
    } = await sharp('public/art/' + key + '/' + atlas.meta.image)
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true })
    assert.deepEqual(atlas.meta.size, { w: width, h: height })
    assert.deepEqual(Object.keys(atlas.frames).sort(), Object.keys(pivots.frames).sort())
    const anchors: Record<string, number[]> = pivots.frames
    const packed = new Uint8Array(width * height)
    for (const [name, { frame, pivot }] of Object.entries(atlas.frames)) {
      const { x, y, w, h } = frame
      assert.ok(x >= 1 && y >= 1 && x + w < width && y + h < height, name + ' clipped')
      let opaque = 0
      for (let row = y - 1; row <= y + h; row++) {
        for (let col = x - 1; col <= x + w; col++) {
          const index = row * width + col
          const alpha = data[index * 4 + 3]
          if (col < x || row < y || col >= x + w || row >= y + h) {
            // Indexed PNG dithering can leave alpha near 1% in transparent pixels.
            if (alpha > 4) assert.fail(name + ' needs a transparent margin')
          } else {
            if (packed[index]) assert.fail(name + ' overlaps another sprite')
            packed[index] = 1
            if (alpha >= 128) opaque++
          }
        }
      }
      assert.ok(opaque * pivots.scale ** 2 > (key === 'hero' ? 8000 : 5000), name + ' missing art')
      assert.deepEqual([pivot.x, pivot.y], anchors[name])
      assert.ok(pivot.x > 0.2 && pivot.x < 0.85 && pivot.y >= 0.8 && pivot.y < 1.48, name + ' pivot off')
    }
  })
}

test('every hero drawing is reachable and sword contact poses align with damage ticks', () => {
  const used = new Set<string>()
  for (const k of Object.keys(HERO_MOTIONS) as HeroMotion[]) {
    const duration = HERO_MOTIONS[k]
    const keys = new Set<string>()
    for (let t = 0; t < duration; t++) {
      const pose = heroPose(k, t / (duration - 1), t)
      const { pivot } = hero.frames[pose.frame]
      assert.equal(pose.originX, pivot.x)
      assert.equal(pose.originY, pivot.y)
      keys.add(pose.frame)
      used.add(pose.frame)
    }
    assert.ok(keys.size >= 2, k + ' needs animation')
  }
  assert.deepEqual(
    Object.keys(hero.frames).filter((k) => !used.has(k)),
    [],
  )
  const contact: Record<Move, string[]> = {
    slash1: ['slashdown3'],
    slash2: ['sweep3'],
    slash3: ['upper2'],
    aerial: ['meteor4'],
    rise: ['upper2'],
    rush: ['dash4', 'dash4', 'dash5'],
    slam: ['meteor5'],
    wave: ['channel4'],
    spin: ['spin1', 'spin4', 'spin1', 'spin4', 'spin1', 'spin4'],
    ultimate: [
      'sweep3',
      'spin3',
      'slashdown3',
      'upper2',
      'slashdown3',
      'sweep3',
      'spin4',
      'channel4',
      'finisher3',
    ],
  }
  for (const m of Object.keys(contact) as Move[]) {
    const frames = MOVES[m].frames.map((t) => heroPose(m, t / (HERO_MOTIONS[m] - 1), t).frame)
    assert.deepEqual(frames, contact[m], m + ' active poses')
  }
})

test('all foe poses are reachable and telegraphs resolve into the correct strikes', () => {
  const active: Record<FoeAttack, [FoeKind, string]> = {
    slash: ['grunt', 'grunt8'],
    bolt: ['caster', 'caster8'],
    smash: ['brute', 'brute8'],
    cleave: ['boss', 'cleave4'],
    charge: ['boss', 'special1'],
    quake: ['boss', 'quake4'],
    barrage: ['boss', 'special5'],
  }
  const used = new Set<string>()
  function check(kind: FoeKind, motion: FoeMotion, duration: number, attack: FoeAttack | null = null) {
    const keys = new Set<string>()
    for (let tick = 0; tick < duration; tick++) {
      const pose = foePose(kind, motion, tick / (duration - 1), tick, attack)
      const frame = foes.frames[pose.frame]
      keys.add(pose.frame)
      used.add(pose.frame)
      assert.equal(frame.pivot.x, pose.originX)
      if (motion === 'idle') {
        const top = pose.originY * frame.frame.h * pose.scale
        assert.ok(Math.abs(top - FOE_INFO[kind].height) <= 14, pose.frame + ' size')
      }
      if (motion === 'attack' && attack && tick === ATTACKS[attack].active) {
        assert.equal(pose.frame, active[attack][1])
      }
    }
    assert.ok(keys.size >= 2, kind + ' ' + motion + ' needs animation')
    if (motion === 'move') assert.equal(keys.size, 6)
  }
  for (const kind of Object.keys(FOE_INFO) as FoeKind[]) {
    check(kind, 'idle', 75)
    check(kind, 'move', 34)
    check(kind, 'hurt', 12)
    check(kind, 'air', 30)
    check(kind, 'down', 20)
    check(kind, 'dead', 40)
  }
  for (const attack of Object.keys(active) as FoeAttack[]) {
    const [kind] = active[attack]
    const spec = ATTACKS[attack]
    check(kind, 'windup', spec.warning - spec.active, attack)
    check(kind, 'attack', spec.duration, attack)
  }
  assert.deepEqual(
    Object.keys(foes.frames).filter((key) => !used.has(key)),
    [],
  )
})
