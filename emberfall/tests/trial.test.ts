import assert from 'node:assert/strict'
import { test } from 'node:test'
import { FOE_INFO, type Skill } from '../src/combat'
import {
  BUTTON_MASK,
  companion,
  MAX_INPUT,
  packInput,
  Trial,
  TRIAL_DURATION,
  TRIAL_SUPPLY_CD,
  unpackInput,
  validInput,
  type HeroInput,
  type Seat,
} from '../src/party/trial'

function step(game: Trial, aiSeat: Seat, human: number, ally = companion(game, aiSeat)) {
  return aiSeat === 0 ? game.step(ally, human) : game.step(human, ally)
}

test('the input word preserves both axes, every button and a selected enemy', () => {
  const input: HeroInput = {
    x: -1,
    y: 1,
    targetId: 31,
    attack: true,
    dash: true,
    jump: true,
    hp: true,
    mp: true,
    rise: true,
    rush: true,
    spin: true,
    slam: true,
    wave: true,
    ultimate: true,
  }
  const command = packInput(input)
  assert.equal(command & BUTTON_MASK, BUTTON_MASK)
  assert.ok(validInput(command))
  assert.deepEqual(unpackInput(command), input)
  assert.deepEqual(unpackInput(packInput({ x: 2, y: -3 })), { x: 1, y: -1, targetId: undefined })
  for (const invalid of [1.2, -1, Infinity, NaN, null, '123', MAX_INPUT + 1]) assert.ok(!validInput(invalid))
})

test('an inactive companion regroups, waits and resumes on input from either seat', () => {
  for (const aiSeat of [0, 1] as const) {
    const game = new Trial(104)
    const player = aiSeat === 0 ? 1 : 0
    const [a, b] = game.combat.heroes
    const gap = () => Math.hypot(a.x - b.x, a.y - b.y)
    const stale = packInput({ targetId: 2 })
    for (let i = 0; i < game.delay; i++) step(game, aiSeat, 0)
    assert.ok(gap() > 130)
    for (let i = 0; i < 20; i++) {
      const command = companion(game, aiSeat)
      assert.equal(command & BUTTON_MASK, 0)
      assert.equal(unpackInput(command).targetId, undefined)
      const before = gap()
      step(game, aiSeat, stale, command)
      assert.ok(gap() <= before)
    }
    assert.ok(gap() <= 130)
    assert.equal(companion(game, aiSeat), 0)
    assert.ok(!game.active(player))

    step(game, aiSeat, packInput({ x: 1 }), 0)
    for (let i = 0; i < 269; i++) step(game, aiSeat, stale, 0)
    assert.ok(game.active(player))
    assert.ok(unpackInput(companion(game, aiSeat)).targetId)
    step(game, aiSeat, stale, 0)
    assert.ok(!game.active(player))
    assert.equal(companion(game, aiSeat) & BUTTON_MASK, 0)
    step(game, aiSeat, packInput({ attack: true }), 0)
    assert.ok(unpackInput(companion(game, aiSeat)).targetId)
  }
})

test('a rescue preserves an active leader through the full seven seconds, then waits for new input', () => {
  for (const aiSeat of [0, 1] as const) {
    const game = new Trial(2)
    const player = aiSeat === 0 ? 1 : 0
    game.combat.heroes[player].hp = 1
    // Read the AI decision during the rescue without letting it finish the room early.
    for (let i = 0; i < 600 && game.rescue[player] < 0; i++) step(game, aiSeat, packInput({ x: 1 }), 0)
    assert.equal(game.rescue[player], 420)
    for (let i = 0; i < 420; i++) {
      assert.ok(unpackInput(companion(game, aiSeat)).targetId)
      step(game, aiSeat, 0, 0)
    }
    assert.equal(game.revives, 1)
    assert.ok(!game.active(player))
    assert.equal(companion(game, aiSeat) & BUTTON_MASK, 0)
  }
})

test('the trial cannot complete itself for an absent or one-tap player', () => {
  for (const aiSeat of [0, 1] as const) {
    for (const tap of [false, true]) {
      const game = new Trial(104)
      for (let i = 0; i < TRIAL_DURATION + 1200 && !game.done; i++) {
        const human = tap && game.elapsed === 1 ? packInput({ attack: true }) : 0
        step(game, aiSeat, human)
      }
      assert.equal(game.phase, 'defeat')
      if (!tap) assert.equal(game.damage, 0)
    }
  }
})

