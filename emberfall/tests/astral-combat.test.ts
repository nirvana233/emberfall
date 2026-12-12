import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  ASTRAL,
  ASTRAL_MUZZLES,
  ASTRAL_SKILLS,
  Combat,
  HERO_MOTIONS,
  skillsFor,
  type CombatEvent,
  type CombatOptions,
  type Hero,
  type Input,
  type Skill,
} from '../src/combat'
import { MODES, STAGES, TIDE_STAGES } from '../src/game/content'
import { Session } from '../src/game/session'
import { companion, packInput, Trial, TRIAL_DURATION } from '../src/party/trial'
import { Profile } from '../src/progression/profile'
import { play } from './helpers/player'

const room = (options: CombatOptions = {}) =>
  new Combat({ x: 480, y: 594, seed: 23, style: 'astral', ...options })
const hits = (events: CombatEvent[]) =>
  events.filter((e) => e.type === 'hit').filter((e) => e.kind !== 'hero')
function playFor(c: Combat, count: number, input: Partial<Input> = {}, partner: Partial<Input> = {}) {
  const events: CombatEvent[] = []
  for (let i = 0; i < count; i++) events.push(...c.step(input, partner))
  return events
}

/** Freeze a real foe to isolate trajectory and targeting from its movement AI. */
function dummy(c: Combat, dx: number, dy = 0) {
  const f = c.spawn('grunt', c.hero.x + dx, c.hero.y + dy, { hp: 8000 })
  f.frozen = 320
  return f
}

test('the first shot leaves the animated hand, flies across the lane and can overlap a later cast', () => {
  const c = room()
  const f = dummy(c, 500)
  const events = playFor(c, 6, { attack: true })
  const release = events.find((e) => e.type === 'strike')
  const { x, z } = ASTRAL_MUZZLES.slash1
  assert.equal(release?.motion, 'slash1')
  assert.deepEqual(release?.focus, { x: c.hero.x + x, y: c.hero.y, z })
  assert.equal(c.projectiles[0].kind, 'star')
  assert.equal(c.projectiles[0].x, release!.focus!.x)
  assert.equal(c.projectiles[0].z, z)
  assert.equal(c.projectiles[0].progress, 0)
  playFor(c, 13, { attack: true })
  assert.equal(f.hp, f.maxHp)
  assert.deepEqual(
    c.projectiles.map((p) => p.move),
    ['slash2', 'slash1'],
  )
  assert.ok(c.projectiles[1].z < z && c.projectiles[1].x > c.projectiles[0].x)
  const landed = hits(playFor(c, 30))
  assert.deepEqual(
    landed.map((e) => e.move),
    ['slash1', 'slash2'],
  )
  assert.ok(landed.every((e) => e.sourceId === 0 && e.id === f.id))
  assert.equal(c.projectiles.length, 0)
})

test('a held attack approaches and aligns at range while deliberate retreat still fires at the selected target', () => {
  const c = room()
  const f = dummy(c, 1090, -98)
  c.step({ attack: true })
  assert.equal(c.hero.motion, 'run')
  const landed = hits(playFor(c, 174, { attack: true }))
  assert.ok(landed.length >= 4)
  assert.equal(f.x - c.hero.x, ASTRAL.standOff)
  assert.equal(f.y, c.hero.y)

  const kite = room({ x: 1000 })
  const left = dummy(kite, -383)
  dummy(kite, 212)
  const escapes = playFor(kite, 23, { x: 1, attack: true, targetId: left.id })
  assert.ok(kite.hero.x > 1070)
  assert.equal(kite.hero.dir, -1)
  assert.equal(hits(escapes)[0].id, left.id)
})

test('the release ray covers the caster’s feet and a normal shot cannot pass through a closer enemy', () => {
  const c = room()
  const back = dummy(c, 76)
  const front = dummy(c, 10)
  const landed = hits(playFor(c, 9, { attack: true, targetId: back.id }))
  assert.deepEqual(
    landed.map((e) => e.id),
    [front.id],
  )
  assert.equal(back.hp, back.maxHp)
  assert.equal(c.projectiles.length, 0)
})

test('the last frame of flight covers exactly the displayed range, with no extra hand offset', () => {
  for (const move of ['attack', 'wave'] as const) {
    const reach = move === 'wave' ? ASTRAL.waveRange : ASTRAL.range
    for (const offset of [0, 1]) {
      const c = room()
      // Fire without a target to isolate range from automatic footwork.
      playFor(c, move === 'wave' ? 10 : 6, { [move]: true })
      const target = dummy(c, reach + offset)
      const landed = hits(playFor(c, 55))
      assert.deepEqual(
        landed.map((e) => e.id),
        offset ? [] : [target.id],
      )
    }
  }
})

