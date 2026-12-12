import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  Combat,
  COMBO_TICKS,
  FROST,
  skillsFor,
  type CombatEvent,
  type FighterOptions,
  type HeroStyle,
  type Input,
  type Skill,
} from '../src/combat'

const stats = {
  maxHp: 3000,
  maxMp: 240,
  atk: 150,
  def: 90,
  crit: 0.12,
  speed: 1.08,
  skills: { rise: 2, rush: 2, spin: 2, slam: 2, wave: 2, ultimate: 2 },
}
const bounds = { left: 510, right: 1510 }
const styles: HeroStyle[] = ['wind', 'frost', 'thunder']
const skills: Skill[] = ['rise', 'rush', 'spin', 'slam', 'wave', 'ultimate']

function duel(first: FighterOptions = {}, second: FighterOptions = {}) {
  return new Combat({
    duel: true,
    duelBounds: bounds,
    seed: 1,
    minY: 492,
    maxY: 676,
    style: 'wind',
    stats,
    x: 930,
    y: 594,
    ...first,
    partner: { style: 'wind', stats, x: 1090, y: 594, ...second },
  })
}

function play(c: Combat, ticks: number, first: Partial<Input> = {}, second: Partial<Input> = {}) {
  const events: CombatEvent[] = []
  for (let i = 0; i < ticks; i++) events.push(...c.step(first, second))
  return events
}

const hits = (events: CombatEvent[]) => events.filter((e) => e.type === 'hit')

test('duel seats are actual heroes with mirrored spawns and arena bounds independent of PvE', () => {
  const c = new Combat({ duel: true, duelBounds: bounds, stats })
  assert.equal(c.duel, true)
  assert.deepEqual(c.heroes, [c.hero, c.partner])
  assert.deepEqual(
    c.heroes.map((h) => [h.kind, h.id, h.dir, h.maxHp]),
    [
      ['hero', 0, 1, stats.maxHp],
      ['hero', -1, -1, stats.maxHp],
    ],
  )
  assert.equal(c.hero.x + c.partner!.x, bounds.left + bounds.right)
  assert.deepEqual(c.foes, [])
  assert.ok(!c.cleared && !c.defeated)
  play(c, 130, { x: -1, y: -1, dash: true }, { x: 1, y: 1, dash: true })
  assert.deepEqual(
    c.heroes.map((h) => [h.x, h.y, h.dir]),
    [
      [510, 475, 1],
      [1510, 682, -1],
    ],
  )
  assert.throws(() => new Combat({ duel: true, duelBounds: { left: 7, right: 7 } }), RangeError)

  const ordinary = new Combat({ duelBounds: bounds, x: 160, partner: { x: 280 } })
  assert.equal(ordinary.hero.x, 160)
  assert.equal(ordinary.duel, false)
  assert.deepEqual(hits(play(ordinary, 80, { attack: true }, { spin: true })), [])
  assert.deepEqual(ordinary.duelCombos, [0, 0])
})

test('attacks face the opponent, correct lane depth and can turn after a cross-up', () => {
  const c = duel({ x: 1110, y: 550 }, { x: 940, y: 620 })
  assert.deepEqual(
    c.heroes.map((h) => h.dir),
    [-1, 1],
  )
  const [hit] = hits(play(c, 7, { attack: true, x: 1, targetId: -1 }))
  assert.equal(hit.sourceId, 0)
  assert.equal(hit.dir, -1)
  assert.ok(c.hero.y > 550)
  const crossed = duel()
  play(crossed, 18, { dash: true, x: 1 })
  assert.ok(crossed.hero.x > crossed.partner!.x)
  assert.deepEqual(
    crossed.heroes.map((h) => h.dir),
    [-1, 1],
  )
  assert.equal(hits(play(crossed, 7, {}, { attack: true, targetId: 0 }))[0].id, 0)
})

test('all six skills of all styles connect on their intended frames from either seat', () => {
  for (const style of styles)
    for (const key of skills)
      for (const seat of [0, 1]) {
        const options = { style, rage: 100 }
        const c = seat ? duel({}, options) : duel(options)
        const input = { [key]: true }
        const events = play(c, 119, seat ? {} : input, seat ? input : {})
        const source = c.heroes[seat]
        const victim = c.heroes[1 - seat]
        const info = skillsFor(style)[key]
        const contacts = hits(events)
        assert.equal(contacts.length, info.hits, [style, key, seat].join(' '))
        assert.equal(events.filter((e) => e.type === 'strike' && e.motion === key).length, info.hits)
        assert.ok(
          contacts.every(
            (e, i) =>
              e.kind === 'hero' &&
              e.id === victim.id &&
              e.move === key &&
              e.combo === i + 1 &&
              e.sourceId === source.id &&
              !e.armor,
          ),
        )
        assert.equal(c.duelCombos[seat], info.hits)
        assert.equal(c.duelCombos[1 - seat], 0)
        assert.equal(
          victim.maxHp - victim.hp,
          contacts.reduce((n, e) => n + e.damage, 0),
        )
        assert.equal(source.hp, source.maxHp)
        assert.equal(source.cooldowns[key], Math.max(0, info.cooldown - c.tick + 1))
        if (key === 'ultimate') assert.equal(source.rage, 0)
      }
})

