import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  Combat,
  DASH_COOLDOWN,
  dashCooldownFor,
  FROST_SKILLS,
  HERO_MOTIONS,
  SKILLS,
  skillsFor,
  THUNDER,
  THUNDER_SKILLS,
  type CombatEvent,
  type Input,
  type Skill,
} from '../src/combat'

const fighter = { style: 'thunder', stats: { atk: 100, crit: 0 } } as const
const full = { ...fighter, charge: THUNDER.threshold }

function until(room: Combat, done: () => boolean, host: Partial<Input> = {}, guest: Partial<Input> = {}) {
  const events: CombatEvent[] = []
  for (let i = 0; i < 600 && !done(); i++) events.push(...room.step(host, guest))
  assert.ok(done(), 'Expected condition within ten seconds of simulation')
  return events
}

const hits = (events: CombatEvent[]) =>
  events.filter((e) => e.type === 'hit').filter((e) => e.kind !== 'hero')

test('thunder moves faster, dashes sooner and gives up horizontal melee reach', () => {
  const room = new Combat({ ...fighter, partner: { style: 'wind', x: 385, y: 594, charge: 3 } })
  const [h, ally] = room.heroes
  assert.equal(h.charge, 0)
  assert.equal(ally.charge, 0)
  room.step({ x: 1 }, { x: 1 })
  assert.equal(h.vx, ally.vx * THUNDER.speed)
  room.step({ dash: true }, { dash: true })
  assert.equal(h.dashCooldown, 32)
  assert.equal(h.dashCooldown, dashCooldownFor('thunder'))
  assert.equal(ally.dashCooldown, DASH_COOLDOWN)
  assert.equal(dashCooldownFor('frost'), DASH_COOLDOWN)
  assert.equal(skillsFor('wind'), SKILLS)
  assert.equal(skillsFor('frost'), FROST_SKILLS)
  const test = new Combat({ ...fighter, partner: { style: 'wind', x: 385, y: 594 } })
  test.spawn('boss', 600, 594)
  const events = until(test, () => test.tick === 6, { attack: true }, { attack: true })
  assert.deepEqual(
    hits(events).map((e) => e.sourceId),
    [-1],
  )
})

test('the third basic hit and an aerial kick each earn one charge, capped at three', () => {
  const room = new Combat(fighter)
  room.spawn('grunt', 497, 594, { hp: 10000 })
  const contact = hits(until(room, () => room.tick === 48, { attack: true }))
  assert.deepEqual(
    contact.map((e) => [e.move, e.charge]),
    [
      ['slash1', undefined],
      ['slash2', undefined],
      ['slash3', 1],
    ],
  )
  for (const charge of [0, 2, 3]) {
    const air = new Combat({ ...fighter, charge })
    air.spawn('grunt', 497, 594)
    air.step({ jump: true })
    const strikes = hits(until(air, () => air.tick === 10, { attack: true }))
    assert.equal(strikes[0].move, 'aerial')
    assert.equal(air.hero.charge, Math.min(charge + 1, 3))
    assert.ok(!strikes[0].arc)
  }
})

test('every skill retains all animation contacts, spends mana once, and only charges once per cast', () => {
  const frames = {
    rise: [7],
    rush: [5, 10, 15],
    spin: [5, 11, 17, 23, 29, 35],
    slam: [24],
    wave: [9],
    ultimate: [17, 22, 27, 32, 37, 42, 47, 52, 65],
  }
  assert.equal(skillsFor('thunder'), THUNDER_SKILLS)
  for (const move of Object.keys(frames) as Skill[]) {
    const room = new Combat({ ...fighter, charge: 2, rage: 100 })
    room.spawn('grunt', 497, 594, { hp: 10000 })
    const spec = skillsFor('thunder')[move]
    room.step({ [move]: true })
    assert.equal(room.hero.maxMp - room.hero.mp, spec.mp)
    assert.equal(room.hero.cooldowns[move], spec.cooldown)
    const contacts: number[] = []
    const events: CombatEvent[] = []
    for (let i = 0; i < 180 && room.tick <= HERO_MOTIONS[move]; i++) {
      for (const event of room.step({ [move]: true })) {
        if (event.type === 'strike' && event.id === 0) contacts.push(room.tick - 1)
        events.push(event)
      }
    }
    assert.deepEqual(contacts, frames[move], move)
    const damage = hits(events)
    assert.equal(damage.length, spec.hits)
    assert.deepEqual(
      damage.filter((e) => e.charge !== undefined).map((e) => e.charge),
      [3],
    )
    assert.ok(damage.every((e) => !e.arc))
    assert.equal(room.hero.charge, 3)
    assert.ok(room.damageDealt >= spec.power * 94 && room.damageDealt <= spec.power * 118)
  }
})

test('a missed skill preserves charge and a charged skill delivers its full bonus against a lone boss', () => {
  const first = (charge: number) => {
    const room = new Combat({ ...fighter, charge })
    until(room, () => room.tick === 42, { rise: true })
    assert.equal(room.hero.charge, charge)
    const boss = room.spawn('boss', 524, 594)
    const strikes = hits(until(room, () => room.tick === 90, { spin: true }))
    assert.equal(strikes.length, 6)
    assert.ok(boss.armor)
    return { strikes, room }
  }
  const charged = first(3)
  const plain = first(0)
  assert.equal(charged.strikes[0].damage - plain.strikes[0].damage, 140)
  assert.deepEqual(
    charged.strikes.filter((e) => e.arc).map((e) => e.arc),
    [1],
  )
  assert.equal(charged.strikes[0].charge, 0)
  assert.equal(charged.room.hero.charge, 0)
  assert.equal(plain.room.hero.charge, 1)
})

