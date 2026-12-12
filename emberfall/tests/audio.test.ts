import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { sound, type Cue } from '../src/audio'
import { astralClips, clips, frostClips, loops, thunderClips } from '../src/audio/manifest'
import { Combat } from '../src/combat'

test('each decoded music loop has front and rear handles, cue regions never overlap', () => {
  const duration = (name: string) => {
    const file = readFileSync(new URL('../public/sound/' + name + '.mp3', import.meta.url))
    assert.equal(file.toString('latin1', 0, 3), 'ID3')
    // The first MPEG-1 Layer III frame follows the sync-safe ID3 length.
    const offset = 10 + file.subarray(6, 10).reduce((n, b) => n * 128 + b, 0)
    const rates = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320]
    const kbps = rates[file[offset + 2] >> 4]
    assert.ok(kbps > 0)
    return (file.length - offset) / (kbps * 125)
  }
  for (const [track, [start, end]] of Object.entries(loops)) {
    assert.ok(start > 0 && end > start)
    assert.ok(Math.abs(duration(track) - (end + start)) < 0.15)
  }
  const names = new Set<string>()
  for (const [bank, atlas] of Object.entries({
    events: clips,
    frost: frostClips,
    thunder: thunderClips,
    astral: astralClips,
  })) {
    let end = 0
    for (const [name, takes] of Object.entries(atlas)) {
      assert.ok(!names.has(name), 'duplicate sound cue ' + name)
      names.add(name)
      for (const [offset, length] of takes) {
        assert.ok(offset >= end && length > 0)
        end = offset + length
      }
    }
    const seconds = duration(bank)
    assert.ok(end < seconds && seconds - end < 0.15)
  }
})

test('the audio module is safe without a DOM or audio hardware', () => {
  sound.unlock()
  sound.music('day')
  sound.play('swing')
  sound.pause(true)
  sound.pause(false)
  sound.music('none')
})

test('combat routes missed swings, contact and the final ultimate hit separately', (t) => {
  const cues: Cue[] = []
  t.mock.method(sound, 'play', (cue: Cue) => {
    cues.push(cue)
  })
  const sim = new Combat({ rage: 100, stats: { crit: 0 } })
  const tick = (input = {}) => {
    for (const event of sim.step(input)) sound.combat(event)
  }
  tick({ attack: true })
  for (let i = 0; i < 30; i++) tick()
  assert.ok(cues.includes('swing'))
  assert.ok(!cues.includes('hit'))
  cues.length = 0
  sim.spawn('grunt', sim.hero.x + 83, sim.hero.y, { hp: 20000 })
  tick({ ultimate: true })
  assert.deepEqual(cues, ['ultimate'])
  for (let i = 0; i < 100; i++) tick()
  assert.ok(cues.includes('hit'))
  assert.ok(cues.indexOf('finish') > cues.lastIndexOf('flurry'))
  assert.equal(cues.filter((c) => c === 'finish').length, 1)
})

test('frost and wind use independent slashes in the same frame', (t) => {
  const cues: Cue[] = []
  t.mock.method(sound, 'play', (cue: Cue) => {
    cues.push(cue)
  })
  const sim = new Combat({ style: 'wind', partner: { style: 'frost' } })
  for (const event of sim.step({ attack: true }, { attack: true })) {
    sound.combat(event, 0, sim.heroes.find((h) => h.id === event.id)?.style)
  }
  assert.deepEqual(cues.sort(), ['iceSwing', 'swing'])
  // Shared monster sounds must not change when fighting as the second sword.
  sound.combat(
    {
      type: 'strike',
      kind: 'grunt',
      id: 1,
      x: 42,
      y: 400,
      z: 0,
      dir: -1,
      attack: 'slash',
      motion: 'attack',
      index: 0,
      final: true,
    },
    0.6,
    'frost',
  )
  assert.equal(cues.at(-1), 'swing')
})

test('the glacial finisher and every fourth-hit shatter follow the simulation', (t) => {
  const cues: Cue[] = []
  t.mock.method(sound, 'play', (cue: Cue) => {
    cues.push(cue)
  })
  const sim = new Combat({ style: 'frost', realm: 'sea', rage: 100, stats: { crit: 0 } })
  sim.spawn('grunt', sim.hero.x + 81, sim.hero.y, { hp: 20000 })
  for (let tick = 0; tick < 103; tick++) {
    for (const event of sim.step({ ultimate: tick === 0 })) {
      sound.combat(event, 0, 'frost')
      if (event.type === 'hit' && event.shatter) sound.play('freeze')
    }
  }
  assert.equal(cues[0], 'iceUltimate')
  assert.equal(cues.filter((c) => c === 'iceCut').length, 8)
  assert.equal(cues.filter((c) => c === 'iceHit').length, 9)
  assert.equal(cues.filter((c) => c === 'freeze').length, 2)
  assert.equal(cues.filter((c) => c === 'iceFinish').length, 1)
  assert.ok(cues.indexOf('iceFinish') > cues.lastIndexOf('iceCut'))
})

