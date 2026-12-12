import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  BASE_STATS,
  Combat,
  DASH_COOLDOWN,
  HERO_MOTIONS,
  SKILLS,
  type CombatEvent,
  type Input,
  type Skill,
} from '../src/combat'

function run(room: Combat, count: number, input: Partial<Input> = {}) {
  const events: CombatEvent[] = []
  for (let i = 0; i < count; i++) events.push(...room.step(input))
  return events
}

function waitFor(room: Combat, condition: () => boolean) {
  for (let i = 0; i < 300; i++) {
    if (condition()) return
    room.step()
  }
  assert.fail('condition did not occur within five seconds')
}

test('the hero can move on two axes, change facing, dash and use a free exit', () => {
  const room = new Combat({ width: 1720, minY: 480, maxY: 660 })
  assert.equal(room.hero.dir, 1)
  assert.ok(room.cleared)
  run(room, 90, { x: -1, y: -1 })
  assert.equal(room.hero.dir, -1)
  assert.equal(room.hero.y, 480)
  assert.ok(room.hero.x > 0)
  const before = room.hero.x
  room.step({ x: 1, dash: true })
  assert.equal(room.hero.dashCooldown, DASH_COOLDOWN)
  run(room, HERO_MOTIONS.dash - 1)
  assert.ok(room.hero.x > before + 185)
  run(room, 400, { x: 1, y: 1 })
  assert.ok(room.hero.x >= room.width - 100 && room.hero.x < room.width)
  assert.equal(room.hero.y, 660)
  room.step()
  assert.equal(room.hero.motion, 'idle')
})

test('holding attack chains three different strikes into a launch', () => {
  const room = new Combat()
  room.spawn('grunt', 500, 587, { hp: 5000 })
  const events = run(room, 48, { attack: true })
  assert.deepEqual(
    events.flatMap((e) => (e.type === 'hit' ? [e.move] : [])),
    ['slash1', 'slash2', 'slash3'],
  )
  assert.deepEqual(
    events.flatMap((e) => (e.type === 'hit' ? [e.combo] : [])),
    [1, 2, 3],
  )
  assert.equal(room.foes[0].motion, 'air')
  assert.ok(room.foes[0].z > 0)
  assert.equal(room.maxCombo, 3)
})

test('a clicked target takes priority over a nearer enemy without overriding manual steering', () => {
  for (const x of [0, 1]) {
    const room = new Combat()
    const near = room.spawn('grunt', 459, 594)
    const selected = room.spawn('grunt', 275, 594)
    const events = run(room, 8, { attack: true, targetId: selected.id, x })
    const intended = x ? near : selected
    assert.equal(room.hero.dir, x ? 1 : -1)
    assert.ok(events.some((event) => event.type === 'hit' && event.id === intended.id))
  }
})

test('a tap buffered inside hitstop starts at the first legal cancel window', () => {
  const room = new Combat()
  room.spawn('grunt', 255, 638)
  room.step({ attack: true })
  assert.equal(room.hero.dir, -1)
  waitFor(room, () => room.hitstop > 0)
  const frozen = structuredClone(room.hero)
  const tick = room.tick
  assert.deepEqual(room.step({ rise: true }), [])
  assert.deepEqual(room.hero, frozen)
  assert.equal(room.tick, tick)
  const events = run(room, 20)
  assert.ok(events.some((e) => e.type === 'action' && e.motion === 'rise'))
  assert.ok(events.some((e) => e.type === 'hit' && e.move === 'rise' && e.launch))
})

test('air combo follows a rising strike and resumes on the ground', () => {
  const room = new Combat()
  room.spawn('grunt', 504, 594, { hp: 9999 })
  room.step({ rise: true })
  const events = run(room, 60, { attack: true })
  assert.ok(events.some((e) => e.type === 'action' && e.motion === 'aerial' && e.z > 0))
  assert.ok(events.some((e) => e.type === 'hit' && e.move === 'aerial'))
  assert.ok(events.some((e) => e.type === 'land' && e.kind === 'hero'))
  assert.ok(events.some((e) => e.type === 'action' && e.motion === 'slash1'))
})