test('a discharge favors the selected enemy and jumps to two distinct neighbors in order', () => {
  const room = new Combat(full)
  const near = room.spawn('grunt', 485, 594, { hp: 1500 })
  const selected = room.spawn('boss', 530, 594)
  const far = room.spawn('caster', 714, 608, { hp: 2500 })
  const events = until(room, () => room.tick === 6, { spin: true, targetId: selected.id })
  const arcs = hits(events).filter((e) => e.arc)
  assert.deepEqual(
    arcs.map((e) => [e.arc, e.id]),
    [
      [1, selected.id],
      [2, near.id],
      [3, far.id],
    ],
  )
  assert.deepEqual(
    arcs.slice(1).map((e) => e.damage),
    [80, 60],
  )
  assert.ok(arcs[0].arcFrom && arcs[0].arcFrom.z > 0)
  for (let i = 1; i < arcs.length; i++) {
    const { x, y, z } = arcs[i - 1]
    assert.deepEqual(arcs[i].arcFrom, { x, y, z })
    assert.equal(arcs[i].sourceId, 0)
    assert.ok(!arcs[i].crit && !arcs[i].launch)
  }
  assert.equal(room.hero.rage, 34) // Two direct spin hits. Arcs add no extra rage.
  assert.equal(room.combo, 4)
})

test('a lethal initial impact still chains, scores each kill once and can trigger a boss phase', () => {
  const room = new Combat(full)
  const first = room.spawn('grunt', 500, 594, { hp: 1 })
  const boss = room.spawn('boss', 763, 594, { hp: 155 })
  const last = room.spawn('caster', 996, 594, { hp: 60 })
  const events = until(room, () => room.tick === 12, { rise: true })
  assert.deepEqual(
    hits(events).map((e) => e.id),
    [first.id, boss.id, last.id],
  )
  assert.deepEqual(
    events.filter((e) => e.type === 'death').map((e) => e.id),
    [first.id, last.id],
  )
  assert.equal(room.kills, 2)
  assert.equal(room.damageDealt, 1 + 80 + 60)
  assert.equal(boss.phase, 2)
  assert.equal(events.filter((e) => e.type === 'phase').length, 1)
  assert.ok(boss.armor)
})

test('lightning cannot return to a visited enemy or cross a large gap', () => {
  const room = new Combat(full)
  room.spawn('grunt', 500, 594, { hp: 2000 })
  room.spawn('grunt', 769, 594, { hp: 2000 })
  const remote = room.spawn('caster', 1510, 594)
  const events = until(room, () => room.tick === 10, { rise: true })
  assert.deepEqual(
    hits(events).map((e) => e.arc),
    [1, 2],
  )
  assert.equal(remote.hp, remote.maxHp)
})

test('a piercing palm wave keeps its own contact history across later melee attacks', () => {
  const room = new Combat({ ...fighter, charge: 2 })
  room.spawn('brute', 1040, 594, { hp: 2500 })
  room.spawn('caster', 1400, 594, { hp: 1000 })
  until(room, () => room.tick === 20, { wave: true })
  assert.equal(room.hero.charge, 2)
  room.spawn('grunt', 500, 594, { hp: 1000 })
  const contact = hits(until(room, () => room.tick === 68, { rise: true }))
  assert.deepEqual(
    contact.map((e) => [e.move, e.charge, e.arc]),
    [
      ['rise', 3, undefined],
      ['wave', 0, 1],
      ['wave', undefined, 2],
      ['wave', undefined, undefined],
    ],
  )
  assert.equal(room.hero.charge, 0)
})

test('a perfect dodge grants two charges to that seat alone, and its next skill owns the arc', () => {
  const room = new Combat({ ...fighter, x: 1450, partner: { ...fighter, x: 385, y: 594, charge: 1 } })
  room.spawn('grunt', 491, 594, { hp: 3000 })
  until(room, () => room.telegraphs[0]?.remaining === 6)
  const dodge = until(room, () => room.perfectDodges > 0, {}, { dash: true, x: -1 })
  assert.ok(dodge.some((e) => e.type === 'perfect' && e.id === -1))
  assert.deepEqual(
    room.heroes.map((h) => h.charge),
    [0, 3],
  )
  const blast = until(room, () => room.partner!.charge === 0, {}, { wave: true })
  assert.ok(hits(blast).some((e) => e.sourceId === -1 && e.arc === 1))
  assert.equal(room.hero.charge, 0)
})

test('crossing the phase threshold during a telegraphed barrage preserves the attack snapshot', () => {
  const room = new Combat({ ...full, realm: 'sea', x: 880 })
  const boss = room.spawn('boss', 990, 594, { hp: 600 })
  until(room, () => boss.attack === 'barrage')
  assert.equal(boss.empowered, false)
  until(room, () => boss.phase === 2, { rise: true })
  assert.equal(boss.attack, 'barrage')
  assert.equal(boss.empowered, false)
  assert.equal(room.telegraphs.length, 5)
  until(room, () => boss.motion === 'windup' && boss.attack === 'quake')
  assert.equal(boss.empowered, true)
})
