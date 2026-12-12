import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  Combat,
  DASH_COOLDOWN,
  FROST,
  SKILLS,
  skillsFor,
  type CombatEvent,
  type Input,
  type Skill,
} from '../src/combat'

function stepUntil(room: Combat, done: () => boolean, a: Partial<Input> = {}, b: Partial<Input> = {}) {
  const events: CombatEvent[] = []
  for (let frame = 0; frame < 600 && !done(); frame++) events.push(...room.step(a, b))
  assert.ok(done(), 'Simulation condition did not resolve within ten seconds')
  return events
}

test('each seat owns its own aim, movement, equipment, cooldowns, resources and actions', () => {
  const room = new Combat({
    x: 510,
    y: 558,
    hp: 900,
    mp: 42,
    partner: { style: 'frost', x: 270, y: 600, stats: { maxHp: 800, atk: 150 }, hp: 200, mp: 25 },
  })
  const guest = room.partner!
  assert.deepEqual(
    room.heroes.map((h) => [h.id, h.style]),
    [
      [0, 'wind'],
      [-1, 'frost'],
    ],
  )
  room.setStats({ maxHp: 1600, skills: { wave: 4 } }, -1)
  assert.equal(room.statsFor(-1).skills.wave, 4)
  assert.equal(room.stats.skills.wave, 1)
  assert.equal(guest.hp, 400)
  assert.ok(room.heal(90, 20, -1))
  assert.equal(guest.hp, 490)
  assert.equal(guest.mp, 45)
  assert.ok(!room.heal(100, 20, 8))
  assert.equal(room.hero.hp, 900)
  assert.equal(room.hero.mp, 42)

  const events = room.step({ x: 1, jump: true }, { x: -1, dash: true })
  const actions = events.flatMap((e) => (e.type === 'action' ? [[e.id, e.motion]] : []))
  assert.deepEqual(actions, [
    [0, 'jump'],
    [-1, 'dash'],
  ])
  assert.ok(room.hero.x > 510 && guest.x < 270)
  assert.ok(room.hero.z > 0 && !guest.z)
  assert.equal(guest.dashCooldown, DASH_COOLDOWN)
  assert.equal(room.hero.dashCooldown, 0)
})

test('simultaneous attacks share the combo, preserve both strike events, and never double-count a kill', () => {
  const room = new Combat({ partner: { x: 380, y: 594 } })
  room.spawn('grunt', 497, 594, { hp: 140 })
  const events = stepUntil(room, () => room.cleared, { attack: true }, { attack: true })
  const strikes = events.flatMap((e) => (e.type === 'strike' ? [e.id] : []))
  assert.deepEqual(new Set(strikes), new Set([0, -1]))
  assert.deepEqual(
    events.flatMap((e) => (e.type === 'hit' ? [e.combo] : [])),
    [1, 2],
  )
  assert.equal(events.filter((e) => e.type === 'death').length, 1)
  assert.equal(room.kills, 1)
  assert.equal(room.damageDealt, 140)
})

test('both players buffer commands through a shared hitstop and can cancel their own queue', () => {
  for (const clearGuest of [false, true]) {
    const room = new Combat({ partner: { x: 380, y: 594 } })
    room.spawn('grunt', 506, 594, { hp: 9000 })
    stepUntil(room, () => room.hitstop > 0, { attack: true }, { attack: true })
    const tick = room.tick
    room.step({ rise: true }, { spin: true })
    assert.equal(room.tick, tick)
    if (clearGuest) room.releaseInput(-1)
    const events = stepUntil(room, () => room.tick >= tick + 14)
    const casts = events.flatMap((e) => (e.type === 'action' && e.kind === 'hero' ? [e.motion] : []))
    assert.deepEqual(casts, clearGuest ? ['rise'] : ['rise', 'spin'])
  }
})

test('projectile ownership, damage and frost marks always belong to the casting seat', () => {
  const room = new Combat({
    stats: { atk: 80, crit: 0 },
    partner: { x: 387, y: 594, stats: { atk: 200, crit: 0 } },
  })
  const foe = room.spawn('grunt', 994, 594, { hp: 5000 })
  stepUntil(room, () => room.projectiles.length === 2, { wave: true }, { wave: true })
  assert.deepEqual(new Set(room.projectiles.map((p) => p.sourceId)), new Set([-1, 0]))
  const events = stepUntil(room, () => room.combo === 2)
  const hits = events.filter((e) => e.type === 'hit')
  assert.ok(hits.some((e) => e.sourceId === -1 && e.move === 'wave' && e.damage > 400))
  assert.ok(hits.some((e) => e.sourceId === 0 && e.move === 'wave' && e.damage < 230))
  assert.equal(foe.marks, 1)
  assert.equal(room.damageTaken, 0)
})

test('overlapping allies must dodge independently', () => {
  const room = new Combat({ x: 385, y: 594, partner: { x: 385, y: 594 } })
  room.spawn('grunt', 497, 594)
  stepUntil(room, () => room.telegraphs[0]?.remaining === 6)
  const events = stepUntil(room, () => room.partner!.hp < room.partner!.maxHp, { dash: true, x: -1 })
  assert.ok(events.some((e) => e.type === 'perfect' && e.id === 0))
  assert.ok(events.some((e) => e.type === 'hit' && e.id === -1))
  assert.equal(room.hero.hp, room.hero.maxHp)
  assert.equal(room.perfectDodges, 1)
})

