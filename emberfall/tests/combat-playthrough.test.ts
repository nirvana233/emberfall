import { play } from './helpers/player'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Combat, FOE_INFO, skillsFor, type Foe, type Input, type Skill } from '../src/combat'
import { LOOT_VALUE, MODES, STAGES, TIDE_STAGES, type Stage } from '../src/game/content'
import { Session } from '../src/game/session'
import { Profile } from '../src/progression/profile'
import { companion, packInput, Trial, TRIAL_DURATION, TRIAL_ROUTE } from '../src/party/trial'

function playRoute(session: Session, stages: Stage[]) {
  for (let frame = 0; frame < 60 * 180 && !session.finished; frame++) {
    if (session.phase === 'clear') assert.ok(session.next())
    session.step(play(session.combat))
  }
  assert.equal(session.phase, 'won', session.stage.title)
  assert.equal(
    session.run.kills,
    stages.reduce((sum, stage) => sum + stage.waves.flat().length, 0),
  )
  assert.equal(session.run.revives, 0)
  assert.ok(session.run.dodges > 0)
  assert.ok(session.run.combo >= 15)
}

test('a fresh save can finish every wave and unlock each difficulty without revives', (t) => {
  t.mock.method(Math, 'random', () => 103 / 0x40000000)
  const profile = new Profile({ getItem: () => null, setItem: () => {} })
  const session = new Session(profile)
  for (let mode = 0; mode < MODES.length; mode++) {
    if (mode > 0) assert.ok(session.start(0, mode))
    playRoute(session, STAGES)
  }
})

test('both heroes can unlock the sea, reload the save and complete both campaigns in every mode', (t) => {
  t.mock.method(Math, 'random', () => 103 / 0x40000000)
  for (const style of ['wind', 'frost'] as const) {
    let raw: string | null = null
    const storage = {
      getItem: () => raw,
      setItem: (_key: string, value: string) => {
        raw = value
      },
    }
    let session = new Session(new Profile(storage))
    assert.ok(!session.start(0, 0, 'sea'))
    if (style === 'frost') assert.ok(session.changeHero(style).ok)
    for (let mode = 0; mode < MODES.length; mode++) {
      assert.ok(session.start(0, mode, 'sky'))
      playRoute(session, STAGES)
      session = new Session(new Profile(storage))
      assert.ok(session.start(0, mode, 'sea'))
      assert.equal(session.combat.hero.style, style)
      assert.equal(session.combat.realm, 'sea')
      playRoute(session, TIDE_STAGES)
      assert.ok(session.profile.best('sea')[mode] > 0)
    }
  }
})

test('two independent input streams clear every encounter as a wind and frost team', () => {
  const profiles = [new Profile(), new Profile()]
  const attackers = new Set<number>()
  const dodges = new Set<number>()
  for (const [realm, stages] of [
    ['sky', STAGES],
    ['sea', TIDE_STAGES],
  ] as const) {
    for (const stage of stages) {
      const room = new Combat({
        seed: 104,
        realm,
        difficulty: stage.danger,
        minY: 492,
        maxY: 676,
        y: 592,
        rage: 35,
        style: 'wind',
        stats: profiles[0].stats,
        partner: { style: 'frost', stats: profiles[1].stats, rage: 35 },
      })
      for (const wave of stage.waves) {
        for (const [kind, x, y] of wave) {
          const hp = Math.round(FOE_INFO[kind].hp * stage.danger * 1.55)
          room.spawn(kind, x, y, { hp })
        }
        for (let frame = 0; frame < 60 * 90 && !room.cleared && !room.defeated; frame++) {
          const events = room.step(play(room), play(room, room.partner!))
          for (const e of events) {
            if (e.type === 'hit' && e.kind !== 'hero') attackers.add(e.sourceId)
            if (e.type === 'perfect') dodges.add(e.id)
            if (e.type !== 'death' || e.kind === 'hero') continue
            const xp = LOOT_VALUE[e.kind][1]
            profiles.forEach((profile, i) => {
              if (profile.addXP(xp)) {
                room.setStats(profile.stats, -i)
                room.heal(140, 45, -i)
              }
            })
          }
        }
        assert.ok(room.cleared && !room.defeated, stage.title)
        for (let frame = 0; frame < 88; frame++) room.step()
      }
      assert.equal(room.kills, stage.waves.flat().length)
    }
  }
  assert.deepEqual(attackers, new Set([0, -1]))
  assert.deepEqual(dodges, new Set([0, -1]))
})

test('the boss can be cleared without taking damage using normal end-of-run stats', () => {
  const stage = STAGES.at(-1)!
  const room = new Combat({
    seed: 101,
    difficulty: stage.danger,
    stats: { atk: 125, maxHp: 1450, def: 66 },
    rage: 35,
  })
  for (const [kind, x, y] of stage.waves[0]) room.spawn(kind, x, y)
  for (let frame = 0; frame < 60 * 60 && !room.cleared; frame++) room.step(play(room))
  assert.ok(room.cleared)
  assert.equal(room.damageTaken, 0)
  assert.ok(room.perfectDodges > 0)
})

test('packed commands replay the three-room companion trial with matching checksums', () => {
  const local = new Trial(104, 'frost')
  const peer = new Trial(104, 'frost')
  let host = 0
  const contributors = new Set<number>()
  for (let t = 0; t < TRIAL_DURATION + 1200 && !local.done; t++) {
    // Sample leader decisions every 150 ms. The partner uses the shipped AI.
    if (t % 9 === 0) {
      const room = local.combat
      const hp = room.hero.hp < room.hero.maxHp * 0.46 && !local.cooldowns[0].hp
      host = packInput({ ...play(room), hp })
    }
    const guest = companion(local, 1)
    const events = local.step(host, guest)
    peer.step(host, guest)
    for (const e of events) {
      if (e.type === 'hit' && e.kind !== 'hero') contributors.add(e.sourceId)
    }
    assert.equal(local.checksum(), peer.checksum())
  }
  assert.equal(local.phase, 'won')
  assert.equal(peer.phase, 'won')
  assert.equal(
    local.kills,
    TRIAL_ROUTE.reduce((count, stage) => count + stage.waves.flat().length, 0),
  )
  assert.deepEqual(contributors, new Set([0, -1]))
})

test('a surviving ally can keep the encounter running during the seven-second rescue', () => {
  const trial = new Trial(2)
  let fallenAt = 0
  let rescuedAt = 0
  for (let t = 0; t < TRIAL_DURATION && !trial.done && !rescuedAt; t++) {
    const partner = trial.combat.partner!
    const steer = packInput({
      x: partner.x < 1630 ? 1 : 0,
      y: Math.round(trial.elapsed / 100) % 2 === 1 ? 1 : -1,
      dash: trial.elapsed % 59 === 0,
      hp: partner.hp < 1060 && !trial.cooldowns[1].hp,
    })
    for (const event of trial.step(0, steer)) {
      if (event.type === 'death' && event.id === 0) fallenAt = trial.elapsed
      if (event.type === 'team-revive' && event.seat === 0) rescuedAt = trial.elapsed
    }
  }
  assert.ok(fallenAt > 0)
  assert.equal(rescuedAt - fallenAt, 7 * 60)
  assert.ok(trial.combat.hero.hp > 0 && trial.combat.hero.invulnerable > 0)
})
