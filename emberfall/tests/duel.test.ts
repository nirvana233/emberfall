import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Duel, DUEL_SECONDS, GRADES } from '../src/party/duel'
import { packInput, type HeroInput } from '../src/party/trial'
import { Profile, decodeSave } from '../src/progression/profile'
import { Session } from '../src/game/session'
import { HERO_IDS } from '../src/game/content'

function commands(d: Duel): HeroInput {
  const f = d.age,
    h = d.combat.hero
  const k = ['wave', 'rush', 'rise', 'spin', 'slam'][Math.floor(f / 34) % 5]
  return { attack: true, ...(f % 34 === 0 ? { [k]: true } : {}), ultimate: h.rage === 100 && f % 12 === 0 }
}
function finish(s: Session) {
  const d = s.duel!
  for (let f = 0; !d.done && f < 14000; f++) s.step(commands(d))
  assert.ok(d.done)
  return d
}
test('practice replenishes both fighters, measures only actual damage, and can reset without restoring the overworld', () => {
  const p = new Profile(),
    s = new Session(p)
  s.step({ x: 1 })
  const original = s.combat
  assert.ok(
    s.startDuel({ mode: 'companion', training: true, style: 'thunder', opponent: 'frost', seed: 3741 }),
  )
  const before = structuredClone(p.data)
  assert.ok(!s.enterTower())
  assert.ok(!s.changeHero('wind').ok)
  assert.ok(!s.potion('hp').ok)
  const d = s.duel!
  assert.ok(d.training)
  for (let f = 0; f < 1000; f++) s.step(commands(d))
  assert.ok(d.totals[0].damage > 3000)
  assert.equal(d.totals[1].damage, 0)
  assert.ok(d.dps > 0)
  assert.equal(s.player.hp, s.player.maxHp)
  assert.equal(s.player.mp, s.player.maxMp)
  assert.equal(s.player.rage, 100)
  assert.equal(s.partner.hp, s.partner.maxHp)
  assert.ok(s.practice('toggle'))
  assert.ok(s.practice('reset'))
  assert.equal(d.dps, 0)
  assert.ok(d.targetMoving)
  for (let f = 0; f < 480; f++) s.step({})
  assert.ok(d.totals[1].damage > 0)
  assert.deepEqual(p.data, before)
  assert.ok(s.leaveTrial())
  assert.equal(s.combat, original)
  assert.equal(s.style, 'wind')
})
test('three full rounds without attacks end in a draw and award neither player a point', () => {
  const d = new Duel(41, 'wind', 'wind')
  while (!d.done && d.frame < 13000) d.step(0, 0)
  assert.equal(d.elapsed, 3 * DUEL_SECONDS * 60)
  assert.deepEqual(d.rounds, [-1, -1, -1])
  assert.deepEqual(d.wins, [0, 0])
  assert.equal(d.winner, -1)
  const frame = d.frame
  assert.deepEqual(d.step(1, 1), [])
  assert.equal(d.frame, frame)
})
test('a timed bout compares the remaining HP and returns fresh fighters each round', () => {
  const d = new Duel(130, 'frost', 'thunder')
  while (d.phase === 'ready') d.step(0, 0)
  d.combat.hero.hp -= 10
  for (let f = 0; f < DUEL_SECONDS * 60; f++) d.step(0, 0)
  assert.equal(d.phase, 'interlude')
  assert.equal(d.remaining, 0)
  assert.equal(d.wins[1], 1)
  for (let f = 0; f < 125; f++) d.step(0, 0)
  assert.equal(d.round, 1)
  assert.ok(d.combat.heroes.every((h) => h.hp === 3000 && h.mp === 240))
})
test('equalized gear, clean KO and reversible same-screen mode do not touch a save', () => {
  const p = new Profile(),
    s = new Session(p)
  p.data.level = 17
  p.data.items[0].plus = 6
  s.syncStats()
  const gold = p.data.gold
  assert.ok(s.startDuel({ mode: 'couch', style: 'wind', opponent: 'wind', seed: 492 }))
  assert.deepEqual(s.combat.stats, s.combat.statsFor(-1))
  assert.equal(s.combat.stats.atk, 150)
  const d = finish(s)
  assert.equal(d.rounds.length, 2)
  assert.equal(d.winner, 0)
  assert.equal(d.prize, undefined)
  assert.equal(p.data.gold, gold)
  assert.equal(s.partyMode, 'couch')
  assert.ok(s.leaveTrial())
  assert.ok(s.combat.stats.atk > 150)
})
for (const style of HERO_IDS)
  test(style + ' can earn a bronze medal once and continues with the original hero', () => {
    const p = new Profile(),
      s = new Session(p)
    const before = p.data.gold
    let wins = 0
    for (let i = 0; i < 2; i++) {
      assert.ok(s.startDuel({ mode: 'companion', style, opponent: 'frost', seed: 1339, grade: 0 }))
      const d = finish(s)
      assert.equal(d.winner, 0)
      wins++
      assert.equal(p.data.arena.medals[style], 1)
      assert.equal(!!d.prize, i === 0)
      assert.ok(s.leaveTrial())
      assert.equal(s.style, 'wind')
      assert.equal(p.data.gold, before + GRADES[0].gold)
      assert.ok(decodeSave(JSON.stringify(p.data)))
    }
    assert.equal(wins, 2)
  })
test('an exhibition after a disconnect never pays a medal, even with a knockout', () => {
  const p = new Profile(),
    s = new Session(p)
  assert.ok(s.startDuel({ mode: 'companion', opponent: 'frost', seed: 1339 }))
  s.duel!.exhibition = true
  const d = finish(s)
  assert.equal(d.winner, 0)
  assert.equal(d.prize, undefined)
  assert.equal(p.data.arena.medals.wind, 0)
})
test('synchronized 1v1 replays include all new rooms, hitstop, projectiles, marks and skill cooldowns', () => {
  const a = new Duel(3901, 'thunder', 'frost')
  const b = new Duel(3901, 'thunder', 'frost')
  let next = 0
  while (!a.done && a.frame < 14000) {
    const x = packInput(commands(a)),
      y = a.auto(1)
    const e = a.step(x, y)
    b.step(x, y)
    if (e.some((ev) => ev.type === 'duel-room')) next++
    if (a.frame % 60 === 0) assert.equal(a.checksum(), b.checksum())
  }
  assert.ok(a.done)
  assert.equal(next, a.rounds.length - 1)
  assert.equal(a.checksum(), b.checksum())
  assert.deepEqual(a.totals, b.totals)
  assert.deepEqual(a.wins, b.wins)
})
test('saved arena badges migrate from a prior game, and an invalid badge value is rejected', () => {
  const p = new Profile()
  const prior: any = structuredClone(p.data)
  delete prior.arena
  assert.deepEqual(decodeSave(JSON.stringify(prior))?.arena.medals, {
    wind: 0,
    frost: 0,
    thunder: 0,
    astral: 0,
  })
  p.data.arena.medals.wind = 8
  assert.equal(decodeSave(JSON.stringify(p.data)), null)
})