test('each skill deals its promised hits on an in-range target, consumes once, and never repeats on hold', () => {
  for (const skill of Object.keys(SKILLS) as Skill[]) {
    const room = new Combat({ rage: 100, stats: { crit: 0 } })
    room.spawn('grunt', 497, 594, { hp: 9999 })
    const input = { [skill]: true }
    const events = room.step(input)
    assert.equal(room.hero.cooldowns[skill], SKILLS[skill].cooldown, skill)
    assert.equal(room.hero.mp, room.hero.maxMp - SKILLS[skill].mp, skill)
    if (skill === 'ultimate') assert.equal(room.hero.rage, 0)
    events.push(...run(room, SKILLS[skill].cooldown + 60, input))
    const actions = events.filter((e) => e.type === 'action' && e.motion === skill)
    const hits = events.filter((e) => e.type === 'hit' && e.move === skill)
    assert.equal(actions.length, 1, skill)
    assert.equal(hits.length, SKILLS[skill].hits, skill)
    assert.ok(room.damageDealt >= SKILLS[skill].power * room.stats.atk * 0.94, skill)
  }
})

test('jump and air slam have distinct arcs with a single landing at impact', () => {
  const room = new Combat()
  const events = run(room, 17, { jump: true })
  assert.equal(room.hero.motion, 'jump')
  assert.ok(room.hero.z > 100)
  events.push(...room.step({ slam: true }))
  assert.equal(room.hero.motion, 'slam')
  events.push(...run(room, 23))
  assert.ok(room.hero.z > 0)
  const landing = room.step()
  assert.ok(landing.some((e) => e.type === 'strike' && e.motion === 'slam'))
  assert.equal(landing.filter((e) => e.type === 'land').length, 1)
  assert.equal(events.filter((e) => e.type === 'land').length, 0)
  assert.equal(room.hero.z, 0)
})

test('a last-moment air attack cannot reapply downward velocity after landing', () => {
  const room = new Combat()
  run(room, HERO_MOTIONS.jump - 2, { jump: true })
  const events = [...room.step({ attack: true }), ...run(room, 24)]
  assert.ok(events.some((e) => e.type === 'strike' && e.motion === 'aerial'))
  assert.equal(events.filter((e) => e.type === 'land').length, 1)
  assert.equal(room.hero.z, 0)
  assert.equal(room.hero.vz, 0)
})

test('rush leaves a damaging trail and wave pierces only the selected lane once per foe', () => {
  const rush = new Combat()
  rush.spawn('boss', rush.hero.x, rush.hero.y)
  run(rush, 36, { rush: true })
  assert.equal(rush.combo, 3)

  const room = new Combat({ y: 475 })
  const front = room.spawn('grunt', 520, 475)
  const far = room.spawn('grunt', 895, 475)
  const side = room.spawn('caster', 550, 682)
  const events = run(room, 85, { wave: true })
  assert.deepEqual(
    events.flatMap((e) => (e.type === 'hit' && e.move === 'wave' ? [e.id] : [])),
    [front.id, far.id],
  )
  assert.equal(side.hp, side.maxHp)
  assert.ok(!room.projectiles.some((p) => p.kind === 'wave'))
})

test('buttons that lack resources give one denial per press and do not spend other resources', () => {
  const room = new Combat({ mp: 0, rage: 0 })
  const events = run(room, 40, { ultimate: true, spin: true })
  assert.deepEqual(
    events.flatMap((e) => (e.type === 'denied' ? [e.reason] : [])),
    ['rage', 'mp'],
  )
  assert.equal(room.hero.rage, 0)
  assert.equal(room.hero.cooldowns.spin, 0)
  assert.ok(room.heal(0, 999))
  assert.equal(room.hero.mp, room.hero.maxMp)
  assert.ok(!room.heal(500, 500))
  room.releaseInput()
  room.step({ spin: true })
  room.step()
  const denied = room.step({ spin: true })
  assert.ok(denied.some((e) => e.type === 'denied' && e.reason === 'cooldown'))
})