test('a held potion spends one charge for the correct seat and leaves its ally untouched', () => {
  const game = new Trial(104)
  const use = packInput({ hp: true, mp: true })
  for (let i = 0; i < game.delay; i++) game.step(0, use)
  assert.deepEqual(game.stock[1], { hp: 3, mp: 2 })
  const guest = game.combat.partner!
  guest.hp = 1
  guest.mp = 0
  game.step(0, use)
  assert.deepEqual(game.stock[1], { hp: 3, mp: 2 })
  game.step(0, 0)
  const events = game.step(0, use)
  assert.deepEqual(
    events.filter((e) => e.type === 'team-heal').map((e) => e.seat),
    [1, 1],
  )
  assert.equal(guest.hp, 731)
  assert.ok(guest.mp > 120 && guest.mp < 121)
  assert.deepEqual(game.stock, [
    { hp: 3, mp: 2 },
    { hp: 2, mp: 1 },
  ])
  assert.deepEqual(game.cooldowns[1], { hp: TRIAL_SUPPLY_CD, mp: TRIAL_SUPPLY_CD })
  game.step(0, 0)
  game.step(0, use)
  assert.deepEqual(game.stock[1], { hp: 2, mp: 1 })
})

test('only active combat uses the trial timer and expiry stops all further simulation', () => {
  const game = new Trial(104)
  for (let i = 0; i < game.delay - 1; i++) game.step(0, 0)
  assert.equal(game.elapsed, 0)
  game.step(0, 0)
  assert.equal(game.elapsed, 1)
  game.elapsed = TRIAL_DURATION - 1
  const events = game.step(0, 0)
  assert.equal(events.filter((e) => e.type === 'team-failure').length, 1)
  assert.equal(game.phase, 'defeat')
  const checksum = game.checksum()
  assert.deepEqual(game.step(1, 1), [])
  assert.equal(game.checksum(), checksum)
})

test('a player with sampled movement, skills and potions clears the tuned trial alongside either AI seat', () => {
  const skills: Skill[] = ['spin', 'wave', 'rush', 'slam', 'rise', 'ultimate']
  for (const aiSeat of [0, 1] as const) {
    const game = new Trial(104, 'wind')
    const player = aiSeat === 0 ? 1 : 0
    const damage = [0, 0]
    let round = -1
    let skill = 0
    let held = 0
    for (let frame = 0; frame < TRIAL_DURATION + 1200 && !game.done; frame++) {
      if (round !== game.round) {
        round = game.round
        assert.equal(game.realm, round === 2 ? 'sea' : 'sky')
        for (const foe of game.combat.foes) {
          const base = FOE_INFO[foe.kind]
          assert.equal(foe.maxHp, Math.round(base.hp * [1.55, 2.4, 2.8][round]))
          assert.equal(foe.atk, Math.round(base.atk * [1.6, 2.35, 2.7][round]))
        }
      }
      if (frame % 9 === 0) {
        const h = game.combat.heroes[player]
        const target = game.combat.foes.find((f) => f.hp > 0)
        const dx = target ? target.x - h.x : 0
        const dy = target ? target.y - h.y : 0
        const input: HeroInput = {
          x: Math.abs(dx) > 107 ? Math.sign(dx) : 0,
          y: Math.abs(dy) > 32 ? Math.sign(dy) : 0,
          attack: true,
          targetId: target?.id,
          hp: h.hp < h.maxHp * 0.44 && !game.cooldowns[player].hp,
        }
        if (frame % 45 === 0) input[skills[skill++ % skills.length]] = true
        held = packInput(input)
      }
      for (const event of step(game, aiSeat, held)) {
        if (event.type === 'hit' && event.kind !== 'hero') damage[-event.sourceId] += event.damage
      }
    }
    assert.equal(game.phase, 'won')
    assert.equal(game.kills, 12)
    assert.equal(round, 2)
    assert.ok(damage.every((n) => n > 0))
    assert.ok(game.stock[player].hp < 3)
    assert.deepEqual(game.step(held, held), [])
  }
})