test('same-frame blows use one pair of rolls and permit a true double knockout', () => {
  const c = duel({ hp: 1 }, { hp: 1 })
  const events = play(c, 6, { attack: true }, { attack: true })
  const [a, b] = hits(events)
  assert.equal(a.damage, b.damage)
  assert.equal(a.crit, b.crit)
  assert.ok(a.kill && b.kill)
  assert.deepEqual(
    hits(events).map((h) => [h.sourceId, h.id, h.combo]),
    [
      [0, -1, 1],
      [-1, 0, 1],
    ],
  )
  assert.deepEqual(
    events.filter((e) => e.type === 'death').map((e) => [e.kind, e.sourceId, e.id]),
    [
      ['hero', 0, -1],
      ['hero', -1, 0],
    ],
  )
  assert.deepEqual(
    c.heroes.map((h) => [h.hp, h.motion]),
    [
      [0, 'dead'],
      [0, 'dead'],
    ],
  )
  assert.deepEqual(c.duelCombos, [1, 1])
  assert.equal(c.damageTaken, 1)
  assert.equal(c.damageDealt, 1)
  assert.ok(c.defeated && !c.cleared)
  assert.deepEqual(play(c, 80, { rise: true }, { dash: true }), [])
  assert.ok(c.heroes.every((h) => h.progress === 1))
})

test('a knockout suppresses pending strikes and destroys waves still in flight', () => {
  const c = duel({ style: 'frost', x: 740 }, { x: 1280, hp: 1 })
  play(c, 12, { wave: true }, { wave: true })
  assert.equal(c.projectiles.length, 2)
  const events = play(c, 70)
  assert.deepEqual(
    hits(events).map((e) => [e.sourceId, e.move, e.kill]),
    [[0, 'wave', true]],
  )
  assert.ok(c.cleared && !c.defeated)
  assert.equal(c.projectiles.length, 0)
  assert.equal(c.hero.hp, stats.maxHp)
  const other = duel({ hp: 1 })
  const last = play(other, 120, {}, { spin: true, attack: true })
  assert.ok(other.defeated && !other.cleared)
  assert.equal(last.filter((e) => e.type === 'strike').length, 1)
  assert.equal(last.find((e) => e.type === 'death')?.sourceId, -1)
})

test('a wave can be sidestepped or jumped and never strikes its owner', () => {
  for (const style of styles) {
    for (const dodge of [{ y: -1 }, { jump: true }]) {
      const c = duel({ x: 730 }, { x: 1290, style })
      play(c, 15, {}, { wave: true })
      assert.equal(c.projectiles.length, 1)
      assert.equal(c.projectiles[0].sourceId, -1)
      assert.equal(hits(play(c, 90, dodge)).length, 0)
      assert.equal(c.projectiles.length, 0)
      assert.ok(c.heroes.every((h) => h.hp === stats.maxHp))
    }
  }
})

test('armored trades, frost marks and combo clocks remain independent for both seats', () => {
  const c = duel({ style: 'frost' }, { style: 'frost' })
  const events = play(c, 60, { spin: true }, { spin: true })
  assert.ok(hits(events).every((e) => e.armor && !e.launch))
  assert.equal(hits(events).filter((e) => e.shatter).length, 2)
  assert.deepEqual(c.duelCombos, [6, 6])
  assert.deepEqual(c.duelMarks, [2, 2])
  assert.equal(c.duelComboTime[0], COMBO_TICKS - (c.tick - 36))
  assert.equal(c.duelComboTime[0], c.duelComboTime[1])
  play(c, c.duelComboTime[0])
  assert.deepEqual(c.duelCombos, [0, 0])
  assert.deepEqual(c.duelMarks, [2, 2])
  play(c, FROST.window)
  assert.deepEqual(c.duelMarks, [0, 0])

  const solo = duel({}, { style: 'frost' })
  play(solo, 10, {}, { attack: true })
  assert.deepEqual(solo.duelMarks, [1, 0])
  assert.deepEqual(solo.duelCombos, [0, 1])
  play(solo, 10)
  play(solo, 10, { attack: true })
  assert.deepEqual(solo.duelCombos, [1, 0])
  assert.deepEqual(solo.duelMarks, [1, 0])
})