test('simultaneous lethal projectiles resolve to a clear without a contradictory defeat', () => {
  const room = new Combat({ hp: 1 })
  room.spawn('caster', 475, 594, { hp: 1 })
  waitFor(room, () => room.telegraphs[0]?.remaining === 1)
  const events = run(room, 30, { wave: true })
  assert.deepEqual(
    events.flatMap((e) => (e.type === 'death' ? [e.kind] : [])),
    ['caster'],
  )
  assert.ok(room.cleared && !room.defeated)
  assert.ok(!room.projectiles.some((p) => p.kind === 'bolt'))
})

test('a warning can be interrupted on a grunt and armor protects a winding-up brute', () => {
  for (const kind of ['grunt', 'brute'] as const) {
    const room = new Combat()
    const foe = room.spawn(kind, 488, 594)
    waitFor(room, () => room.telegraphs.length > 0)
    const telegraph = room.telegraphs[0]
    assert.equal(telegraph.sourceId, foe.id)
    assert.equal(telegraph.remaining, telegraph.duration)
    const events = run(room, 6, { attack: true })
    const protectedFoe = kind === 'brute'
    assert.ok(events.some((e) => e.type === 'hit' && e.armor === protectedFoe))
    assert.equal(room.telegraphs.length, protectedFoe ? 1 : 0)
    assert.equal(foe.motion, protectedFoe ? 'windup' : 'hurt')
  }
})

test('a perfectly timed dash rewards a real near miss exactly once', () => {
  const room = new Combat({ mp: 0, rage: 0 })
  room.spawn('grunt', 491, 594)
  waitFor(room, () => room.telegraphs[0]?.remaining === 6)
  const events = run(room, 20, { dash: true, x: -1 })
  assert.equal(events.filter((e) => e.type === 'perfect').length, 1)
  assert.equal(room.perfectDodges, 1)
  assert.equal(room.hero.hp, room.hero.maxHp)
  assert.ok(room.hero.rage > 0 && room.hero.mp > 15)

  const emptyRoom = new Combat({ rage: 0 })
  run(emptyRoom, 16, { dash: true })
  assert.equal(emptyRoom.perfectDodges, 0)
  assert.equal(emptyRoom.hero.rage, 0)
})

test('equipment and skill upgrades apply in combat and preserve resource ratios', () => {
  const room = new Combat({ hp: 600, mp: 45 })
  room.setStats({ maxHp: 1600, maxMp: 200, skills: { rise: 3 }, speed: 1.2 })
  assert.equal(room.hero.hp, 800)
  assert.equal(room.hero.mp, 50)
  assert.equal(room.stats.skills.spin, 1)
  assert.equal(BASE_STATS.skills.rise, 1)
  room.step({ x: 1 })
  assert.ok(room.hero.x > 393)

  function dealt(attack: number, chance: number, level: number) {
    const room = new Combat({ seed: 12 })
    room.spawn('grunt', 492, 594, { hp: 9999 })
    room.setStats({ atk: attack, crit: chance, skills: { rise: level } })
    run(room, 16, { rise: true })
    return room.damageDealt
  }
  const base = dealt(100, 0, 1)
  assert.ok(dealt(125, 0, 1) >= base * 1.24)
  assert.ok(dealt(100, 1, 1) >= base * 1.64)
  assert.ok(dealt(100, 0, 5) >= base * 1.39)
  const tank = new Combat({ stats: { def: 200 } })
  tank.spawn('grunt', 495, 594, { atk: 100 })
  waitFor(tank, () => tank.damageTaken > 0)
  assert.equal(tank.damageTaken, 50)
})