test('short lane changes and steep aerial shots leave no blind spot just past the hand', () => {
  for (const distance of [70, 123, 155, 195, 250, 500]) {
    const ground = room()
    dummy(ground, distance, -86)
    assert.equal(hits(playFor(ground, 46, { attack: true }))[0].move, 'slash1')
    const air = room()
    dummy(air, distance)
    playFor(air, 19, { jump: true })
    air.step({ attack: true })
    assert.equal(hits(playFor(air, 42))[0].move, 'aerial')
  }
})

test('the heavy star pierces a line, refunds once and never shortens ultimate or dash recovery', () => {
  const c = room({ mp: 12 })
  const h = c.hero
  const targets = [dummy(c, 195), dummy(c, 338), dummy(c, 478)]
  for (const k of Object.keys(h.cooldowns) as Skill[]) h.cooldowns[k] = 250
  h.dashCooldown = 250
  const landed = hits([...playFor(c, 46, { attack: true }), ...playFor(c, 42)])
  assert.deepEqual(
    landed.map((e) => e.move),
    ['slash1', 'slash2', 'slash3', 'slash3', 'slash3'],
  )
  assert.deepEqual(
    landed.slice(2).map((e) => e.id),
    targets.map((f) => f.id),
  )
  assert.equal(landed.filter((e) => e.reflux).length, 1)
  assert.ok(landed[2].reflux && landed[2].launch)
  assert.ok(Math.abs(h.mp - (12 + c.tick * 0.06 + 3 * landed.length + ASTRAL.refundMp)) < 1e-6)
  for (const [key, ticks] of Object.entries(h.cooldowns)) {
    assert.equal(ticks, 250 - c.tick - (key === 'ultimate' ? 0 : ASTRAL.refundTicks))
  }
  assert.equal(h.dashCooldown, 250 - c.tick)
  assert.ok(c.hero.motion === 'idle')
  const empty = room({ mp: 12 })
  empty.hero.cooldowns.wave = 200
  playFor(empty, 110, { attack: true })
  assert.equal(empty.hero.cooldowns.wave, 200 - empty.tick)
  // Target IDs must still fit a packed controller word after long firefights.
  playFor(empty, 900, { attack: true })
  assert.ok(dummy(empty, 400).id <= 31)
})

test('an airborne shot descends from the raised hand and the caster can land before impact', () => {
  const c = room()
  const target = dummy(c, 476)
  playFor(c, 10, { jump: true })
  const release = playFor(c, 5, { attack: true }).find((e) => e.type === 'strike')
  assert.equal(release?.motion, 'aerial')
  assert.equal(release!.focus!.z, release!.z + ASTRAL_MUZZLES.aerial.z)
  assert.ok(c.projectiles[0].vz! < 0)
  const events = playFor(c, 45)
  assert.ok(events.some((e) => e.type === 'land' && e.id === 0))
  assert.equal(hits(events)[0].id, target.id)
  assert.equal(c.hero.z, 0)
})

test('a marked pillar launches the chosen foe while a meteor keeps its original ground marker', () => {
  const c = room()
  const bystander = dummy(c, 120)
  const selected = dummy(c, 413, 32)
  const pillar = playFor(c, 8, { rise: true, targetId: selected.id })
  assert.deepEqual(
    hits(pillar).map((e) => e.id),
    [selected.id],
  )
  assert.ok(hits(pillar)[0].launch && selected.vz > 0)
  assert.equal(c.hero.z, 0)
  assert.equal(bystander.hp, bystander.maxHp)

  const meteor = room()
  const target = dummy(meteor, 512, -60)
  const start = meteor.step({ slam: true }).find((e) => e.type === 'action')
  assert.deepEqual(start?.focus, { x: target.x, y: target.y, z: 0 })
  target.y += 134
  const substitute = dummy(meteor, 492, -60)
  playFor(meteor, 12)
  assert.ok(meteor.hero.z > 100)
  const landing = playFor(meteor, 12)
  assert.deepEqual(landing.find((e) => e.type === 'strike')?.focus, start?.focus)
  assert.deepEqual(
    hits(landing).map((e) => e.id),
    [substitute.id],
  )
  assert.equal(meteor.hero.z, 0)
  assert.equal(meteor.hero.x, 480)
})

test('a blink traverses a group, a vortex draws it in and the comet pierces at long distance', () => {
  const blink = room()
  const near = dummy(blink, 78)
  const far = dummy(blink, 303)
  const impact = hits(playFor(blink, 34, { rush: true }))
  assert.equal(impact.filter((e) => e.id === near.id).length, 3)
  assert.equal(impact.filter((e) => e.id === far.id).length, 3)
  assert.ok(Math.abs(blink.hero.x - 480 - ASTRAL.rushRange) < 1e-6)

  const swirl = room({ x: 1000 })
  const foes = [swirl.spawn('grunt', 748, 591), swirl.spawn('grunt', 1252, 593)]
  const gathered = hits(playFor(swirl, 48, { spin: true }))
  assert.ok(foes.every((f) => Math.abs(f.x - swirl.hero.x) < 145))
  assert.ok(foes.every((f) => gathered.filter((e) => e.id === f.id).length === 6))

  const beam = room()
  const line = [dummy(beam, 271), dummy(beam, 541), dummy(beam, 1040)]
  const beyond = dummy(beam, 1270)
  playFor(beam, 10, { wave: true })
  assert.equal(beam.projectiles[0].kind, 'comet')
  assert.equal(beam.projectiles[0].move, 'wave')
  const swept = hits(playFor(beam, 78))
  assert.deepEqual(
    swept.map((e) => e.id),
    line.map((f) => f.id),
  )
  assert.equal(beyond.hp, beyond.maxHp)
})