test('thunder gains from a basic finisher and discharges only once per multi-hit skill', () => {
  const c = duel({ style: 'thunder' })
  const chain = hits(play(c, 47, { attack: true }))
  assert.deepEqual(
    chain.map((e) => e.move),
    ['slash1', 'slash2', 'slash3'],
  )
  assert.deepEqual(
    chain.map((e) => e.charge),
    [undefined, undefined, 1],
  )
  assert.equal(c.hero.charge, 1)

  const charged = duel({}, { style: 'thunder', charge: 3 })
  const normal = duel({}, { style: 'thunder' })
  const storm = hits(play(charged, 50, {}, { rush: true }))
  play(normal, 50, {}, { rush: true })
  assert.deepEqual(
    storm.map((e) => e.charge),
    [0, undefined, undefined],
  )
  assert.ok(storm[0].arcFrom && storm[0].arc === 1)
  assert.equal(charged.partner!.charge, 0)
  assert.ok(charged.damageTaken > normal.damageTaken)
  assert.equal(charged.duelCombos[1], 3)
})

test('perfect dodge checks the starting footprint and a buffered dash escapes a spin', () => {
  const c = duel({}, { style: 'thunder', x: 1120 })
  play(c, 5, { attack: true })
  const events = c.step({}, { dash: true, x: 1 })
  assert.ok(c.partner!.x - c.hero.x > 172)
  assert.equal(events.find((e) => e.type === 'perfect')?.id, -1)
  assert.equal(c.partner!.charge, 2)
  assert.equal(c.partner!.hp, stats.maxHp)
  assert.ok(c.partner!.dashCooldown > c.partner!.invulnerable)
  assert.equal(c.perfectDodges, 1)

  const spin = duel()
  play(spin, 6, { spin: true })
  assert.equal(spin.partner!.motion, 'hurt')
  assert.ok(spin.hitstop)
  spin.step({}, { dash: true, x: -1 })
  const escaped = play(spin, 13)
  assert.ok(escaped.some((e) => e.type === 'action' && e.motion === 'dash' && e.id === -1))
  assert.ok(escaped.some((e) => e.type === 'perfect' && e.id === -1))
  assert.equal(hits(escaped).length, 0)
})

test('a launcher permits one aerial juggle, followed by a protected landing and recovery', () => {
  const c = duel()
  c.step({ rise: true })
  const combo = hits(play(c, 23, { attack: true }))
  assert.deepEqual(
    combo.map((e) => e.move),
    ['rise', 'aerial'],
  )
  assert.ok(combo[0].launch && combo[1].z > 130)
  assert.equal(c.partner!.motion, 'down')
  assert.ok(c.partner!.invulnerable > 0)
  const recovery = play(c, 33, { attack: true }, { x: 1 })
  assert.equal(hits(recovery).length, 0)
  assert.ok(recovery.some((e) => e.type === 'land' && e.id === -1))
  assert.equal(c.partner!.z, 0)
  assert.equal(c.partner!.motion, 'run')
  assert.ok(c.partner!.invulnerable > 0)
})

test('a cornered defender can counter held basic attacks on either side without a dash', () => {
  for (const style of styles)
    for (const left of [true, false]) {
      const c = left
        ? duel({ x: 510, style }, { x: 610, style })
        : duel({ x: 1410, style }, { x: 1510, style })
      const attack = { attack: true }
      play(c, 12, left ? {} : attack, left ? attack : {})
      const events = hits(play(c, 140, attack, attack))
      const trapped = left ? 0 : -1
      assert.ok(events.some((e) => e.id === trapped && e.launch))
      assert.ok(events.some((e) => e.sourceId === trapped && e.move === 'slash1'))
      assert.ok(c.heroes.every((h) => h.x >= bounds.left && h.x <= bounds.right))
    }
})

test('reversing seats reproduces the same positions, resources and counters tick for tick', () => {
  const left: FighterOptions = { style: 'thunder', x: 755, stats: { ...stats, maxHp: 12000 } }
  const right: FighterOptions = { style: 'frost', x: 1265, stats: { ...stats, maxHp: 12000 } }
  const c = duel(left, right)
  const mirror = duel(right, left)
  let seed = 6103
  const roll = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  const input = (x: number): Partial<Input> => ({
    x: Math.sign(x) * (roll() < 0.8 ? 1 : -1),
    y: Math.round(roll() * 2 - 1),
    attack: roll() < 0.72,
    jump: roll() < 0.035,
    dash: roll() < 0.055,
    [skills[Math.floor(roll() * skills.length)]]: roll() < 0.28,
  })
  for (let i = 0; i < 2400; i++) {
    const one = input(c.partner!.x - c.hero.x)
    const two = input(c.hero.x - c.partner!.x)
    c.step(one, two)
    mirror.step(two, one)
    assert.equal(c.hitstop, mirror.hitstop)
    assert.equal(c.tick, mirror.tick)
    for (const [j, hero] of c.heroes.entries()) {
      assert.deepEqual({ ...hero, id: mirror.heroes[1 - j].id }, mirror.heroes[1 - j])
      assert.equal(c.duelCombos[j], mirror.duelCombos[1 - j])
      assert.equal(c.duelMarks[j], mirror.duelMarks[1 - j])
      assert.ok(hero.x >= bounds.left && hero.x <= bounds.right)
      assert.ok(hero.y >= c.minY && hero.y <= c.maxY && hero.z >= 0)
    }
  }
  assert.ok(c.damageDealt > 0 && c.damageTaken > 0)
})
