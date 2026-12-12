import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { Session } from '../src/game/session'
import { HERO_IDS } from '../src/game/content'
import { Tower, createTower, SEALS, TOWER_TOP, type Blessing } from '../src/game/tower'
import { decodeSave, Profile } from '../src/progression/profile'
import { play } from './helpers/player'

function climb(s: Session) {
  const t = s.tower!
  for (let frame = 0; !s.finished && frame < 7200; frame++) s.step(play(s.combat))
  assert.ok(t.cleared)
  return t
}
test('star choice survives a backup, pays once, and changes only the next ascent floor', () => {
  const p = new Profile()
  const s = new Session(p)
  const main = s.combat
  s.step({ x: 1 })
  const before = structuredClone(s.run)
  assert.ok(s.enterTower(false, 345))
  assert.ok(!s.startTrial('companion'))
  assert.ok(!s.changeHero('frost').ok)
  assert.ok(!s.start(0, 0))
  assert.ok(!s.chooseBlessing('flame'))
  const t = climb(s)
  assert.equal(s.phase, 'choice')
  assert.equal(t.options.length, 3)
  assert.equal(new Set(t.options).size, 3)
  assert.equal(t.finish(s.combat, p), undefined)
  const saved = decodeSave(JSON.stringify(p.data))
  assert.ok(saved)
  const reward = p.data.gold
  const next = new Session(new Profile())
  assert.ok(next.restore(saved))
  assert.ok(next.enterTower())
  assert.deepEqual(next.tower!.options, t.options)
  assert.equal(next.profile.data.gold, reward)
  assert.equal(next.phase, 'choice')
  assert.ok(!next.chooseBlessing(SEALS.find((id) => !t.options.includes(id))!))
  const option = t.options[0]
  assert.ok(next.chooseBlessing(option))
  assert.ok(!next.chooseBlessing(option))
  assert.equal(next.profile.data.gold, reward)
  assert.equal(next.area, 1)
  assert.equal(next.tower!.count(option), 1)
  assert.ok(s.leaveTrial())
  assert.equal(s.combat, main)
  assert.deepEqual(s.run, before)
})
test('leaving a floor resumes at its entrance with independent potions and no duplicated drops', () => {
  const p = new Profile()
  const s = new Session(p)
  s.enterTower(false, 313)
  const t = climb(s)
  s.chooseBlessing(t.options[0])
  const checkpoint = structuredClone(p.data.tower.checkpoint)!
  s.player.hp = 25
  assert.ok(s.potion('hp').ok)
  assert.equal(s.stock.hp, checkpoint.stock.hp - 1)
  assert.equal(p.data.hp, 5)
  assert.ok(s.leaveTrial())
  assert.ok(s.enterTower())
  assert.deepEqual(s.tower!.run, checkpoint)
  assert.ok(s.player.hp > 25)
  assert.equal(s.stock.hp, checkpoint.stock.hp)
  s.player.hp = 1
  s.step({ x: 1 })
  for (let i = 0; i < 800 && !s.finished; i++) s.step({})
  assert.equal(s.phase, 'defeat')
  assert.ok(!s.revive().ok)
  assert.equal(p.data.tower.checkpoint, undefined)
  assert.equal(p.data.tower.best, 1)
  s.leaveTrial()
  assert.equal(s.phase, 'ready')
})
test('a hero with a full sigil set receives its combat stats, consumable and passive effects', () => {
  const p = new Profile()
  const save = createTower('thunder', 897)
  save.picked = ['sun', 'aegis', 'lens', 'bell', 'crown', 'moon', 'comet', 'spring', 'flame']
  save.completed = 10
  save.life = 0.12
  save.mana = 0.33
  const tower = new Tower(save)
  const c = tower.combat(p.stats)
  assert.ok(c.stats.atk > p.stats.atk && c.stats.maxHp > p.stats.maxHp && c.stats.maxMp > p.stats.maxMp)
  assert.ok(c.stats.def > p.stats.def && c.stats.crit > p.stats.crit && c.stats.speed > p.stats.speed)
  assert.equal(c.stats.skills.wave, p.stats.skills.wave + 1)
  assert.ok(tower.options.some((b) => ['vial', 'spring', 'aegis'].includes(b)))
  const oldHp = c.hero.hp
  const position = { x: 20, y: 20, z: 0, dir: 1 } as const
  tower.observe({ kind: 'hero', id: 0, type: 'perfect', ...position }, c)
  assert.ok(c.hero.hp > oldHp)
  const previous = c.hero.hp
  tower.observe(
    {
      ...position,
      kind: 'grunt',
      id: 2,
      type: 'hit',
      move: 'slash3',
      sourceId: 0,
      damage: 32,
      armor: false,
      kill: false,
      launch: false,
      crit: false,
      combo: 10,
    },
    c,
  )
  assert.ok(c.hero.hp > previous)
  c.hero.cooldowns.wave = 200
  tower.observe({ ...position, kind: 'hero', type: 'action', id: 0, motion: 'wave' }, c)
  assert.equal(c.hero.cooldowns.wave, 170)
  const reward = tower.options[0]
  assert.ok(tower.choose(reward))
  assert.ok(tower.run.rage >= 90 && tower.run.life >= 0.46)
  const corrupted = structuredClone(p.data)
  corrupted.tower.checkpoint = { ...save, picked: ['fake' as Blessing] }
  assert.equal(decodeSave(JSON.stringify(corrupted)), null)
})
for (const style of HERO_IDS)
  test(style + ' can clear all 12 floors with distinct blessings and three gear drops', () => {
    const p = new Profile()
    p.data.style = style
    const s = new Session(p)
    const gold = p.data.gold
    s.enterTower(false, 89537)
    for (let i = 0; i < TOWER_TOP; i++) {
      const t = climb(s)
      assert.equal(t.index, i)
      assert.equal(p.data.tower.best, i + 1)
      assert.ok(decodeSave(JSON.stringify(p.data)))
      if (i < TOWER_TOP - 1) {
        assert.equal(s.phase, 'choice')
        const offer = t.options
        assert.equal(new Set(offer).size, 3)
        assert.ok(s.chooseBlessing(offer.find((x) => x === 'sun' || x === 'comet') ?? offer[0]))
      }
    }
    assert.equal(s.phase, 'won')
    assert.equal(p.data.tower.checkpoint, undefined)
    assert.equal(p.data.tower.wins, 1)
    assert.equal(p.data.tower.time, s.tower!.run.ticks)
    assert.equal(p.data.gold, gold + s.tower!.run.gold)
    assert.deepEqual(
      p.bag.map((g) => g.tier),
      [2, 3, 4],
    )
    assert.ok(s.leaveTrial())
    assert.equal(s.phase, 'ready')
  })
test('restarting the tower keeps a suspended solo character and loads exactly one new room', () => {
  const p = new Profile()
  p.data.tower.checkpoint = createTower('frost', 9)
  let loads = 0
  const s = new Session(p, (e) => {
    if (e.type === 'room') loads++
  })
  const original = s.combat
  assert.ok(!s.retryTower())
  s.enterTower()
  assert.equal(s.player.style, 'frost')
  assert.ok(!s.retryTower())
  s.player.hp = 1
  s.step({ x: 1 })
  for (let i = 0; i < 800 && !s.finished; i++) s.step({})
  assert.equal(s.phase, 'defeat')
  assert.ok(s.retryTower())
  assert.equal(loads, 2)
  assert.equal(s.player.style, 'frost')
  assert.equal(s.player.hp, s.player.maxHp)
  assert.equal(s.area, 0)
  assert.ok(s.leaveTrial())
  assert.equal(s.player.style, 'wind')
  assert.equal(s.combat, original)
})
