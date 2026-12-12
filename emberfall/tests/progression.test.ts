import { strict as assert } from 'node:assert'
import test from 'node:test'
import { Profile, SAVE, MAX_SAVE_BYTES, decodeSave, type Save } from '../src/progression/profile'
import { MAX_GEAR, MAX_LEVEL, MAX_PLUS, MAX_SKILL, sellPrice, skillPrice } from '../src/progression/equipment'
import { Session, POTION_TICKS } from '../src/game/session'
import { TRIAL_REWARD } from '../src/party/trial'

const memory = () => {
  let raw = ''
  return {
    getItem: (key: string) => (key === SAVE ? raw : null),
    setItem: (key: string, s: string) => {
      assert.equal(key, SAVE)
      raw = s
    },
  }
}
const damage = (s: Session) => {
  s.player.hp = 20
  s.player.mp = 1
}
function firstRoom(s: Session) {
  for (let i = 0; i < 1600 && s.phase !== 'clear'; i++) s.step({ attack: true })
  assert.equal(s.phase, 'clear')
}
test('the original first-chapter save migrates and the upgraded save round-trips', () => {
  const storage = memory()
  const p = new Profile(storage)
  const base = p.data as Partial<Save>
  delete base.style
  delete base.sea
  delete base.seaBest
  delete (base.run as Partial<Save['run']>).realm
  p.data.stats.victories = 2
  p.save()
  const q = new Profile(storage)
  assert.equal(q.style, 'wind')
  assert.equal(q.run.realm, 'sky')
  assert.ok(q.unlocked(0, 0, 'sea'))
  assert.ok(!q.unlocked(0, 1, 'sea'))
  const session = new Session(q)
  assert.ok(session.changeHero('frost').ok)
  firstRoom(session)
  assert.deepEqual(decodeSave(storage.getItem(SAVE)!), q.data)
  const next = new Session(new Profile(storage))
  assert.equal(next.style, 'frost')
  assert.equal(next.phase, 'clear')
  assert.equal(next.combat.foes.length, 0)
  assert.ok(next.next())
  assert.equal(next.area, 1)
})
test('a malformed or partial import cannot be used as a checkpoint', () => {
  const d = new Profile().data
  const invalid = [
    {},
    null,
    { ...d, level: MAX_LEVEL + 1 },
    { ...d, version: 2 },
    { ...d, items: [] },
    { ...d, claimed: [1, 1] },
    { ...d, run: { ...d.run, claimed: [100] } },
    { ...d, run: { ...d.run, realm: 'sea' } },
    { ...d, style: 'unknown' },
    { ...d, settings: { ...d.settings, sfx: -1 } },
    { ...d, run: { ...d.run, phase: 'won' } },
    { ...d, items: [...d.items, d.items[0]] },
    { ...d, items: [{ ...d.items[0], tier: 42 }, ...d.items.slice(1)] },
  ]
  for (const value of invalid) assert.equal(decodeSave(JSON.stringify(value)), null)
  assert.equal(decodeSave('}'.repeat(MAX_SAVE_BYTES + 1)), null)
  assert.equal(decodeSave('{"corrupt":'), null)
  assert.deepEqual(decodeSave(JSON.stringify(d)), d)
})
test('a denied storage API does not block play or a manual backup', () => {
  const p = new Profile({
    getItem() {
      throw Error('disabled')
    },
    setItem() {
      throw Error('disabled')
    },
  })
  assert.ok(!p.persistent)
  const s = new Session(p)
  firstRoom(s)
  assert.equal(p.data.level, 2)
  assert.ok(!p.persistent)
  const dest = new Session(new Profile(memory()))
  assert.ok(dest.restore(decodeSave(JSON.stringify(p.data))!))
  assert.equal(dest.phase, 'clear')
  assert.equal(dest.profile.data.level, 2)
  assert.equal(dest.profile.data.items.length, p.data.items.length)
})
test('a loaded checkpoint never pays twice for a kill or a completed quest', () => {
  const store = memory(),
    s = new Session(new Profile(store))
  for (let i = 0; i < 800 && !s.run.kills; i++) s.step({ attack: true })
  assert.ok(s.run.kills >= 1 && s.phase === 'combat')
  const resumed = new Session(new Profile(store))
  assert.equal(resumed.combat.foes.length, 3 - s.run.kills)
  firstRoom(resumed)
  assert.equal(resumed.run.kills, 3)
  assert.equal(resumed.run.gold, 84)
  assert.equal(resumed.run.xp, 100)
  assert.equal(resumed.profile.data.stats.kills, 3)
  assert.equal(resumed.profile.data.gold, 464)
  assert.ok(resumed.profile.claimQuest(0).ok)
  const again = new Profile(store)
  assert.ok(!again.claimQuest(0).ok)
  assert.equal(again.data.gold, 544)
  assert.ok(!again.claimQuest(5).ok)
  assert.ok(again.bag.some((g) => g.tier === 2 && g.slot === 'weapon'))
})
test('equipment cannot be sold while worn, enhancing caps and buying never charges a full bag', () => {
  const p = new Profile(memory())
  p.data.gold = 50000
  const original = p.active('weapon')
  assert.ok(!p.sell(original.id).ok)
  assert.ok(p.buyItem('weapon', 3).ok)
  assert.ok(p.equip(p.bag[0].id).ok)
  assert.equal(p.stats.atk, 120)
  for (let n = 0; n < MAX_PLUS; n++) assert.ok(p.enhance(p.active('weapon').id).ok)
  assert.equal(p.stats.atk, 144)
  const before = p.data.gold
  assert.ok(!p.enhance(p.active('weapon').id).ok)
  assert.equal(p.data.gold, before)
  assert.ok(p.sell(original.id).ok)
  assert.equal(p.data.gold, before + sellPrice(original))
  for (let i = 0; i < MAX_GEAR; i++) assert.ok(p.addItem('boots', 1))
  const full = p.data.gold
  assert.ok(!p.buyItem('charm', 2).ok)
  assert.equal(p.data.gold, full)
  const s = new Session(p)
  firstRoom(s)
  assert.ok(s.run.gold >= 84 + sellPrice({ id: 0, slot: 'weapon', tier: 2, plus: 0 }))
  assert.equal(p.bag.length, MAX_GEAR)
})
test('a skill reset returns spent points exactly once and never refunds gold', () => {
  const p = new Profile(memory())
  assert.ok(p.learn('rise').ok)
  assert.ok(!p.learn('wave').ok)
  assert.equal(p.data.gold, 380 - skillPrice(1))
  assert.ok(p.resetSkills().ok)
  assert.equal(p.data.points, 1)
  assert.ok(!p.resetSkills().ok)
  assert.equal(p.data.points, 1)
  p.addXP(1000000)
  p.data.gold = 10000
  assert.equal(p.data.level, MAX_LEVEL)
  assert.equal(p.data.points, MAX_LEVEL)
  for (let i = 1; i < MAX_SKILL; i++) assert.ok(p.learn('wave').ok)
  const before = p.data.gold
  assert.ok(!p.learn('wave').ok)
  assert.ok(p.resetSkills().ok)
  assert.equal(p.data.points, MAX_LEVEL)
  assert.equal(p.data.gold, before)
})
test('potions, retreat, resume and revival respect inventory and recovery rules', () => {
  const s = new Session(new Profile(memory()))
  assert.ok(!s.potion('hp').ok)
  assert.equal(s.stock.hp, 5)
  damage(s)
  assert.ok(s.potion('hp').ok)
  assert.ok(s.potion('mp').ok)
  assert.ok(!s.potion('hp').ok)
  assert.equal(s.cooldown.hp, POTION_TICKS)
  assert.equal(s.stock.hp, 4)
  assert.equal(s.stock.mp, 3)
  s.retreat()
  assert.ok(s.town)
  assert.ok(s.resume())
  assert.equal(s.player.hp, s.player.maxHp)
  assert.ok(!s.start(1, 0))
  for (let round = 0; round < 2; round++) {
    s.step({ x: 1 })
    damage(s)
    for (let i = 0; i < 600 && s.phase !== 'defeat'; i++) s.step({})
    assert.equal(s.phase, 'defeat')
    assert.equal(s.getUpCost, round ? 100 : 0)
    assert.ok(s.revive().ok)
    assert.ok(!s.revive().ok)
    assert.ok(s.player.hp > 0)
  }
  assert.equal(s.profile.data.gold, 280)
})
test('a local trial suspends the exact encounter and never merges trial health or inventory', () => {
  const store = memory(),
    s = new Session(new Profile(store))
  s.step({ attack: true })
  damage(s)
  s.potion('hp')
  const previous = s.combat,
    age = s.age,
    timers = { ...s.cooldown },
    before = structuredClone(s.profile.data)
  assert.ok(s.startTrial('couch', 'frost', 428))
  assert.ok(!s.startTrial('couch'))
  assert.ok(!s.changeHero('wind').ok)
  assert.ok(!s.start(0, 0))
  for (let i = 0; i < 167; i++) s.step({ attack: true }, { x: 1 })
  damage(s)
  assert.ok(s.potion('hp').ok)
  s.step({}, {})
  assert.equal(s.stock.hp, 2)
  s.save()
  assert.deepEqual(new Profile(store).data, before)
  assert.ok(s.leaveTrial())
  assert.ok(!s.leaveTrial())
  assert.equal(s.combat, previous)
  assert.equal(s.phase, 'combat')
  assert.equal(s.age, age)
  assert.deepEqual(s.cooldown, timers)
  assert.deepEqual(s.profile.data, before)
})
test('a victory in the optional trial commits one shared-profile reward, including on reload', () => {
  const store = memory(),
    s = new Session(new Profile(store))
  const startingGold = s.profile.data.gold
  s.startTrial('companion', 'wind', 7291)
  for (let i = 0; i < 6000 && !s.finished; i++)
    s.step({
      attack: true,
      rush: i % 150 === 0,
      spin: i % 187 === 0,
      wave: i % 269 === 0,
      hp: i % 120 === 0 && s.player.hp < 920,
      ultimate: i % 73 === 0,
    })
  assert.equal(s.phase, 'won')
  for (let i = 0; i < 200; i++) s.step({})
  const p = new Profile(store)
  assert.equal(p.data.gold, startingGold + TRIAL_REWARD.gold)
  assert.ok(p.data.level > 1)
  assert.equal(p.run.kills, 0)
  assert.equal(p.run.phase, 'ready')
  assert.ok(s.leaveTrial())
  assert.equal(s.player.maxHp, s.profile.stats.maxHp)
})
test('leaving the town directly for the next open gate makes a single room transition', () => {
  const p = new Profile()
  p.run.phase = 'clear'
  p.data.highest[0] = 1
  p.data.inTown = true
  let rooms = 0
  const s = new Session(p, (e) => {
    if (e.type === 'room') rooms++
  })
  assert.ok(!s.next())
  assert.ok(s.next(true))
  assert.equal(rooms, 1)
  assert.equal(s.area, 1)
  assert.equal(s.phase, 'ready')
  assert.equal(p.data.inTown, false)
  assert.ok(!s.next(true))
})