test('the phoenix hovers through all nine contacts, then lands and returns control', () => {
  const c = room({ rage: 100 })
  const target = dummy(c, 688)
  const start = playFor(c, 18, { ultimate: true })
  assert.ok(c.hero.z > 70 && c.hero.invulnerable > 0)
  const events = [...start, ...playFor(c, HERO_MOTIONS.ultimate + 30)]
  assert.equal(hits(events).filter((h) => h.id === target.id).length, ASTRAL_SKILLS.ultimate.hits)
  assert.equal(events.filter((e) => e.type === 'land' && e.id === 0).length, 1)
  assert.equal(c.hero.x, 480)
  assert.equal(c.hero.z, 0)
  assert.equal(c.hero.rage, 0)
  assert.equal(c.hero.motion, 'idle')
})

/** Ranged play using the normal controller, with the common player's dodge timing. */
function cast(c: Combat, h: Hero = c.hero): Partial<Input> {
  const fallback = play(c, h)
  if (h.style !== 'astral' || !h.hp || fallback.dash) return fallback
  const score = (f: { x: number; y: number }) => Math.abs(f.x - h.x) + 1.5 * Math.abs(f.y - h.y)
  const f = c.foes.filter((f) => f.hp).sort((a, b) => score(a) - score(b))[0]
  if (!f) return {}
  const input: Partial<Input> = { attack: true, targetId: f.id }
  if (!['run', 'idle', 'jump'].includes(h.motion) && h.progress < 0.76) return input
  const distance = Math.abs(f.x - h.x)
  const can = (key: Skill) => !h.cooldowns[key] && h.mp >= skillsFor(h.style)[key].mp
  if (h.rage >= 100 && can('ultimate') && distance <= 650) input.ultimate = true
  else if (can('spin') && distance <= 260) input.spin = true
  else if (can('slam') && distance <= 520) input.slam = true
  else if (can('wave') && distance <= 960 && Math.abs(f.y - h.y) < 64) input.wave = true
  else if (can('rise') && distance <= 410) input.rise = true
  else if (can('rush') && distance <= 320) input.rush = true
  return input
}

test('Astral can finish both chapters on all difficulties without reviving, including save reloads', (t) => {
  t.mock.method(Math, 'random', () => 103 / 0x40000000)
  let data: string | null = null
  const storage = {
    getItem: () => data,
    setItem: (_key: string, value: string) => {
      data = value
    },
  }
  let session = new Session(new Profile(storage))
  assert.ok(session.changeHero('astral').ok)
  for (let mode = 0; mode < MODES.length; mode++) {
    for (const [realm, route] of [
      ['sky', STAGES],
      ['sea', TIDE_STAGES],
    ] as const) {
      assert.ok(session.start(0, mode, realm))
      assert.equal(session.combat.hero.style, 'astral')
      for (let t = 0; t < 60 * 180 && !session.finished; t++) {
        if (session.phase === 'clear') assert.ok(session.next())
        session.step(cast(session.combat))
      }
      assert.equal(session.phase, 'won', realm + ' ' + mode)
      assert.equal(
        session.run.kills,
        route.reduce((sum, stage) => sum + stage.waves.flat().length, 0),
      )
      assert.equal(session.run.revives, 0)
      assert.ok(session.run.dodges > 0 && session.run.combo >= 15)
      session = new Session(new Profile(storage))
    }
  }
})

test('an Astral player and an Astral companion independently own their shots, damage and refunds', () => {
  const game = new Trial(104, 'astral', 'astral')
  const peer = new Trial(104, 'astral', 'astral')
  let first = 0
  const returned = new Set<number>()
  for (let t = 0; t < TRIAL_DURATION + 1200 && !game.done; t++) {
    if (t % 8 === 0) {
      const h = game.combat.hero
      const hp = h.hp < h.maxHp * 0.5 && game.cooldowns[0].hp === 0
      first = packInput({ ...cast(game.combat), hp })
    }
    const second = companion(game, 1)
    const events = game.step(first, second)
    peer.step(first, second)
    assert.equal(peer.checksum(), game.checksum())
    for (const e of events) if (e.type === 'hit' && e.reflux) returned.add(e.sourceId)
  }
  assert.deepEqual(returned, new Set([0, -1]))
  assert.equal(game.phase, 'won')
  assert.equal(peer.phase, 'won')
})