test('a charge can hit both players exactly once along its path', () => {
  const room = new Combat({ x: 350, y: 594, partner: { x: 520, y: 594 } })
  room.spawn('boss', 730, 594)
  const events = stepUntil(room, () => room.tick > 106)
  const targets = events.flatMap((e) => (e.type === 'hit' && e.move === 'charge' ? [e.id] : []))
  assert.deepEqual(targets, [-1, 0])
})

test('one KO leaves the other player in control and enemies retarget the survivor', () => {
  const room = new Combat({ hp: 1, partner: { x: 801, y: 600 } })
  const grunt = room.spawn('grunt', 494, 594)
  assert.equal(grunt.targetId, 0)
  stepUntil(room, () => room.hero.hp === 0)
  assert.ok(!room.defeated)
  assert.ok(!room.heal(1200, 0, 0))
  const events = stepUntil(room, () => grunt.targetId === -1, { attack: true }, { x: 1 })
  assert.ok(!events.some((e) => e.id === 0 && e.type === 'action'))
  assert.ok(room.partner!.x > 801)
  assert.ok(!room.revive(-1))
  assert.ok(room.revive(0))
  assert.equal(room.hero.hp, room.hero.maxHp)
  assert.ok(room.hero.invulnerable > 0)
})

test('a double KO emits both deaths before ending the fight and either hero can be revived', () => {
  const room = new Combat({ hp: 1, partner: { x: 385, y: 594, hp: 1 } })
  room.spawn('grunt', 492, 594)
  const events = stepUntil(room, () => room.defeated)
  assert.deepEqual(
    events.flatMap((e) => (e.type === 'death' ? [e.id] : [])),
    [0, -1],
  )
  assert.ok(room.revive(-1))
  assert.equal(room.hero.hp, 0)
  assert.equal(room.partner!.hp, room.partner!.maxHp)
  assert.ok(!room.defeated)
})

test('frost skill data matches actual damage, mana cost, hit count and cooldowns', () => {
  assert.equal(skillsFor('wind'), SKILLS)
  for (const move of Object.keys(SKILLS) as Skill[]) {
    const room = new Combat({ style: 'frost', stats: { crit: 0 }, rage: 100 })
    room.spawn('grunt', 497, 594, { hp: 9999 })
    const skill = skillsFor('frost')[move]
    room.step({ [move]: true })
    assert.equal(room.hero.cooldowns[move], skill.cooldown)
    assert.ok(skill.cooldown < SKILLS[move].cooldown)
    assert.equal(room.hero.maxMp - room.hero.mp, skill.mp)
    const events = stepUntil(room, () => room.tick === 96)
    const hits = events.filter((e) => e.type === 'hit' && e.move === move)
    const shattered = hits.filter((e) => e.type === 'hit' && e.shatter).length
    assert.equal(hits.length, skill.hits)
    assert.equal(shattered, Math.floor(skill.hits / FROST.threshold))
    const direct = room.damageDealt / room.stats.atk - shattered * FROST.shatter
    assert.ok(direct >= skill.power * 0.93 && direct <= skill.power * 1.18)
  }
})

test('four frost hits freeze an ordinary foe, while shatter damages but never immobilizes a boss', () => {
  for (const kind of ['grunt', 'boss'] as const) {
    const room = new Combat({ style: 'frost', stats: { crit: 0 } })
    const foe = room.spawn(kind, 497, 594, { hp: 10000 })
    const events = stepUntil(room, () => room.combo >= FROST.threshold, { attack: true })
    assert.equal(events.filter((e) => e.type === 'hit' && e.shatter).length, 1)
    assert.equal(foe.marks, 0)
    if (kind === 'boss') {
      assert.equal(foe.frozen, 0)
      assert.ok(foe.armor)
      continue
    }
    assert.equal(foe.frozen, FROST.freeze)
    const position = [foe.x, foe.y, foe.z, foe.progress]
    room.releaseInput()
    stepUntil(room, () => foe.frozen === 1)
    assert.deepEqual([foe.x, foe.y, foe.z, foe.progress], position)
    room.step()
    assert.equal(foe.frozen, 0)
  }
})

test('frost marks expire without further hits', () => {
  const room = new Combat({ style: 'frost' })
  const foe = room.spawn('grunt', 497, 594)
  room.step({ attack: true })
  stepUntil(room, () => foe.marks > 0)
  const expiry = room.tick + FROST.window
  stepUntil(room, () => room.tick === expiry - 1)
  assert.equal(foe.marks, 1)
  room.step()
  assert.equal(foe.marks, 0)
})

test('each sea enemy previews its second strike before its first one resolves', () => {
  const patterns = [
    ['grunt', 'slash', 'slash', 13],
    ['caster', 'bolt', 'bolt', 10],
    ['brute', 'smash', 'quake', 16],
    ['boss', 'barrage', 'barrage', 15],
  ] as const
  for (const [kind, first, followup, delay] of patterns) {
    const room = new Combat({ realm: 'sea', x: 880 })
    room.spawn(kind, 990, 590)
    stepUntil(room, () => room.telegraphs.length > 0)
    const firstTick = room.tick + room.telegraphs[0].remaining
    assert.ok(
      room.telegraphs.some((t) => t.attack === followup && room.tick + t.remaining === firstTick + delay),
    )
    const before = stepUntil(room, () => room.tick === firstTick)
    assert.ok(before.some((e) => e.type === 'strike' && e.attack === first && !e.final))
    const after = stepUntil(room, () => room.tick === firstTick + delay)
    assert.ok(after.some((e) => e.type === 'strike' && e.attack === followup && e.final))
  }
})