test('a stale page can be exported, but cannot roll back a newer save even before a storage event', () => {
  const storage = memory()
  const first = new Profile(storage)
  first.save()
  const old = new Profile(storage)
  const passive = new Profile(storage)
  first.data.style = 'astral'
  first.data.level = 2
  first.data.gold = 633
  first.save()
  const latest = storage.getItem(SAVE)
  old.data.gold = 72
  old.save()
  assert.ok(old.stale && !old.persistent)
  assert.equal(storage.getItem(SAVE), latest)
  old.data.gold++
  old.save()
  assert.equal(decodeSave(JSON.stringify(old.data))?.gold, 73)
  passive.checkStorage()
  assert.ok(passive.stale)
  passive.save()
  assert.equal(storage.getItem(SAVE), latest)
  const loaded = new Profile(storage)
  assert.equal(loaded.data.gold, 633)
  assert.equal(loaded.style, 'astral')
  assert.ok(!loaded.stale && loaded.persistent)
})

test('an earlier three-hero save keeps its medals while gaining the fourth hero', () => {
  const d = new Profile().data
  d.arena.medals.frost = 5
  Reflect.deleteProperty(d.arena.medals, 'astral')
  const result = decodeSave(JSON.stringify(d))
  assert.deepEqual(result?.arena.medals, { wind: 0, frost: 5, thunder: 0, astral: 0 })
})

test('returning from any challenge waits for input even during an enemy warning', () => {
  const s = new Session(new Profile())
  s.step({ x: 1 })
  for (let i = 0; i < 600 && !s.combat.telegraphs.length; i++) s.step({})
  assert.ok(s.combat.telegraphs.length > 0)
  for (const start of [
    () => s.enterTower(false),
    () => s.startTrial('companion', 'wind', 91),
    () => s.startDuel({ mode: 'companion', style: 'frost', opponent: 'wind', training: true }),
  ]) {
    const c = s.combat,
      tick = c.tick,
      hp = c.hero.hp,
      age = s.age
    const warning = structuredClone(c.telegraphs)
    assert.ok(start())
    assert.ok(!s.awaitingInput)
    assert.ok(s.leaveTrial())
    assert.ok(s.awaitingInput)
    for (let i = 0; i < 300; i++) s.step({ x: 0, y: 0 })
    assert.equal(s.combat, c)
    assert.equal(c.tick, tick)
    assert.equal(s.age, age)
    assert.equal(c.hero.hp, hp)
    assert.deepEqual(c.telegraphs, warning)
  }
  s.step({ dash: true })
  assert.equal(s.awaitingInput, false)
  assert.equal(s.player.motion, 'dash')
})