test('death is emitted once, revival is guarded and a new wave can spawn after clear', () => {
  const room = new Combat({ hp: 1 })
  room.spawn('grunt', 497, 594, { hp: 1 })
  const events = run(room, 180)
  assert.equal(events.filter((e) => e.type === 'death' && e.kind === 'hero').length, 1)
  assert.equal(room.hero.progress, 1)
  assert.ok(room.defeated)
  assert.ok(!room.heal(1000))
  room.setStats({ maxHp: 1400 })
  assert.equal(room.hero.hp, 0)
  assert.ok(room.revive())
  assert.ok(!room.revive())
  assert.equal(room.hero.hp, 1400)
  const finish = run(room, 90, { attack: true })
  assert.equal(finish.filter((e) => e.type === 'death' && e.kind === 'grunt').length, 1)
  assert.equal(room.kills, 1)
  assert.ok(room.cleared)
  assert.equal(room.foes.length, 0)
  room.spawn('caster', 1400, 525)
  assert.ok(!room.cleared)
})

test('boss changes phase once and previews every delayed aftershock at its impact position', () => {
  const room = new Combat({ x: 895, stats: { atk: 220, crit: 0, maxHp: 15000 } })
  const boss = room.spawn('boss', 1020, 594, { hp: 410 })
  const warnings = new Set<string>()
  const attacks = new Set<string>()
  let phases = 0
  let aftershocks = 0
  for (let i = 0; i < 720; i++) {
    const events = room.step({ attack: i === 0 })
    for (const area of room.telegraphs) {
      if (area.attack === 'quake') warnings.add([area.x, area.y, room.tick + area.remaining].join(','))
      assert.ok(area.remaining > 0 && area.remaining <= area.duration)
    }
    for (const event of events) {
      if (event.type === 'phase') phases++
      if (event.type !== 'strike' || event.kind !== 'boss' || !event.attack) continue
      attacks.add(event.attack)
      if (event.attack === 'quake' && event.index > 0) {
        assert.ok(warnings.has([event.x, event.y, room.tick].join(',')))
        aftershocks++
      }
    }
  }
  assert.equal(phases, 1)
  assert.equal(boss.phase, 2)
  assert.ok(aftershocks >= 2)
  assert.deepEqual([...attacks].sort(), ['barrage', 'charge', 'cleave', 'quake'])
})

test('seeded play is reproducible and stays within spatial and resource bounds', () => {
  function replay() {
    const room = new Combat({ seed: 0, width: 1120, minY: 483, maxY: 670 })
    const log: CombatEvent[] = []
    const skills = Object.keys(SKILLS) as Skill[]
    let state = 123
    const random = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296
    for (let i = 0; i < 2400; i++) {
      if (room.cleared) {
        for (const kind of ['grunt', 'caster', 'brute', 'boss'] as const) {
          room.spawn(kind, random() * room.width, 475 + random() * 220)
        }
      }
      const input: Partial<Input> = {
        x: random() * 2 - 1,
        y: random() * 2 - 1,
        attack: random() < 0.38,
        dash: random() < 0.07,
        jump: random() < 0.04,
      }
      if (random() < 0.18) input[skills[Math.floor(random() * skills.length)]] = true
      log.push(...room.step(input))
      const h = room.hero
      assert.ok(h.mp >= 0 && h.mp <= h.maxMp && h.rage >= 0 && h.rage <= 100)
      for (const actor of [h, ...room.foes]) {
        assert.ok(actor.x >= 0 && actor.x <= room.width && actor.y >= room.minY && actor.y <= room.maxY)
        assert.ok(actor.hp >= 0 && actor.hp <= actor.maxHp)
        assert.ok(actor.z >= 0 && actor.z < 400 && actor.progress >= 0 && actor.progress <= 1)
      }
      if (room.defeated) room.revive()
    }
    return { log, hero: room.hero, foes: room.foes }
  }
  assert.deepEqual(replay(), replay())
})
