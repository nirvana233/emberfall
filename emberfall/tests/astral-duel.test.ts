import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  ASTRAL,
  Combat,
  skillsFor,
  type CombatEvent,
  type FighterOptions,
  type HeroStyle,
  type Input,
  type Skill,
} from '../src/combat'
import { Duel } from '../src/party/duel'
import { packInput } from '../src/party/trial'

const styles: HeroStyle[] = ['wind', 'frost', 'thunder', 'astral']
const bounds = { left: 510, right: 1510 }
const stats = {
  maxHp: 3000,
  maxMp: 240,
  atk: 150,
  def: 90,
  crit: 0.12,
  speed: 1.08,
  skills: { rise: 2, rush: 2, spin: 2, slam: 2, wave: 2, ultimate: 2 },
}
function battle(a: FighterOptions = {}, b: FighterOptions = {}) {
  return new Combat({
    seed: 1,
    duel: true,
    duelBounds: bounds,
    minY: 492,
    maxY: 676,
    x: 760,
    y: 594,
    style: 'astral',
    stats,
    ...a,
    partner: { x: 1260, y: 594, style: 'wind', stats, ...b },
  })
}

function play(c: Combat, count: number, one: Partial<Input> = {}, two: Partial<Input> = {}) {
  const events: CombatEvent[] = []
  for (let i = 0; i < count; i++) events.push(...c.step(one, two))
  return events
}
const hits = (events: CombatEvent[]) => events.filter((e) => e.type === 'hit')

test('both seats can jump, sidestep or perfectly evade a real star or comet after release', () => {
  for (const movingFirst of [true, false])
    for (const move of ['attack', 'wave']) {
      for (const counter of ['jump', 'step', 'dash']) {
        const c = movingFirst
          ? battle({ style: 'thunder' }, { style: 'astral' })
          : battle({}, { style: 'thunder' })
        const defender = movingFirst ? c.hero : c.partner!
        const events: CombatEvent[] = []
        const release = move === 'attack' ? 5 : 9
        for (let i = 0; i < 70; i++) {
          const fire = { [move]: i === 0 }
          const evade =
            counter === 'jump'
              ? { jump: i === release + 1 }
              : counter === 'step'
                ? { y: i > release ? -1 : 0 }
                : { dash: i === release + 10, x: i >= release + 10 ? (movingFirst ? 1 : -1) : 0 }
          events.push(...(movingFirst ? c.step(evade, fire) : c.step(fire, evade)))
        }
        assert.deepEqual(hits(events), [], move + ' ' + counter)
        assert.equal(defender.charge, counter === 'dash' ? 2 : 0)
        assert.equal(c.perfectDodges, counter === 'dash' ? 1 : 0)
        assert.equal(c.projectiles.length, 0)
      }
    }
})

test('a pillar catches a jump while the meteor can be dodged by leaving the marked lane', () => {
  const c = battle()
  const pillar = play(c, 9, { rise: true }, { jump: true })
  assert.ok(hits(pillar)[0].launch)
  assert.equal(hits(pillar)[0].sourceId, 0)
  assert.equal(c.partner!.motion, 'down')

  const meteor = battle()
  const action = meteor.step({ slam: true }).find((e) => e.type === 'action')
  const events = play(meteor, 50, {}, { y: -1 })
  assert.ok(action?.focus)
  assert.deepEqual(events.find((e) => e.type === 'strike')?.focus, action.focus)
  assert.equal(hits(events).length, 0)
})

test('a mirrored projectile trade can end in simultaneous KOs without any seat advantage', () => {
  const c = battle({ hp: 1 }, { style: 'astral', hp: 1 })
  const fire = { attack: true }
  play(c, 7, fire, fire)
  assert.equal(c.projectiles.length, 2)
  assert.notEqual(c.projectiles[0].id, c.projectiles[1].id)
  const events = play(c, 60)
  const deaths = events.filter((e) => e.type === 'death')
  assert.equal(deaths.length, 2)
  assert.ok(deaths.every((e) => e.sourceId !== e.id && e.kind === 'hero'))
  const [left, right] = hits(events)
  assert.ok(left.kill && right.kill)
  assert.equal(left.damage, right.damage)
  assert.deepEqual(c.duelCombos, [1, 1])
  assert.equal(c.projectiles.length, 0)
})