test('lion fists and kicks follow the hero, leaving co-op and foe sounds independent', (t) => {
  const cues: Cue[] = []
  t.mock.method(sound, 'play', (cue: Cue) => {
    cues.push(cue)
  })
  const sim = new Combat({ style: 'thunder', partner: { style: 'frost' } })
  for (const event of sim.step({ attack: true }, { attack: true })) {
    sound.combat(event, 0, sim.heroes.find((h) => h.id === event.id)?.style)
  }
  assert.deepEqual(cues.sort(), ['iceSwing', 'lionJab'])
  cues.length = 0
  const hero = { kind: 'hero', id: 0, x: 42, y: 400, z: 0, dir: 1 } as const
  const foe = { ...hero, kind: 'grunt', id: 1 } as const
  const hit = {
    ...foe,
    type: 'hit',
    sourceId: 0,
    move: 'slash2',
    crit: false,
    armor: false,
    launch: false,
    kill: false,
    combo: 1,
    damage: 5,
  } as const
  for (const motion of ['slash2', 'slash3', 'aerial', 'jump', 'dash'] as const) {
    sound.combat({ ...hero, type: 'action', motion }, -0.48, 'thunder')
  }
  sound.combat({ ...hero, type: 'land' }, -0.48, 'thunder')
  sound.combat({ ...hero, type: 'perfect' }, -0.48, 'thunder')
  assert.deepEqual(cues, [
    'lionCross',
    'lionKick',
    'lionDive',
    'lionJump',
    'lionDash',
    'lionLand',
    'lionParry',
  ])
  cues.length = 0
  sound.combat(hit, 0.3, 'thunder')
  sound.combat({ ...hit, move: 'aerial' }, 0.3, 'thunder')
  sound.combat({ ...hit, move: 'slash3', armor: true }, 0.3, 'thunder')
  sound.combat({ ...hit, move: 'spin', armor: true, crit: true }, 0.3, 'thunder')
  sound.combat({ ...hit, ...hero, sourceId: foe.id, move: 'slash' }, -0.3, 'thunder')
  sound.combat(
    { ...foe, type: 'strike', attack: 'slash', motion: 'attack', index: 0, final: true },
    0.3,
    'thunder',
  )
  sound.combat({ ...foe, type: 'land' }, 0.3, 'thunder')
  assert.deepEqual(cues, ['lionHit', 'lionBoot', 'lionArmor', 'lionCrit', 'lionHurt', 'swing', 'land'])
})

test('lion flurries and finishers follow active frames through hit-stop', (t) => {
  const cues: Cue[] = []
  t.mock.method(sound, 'play', (cue: Cue) => {
    cues.push(cue)
  })
  const sequences = {
    rise: ['lionUpper'],
    rush: ['lionRush', ...Array(3).fill('lionBeat')],
    spin: ['lionSpin', ...Array(6).fill('lionWhirl')],
    slam: ['lionRise', 'lionSlam'],
    wave: ['lionWave'],
    ultimate: ['lionUltimate', ...Array(8).fill('lionStrike'), 'lionFinish'],
  }
  for (const [move, expected] of Object.entries(sequences)) {
    cues.length = 0
    const sim = new Combat({ style: 'thunder', rage: 100, stats: { crit: 0 } })
    sim.spawn('grunt', sim.hero.x + 81, sim.hero.y, { hp: 20000 })
    for (let tick = 0; tick < 115; tick++) {
      for (const event of sim.step({ [move]: tick === 0 })) {
        if (event.kind === 'hero' && (event.type === 'action' || event.type === 'strike')) {
          sound.combat(event, 0, 'thunder')
        }
      }
    }
    assert.deepEqual(cues, expected)
  }
})

test('each charge has a distinct response, then one discharge jumps to two more positions', (t) => {
  const cues: Cue[] = []
  const positions: number[] = []
  t.mock.method(sound, 'play', (cue: Cue, pan: number) => {
    cues.push(cue)
    if (cue === 'thunder' || cue === 'lionArc2' || cue === 'lionArc3') positions.push(pan)
  })
  const responses = [['lionCharge1'], ['lionCharge2'], ['lionCharge3'], ['thunder', 'lionArc2', 'lionArc3']]
  for (const [charge, expected] of responses.entries()) {
    cues.length = 0
    const sim = new Combat({ style: 'thunder', charge, stats: { crit: 0 } })
    for (const dx of [81, 295, 497]) sim.spawn('grunt', sim.hero.x + dx, sim.hero.y, { hp: 20000 })
    for (let tick = 0; tick < 20; tick++) {
      for (const event of sim.step({ rise: tick === 0 })) {
        if (event.type !== 'hit') continue
        const pan = (event.x - sim.hero.x) / 600
        sound.combat(event, pan, 'thunder')
        if (event.charge === 0) sound.play('thunder', pan)
      }
    }
    assert.deepEqual(cues, ['lionHit', ...expected])
  }
  assert.ok(positions[0] < positions[1] && positions[1] < positions[2])
})