test('light projectiles leave a counter window before the heavy shot, including at either wall', () => {
  for (const style of styles)
    for (const wall of [bounds.left, bounds.right]) {
      const c = battle({ x: wall + (wall === bounds.left ? 110 : -110) }, { x: wall, style })
      play(c, 10, { attack: true })
      const strikes = hits(play(c, 70, { attack: true }, { attack: true }))
      assert.ok(
        strikes.some((e) => e.sourceId === -1 && e.move === 'slash1'),
        style,
      )
      assert.ok(c.hero.hp < stats.maxHp)
      assert.ok(c.heroes.every((h) => h.x >= bounds.left && h.x <= bounds.right))
    }
})

test('duel reflux is reduced, applies on hit rather than release, and a dodge denies it', () => {
  for (const dodge of [false, true]) {
    const c = battle({ mp: 10 })
    c.hero.cooldowns.wave = c.hero.cooldowns.ultimate = 250
    const early = play(c, 43, { attack: true })
    assert.ok(early.some((e) => e.type === 'strike' && e.motion === 'slash3'))
    assert.ok(!hits(early).some((e) => e.reflux))
    assert.equal(c.hero.cooldowns.wave, 250 - c.tick)
    play(c, 6)
    const later = play(c, 28, {}, dodge ? { dash: true, x: -1 } : {})
    assert.equal(hits(later).filter((e) => e.reflux).length, dodge ? 0 : 1)
    assert.equal(c.hero.cooldowns.wave, 250 - c.tick - (dodge ? 0 : ASTRAL.duelRefundTicks))
    assert.equal(c.hero.cooldowns.ultimate, 250 - c.tick)
    const expected = 10 + c.tick * 0.06 + 6 + (dodge ? 0 : 3 + ASTRAL.duelRefundMp)
    assert.ok(Math.abs(c.hero.mp - expected) < 1e-6)
    assert.equal(c.duelCombos[0], dodge ? 2 : 3)
    assert.equal(c.duelCombos[1], 0)
  }
})

test('both sides deliver every pulse of every Astral skill against an unguarded opponent', () => {
  const reach: Record<Skill, number> = {
    rise: ASTRAL.riseRange,
    rush: ASTRAL.rushRange,
    spin: ASTRAL.spinRadius - 9,
    slam: ASTRAL.slamRange,
    wave: 920,
    ultimate: ASTRAL.ultimateRange - 12,
  }
  for (const move of Object.keys(reach) as Skill[])
    for (const first of [true, false]) {
      const c = battle(
        { style: first ? 'astral' : 'wind', x: 550, rage: 100 },
        { style: first ? 'wind' : 'astral', x: 550 + reach[move], rage: 100 },
      )
      const cast = { [move]: true }
      const events = play(c, 115, first ? cast : {}, first ? {} : cast)
      const landed = hits(events)
      const info = skillsFor('astral')[move]
      assert.equal(landed.length, info.hits, move)
      assert.ok(landed.every((h) => h.kind === 'hero' && h.sourceId === (first ? 0 : -1) && h.move === move))
      assert.equal(c.duelCombos[first ? 0 : 1], info.hits)
      assert.equal(c.heroes[first ? 0 : 1].cooldowns[move], Math.max(0, info.cooldown - c.tick + 1))
      assert.deepEqual(c.foes, [])
    }
})

test('a local and remote replay agree on every Astral matchup with live AI and packed input', () => {
  for (const style of styles) {
    const host = new Duel(413, 'astral', style, 2)
    const peer = new Duel(413, 'astral', style, 2)
    let stars = 0
    for (let i = 0; i < 14000 && !host.done; i++) {
      const key = (['wave', 'rise', 'slam', 'spin', 'rush'] as const)[Math.floor(i / 51) % 5]
      const player = packInput({
        attack: true,
        [key]: i % 51 === 0,
        ultimate: i % 7 === 0 && host.combat.hero.rage === 100,
      })
      const rival = host.auto(1)
      const events = host.step(player, rival)
      const other = peer.step(player, rival)
      if (events.length || other.length) assert.deepEqual(events, other)
      assert.equal(host.checksum(), peer.checksum())
      if (host.combat.projectiles.some((s) => s.kind === 'star' && s.sourceId === 0)) stars++
    }
    assert.ok(stars > 0 && host.done && peer.done)
    assert.deepEqual(host.wins, peer.wins)
    assert.deepEqual(host.totals, peer.totals)
  }
})