test('starfire casting, release and collision are independent, including a whiff and a duel', (t) => {
  let tick = 0
  const heard: Array<{ cue: Cue; tick: number }> = []
  t.mock.method(sound, 'play', (cue: Cue) => heard.push({ cue, tick }))
  for (const room of ['empty', 'monsters', 'duel']) {
    heard.length = 0
    const sim = new Combat({
      style: 'astral',
      stats: { crit: 0 },
      x: 385,
      duel: room === 'duel',
      partner: room === 'duel' ? { style: 'wind', x: 765 } : undefined,
    })
    if (room === 'monsters') {
      for (const dx of [400, 505]) sim.spawn('grunt', sim.hero.x + dx, sim.hero.y, { hp: 20000 })
    }
    for (tick = 0; tick < 85; tick++) {
      for (const event of sim.step({ attack: tick < 48 })) {
        const who = event.type === 'hit' ? event.sourceId : event.id
        if (who === sim.hero.id) sound.combat(event, 0.2, 'astral')
      }
    }
    const ticksOf = (cue: Cue) => heard.filter((e) => e.cue === cue).map((e) => e.tick)
    assert.equal(ticksOf('starFocus').length, 2)
    assert.ok(ticksOf('starFocus')[0] < ticksOf('starShot')[0])
    assert.ok(ticksOf('starFocus')[1] < ticksOf('starPair')[0])
    assert.ok(ticksOf('starCharge')[0] < ticksOf('starVolley')[0])
    if (room === 'empty') {
      assert.ok(!heard.some((e) => e.cue === 'starHit' || e.cue === 'starNova' || e.cue === 'reflux'))
    } else {
      assert.ok(ticksOf('starShot')[0] < ticksOf('starHit')[0])
      assert.ok(ticksOf('starVolley')[0] < ticksOf('starNova')[0])
      assert.deepEqual(ticksOf('reflux'), [ticksOf('starNova')[0]])
      assert.ok(!ticksOf('starHurt').length)
    }
  }
})

test('the mage releases her phoenix on the first pulse and finishes after the eighth', (t) => {
  const cues: Cue[] = []
  t.mock.method(sound, 'play', (cue: Cue) => cues.push(cue))
  const sequences = {
    rise: ['starRise', 'starPillar'],
    rush: ['starRush', ...Array(3).fill('starStep')],
    spin: ['starSpin', ...Array(6).fill('starVortex')],
    slam: ['starSummon', 'starMeteor'],
    wave: ['starWave', 'starComet'],
    ultimate: ['starChant', 'starPhoenix', ...Array(8).fill('starFeather'), 'starFinish'],
  }
  for (const [move, expected] of Object.entries(sequences)) {
    cues.length = 0
    const sim = new Combat({ style: 'astral', rage: 100, stats: { crit: 0 } })
    sim.spawn('grunt', sim.hero.x + 205, sim.hero.y, { hp: 20000 })
    for (let tick = 0; tick < 112; tick++) {
      for (const event of sim.step({ [move]: tick === 0 })) {
        if (event.kind === 'hero' && (event.type === 'action' || event.type === 'strike')) {
          sound.combat(event, 0, 'astral')
        }
      }
    }
    assert.deepEqual(cues, expected)
  }
})

test('aerial magic, reactions, and simultaneous co-op actions keep their own voices', (t) => {
  const cues: Cue[] = []
  t.mock.method(sound, 'play', (cue: Cue) => cues.push(cue))
  const sim = new Combat({ style: 'thunder', partner: { style: 'astral' } })
  for (const e of sim.step({ attack: true }, { attack: true })) {
    sound.combat(e, 0, sim.heroes.find((h) => h.id === e.id)?.style)
  }
  assert.deepEqual(cues.sort(), ['lionJab', 'starFocus'])
  cues.length = 0
  const actor = { id: -1, kind: 'hero', x: 331, y: 540, z: 0, dir: 1 } as const
  const hit = {
    type: 'hit',
    ...actor,
    sourceId: 1,
    move: 'bolt',
    crit: false,
    kill: false,
    armor: false,
    combo: 1,
    damage: 13,
    launch: false,
  } as const
  sound.combat({ ...actor, type: 'action', motion: 'aerial' }, -0.3, 'astral')
  sound.combat({ ...actor, type: 'strike', motion: 'aerial', index: 0, final: true }, -0.3, 'astral')
  sound.combat({ ...actor, type: 'land' }, -0.3, 'astral')
  sound.combat({ ...actor, type: 'perfect' }, -0.3, 'astral')
  sound.combat(hit, -0.3, 'astral')
  sound.combat({ ...hit, id: 1, kind: 'grunt', sourceId: -1, move: 'wave', armor: true }, 0.3, 'astral')
  sound.combat(
    { ...hit, id: 1, kind: 'grunt', sourceId: -1, move: 'slash3', crit: true, reflux: true },
    0.3,
    'astral',
  )
  assert.deepEqual(cues, [
    'starGlide',
    'starDive',
    'starLand',
    'starParry',
    'starHurt',
    'starArmor',
    'starCrit',
    'reflux',
  ])
})
