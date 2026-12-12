import { strict as assert } from 'node:assert'
import test from 'node:test'
import type Phaser from 'phaser'
import { Resources } from '../src/game/resources'
import { Session } from '../src/game/session'
import { Profile } from '../src/progression/profile'
import { HERO_IDS } from '../src/game/content'

test('changing heroes and modes retains at most three combat sheets and can return to the first hero', () => {
  const s = new Session(new Profile())
  const active = new Set<string>()
  const seen = new Set<string>()
  const atlases = new Set(['hero', 'frost', 'astral', 'thunder', 'foes', 'tide'])
  const runners = ['hero', 'frost', 'astral', 'thunder']
  const scene = {
    textures: {
      exists: (key: string) => active.has(key),
      remove: (key: string) => active.delete(key),
    },
  } as unknown as Phaser.Scene
  const assets = new Resources(scene, s)
  function enter(...expected: string[]) {
    assets.limitAtlases()
    for (const key of assets.missing()) {
      if (atlases.has(key)) {
        seen.add(key)
        active.add(key)
        if (runners.includes(key)) active.add('stride-' + key)
      }
    }
    assert.ok([...active].filter((key) => atlases.has(key)).length <= 3)
    for (const key of runners) {
      assert.equal(active.has('stride-' + key), active.has(key), 'orphaned run sheet for ' + key)
    }
    for (const key of expected) assert.ok(active.has(key), 'missing ' + key)
  }
  for (const hero of HERO_IDS) {
    s.changeHero(hero)
    enter(hero === 'wind' ? 'hero' : hero, 'foes')
  }
  assert.ok(s.startDuel({ mode: 'companion', style: 'frost', opponent: 'wind' }))
  enter('frost', 'hero')
  assert.ok(s.leaveTrial())
  enter('astral', 'foes')
  s.profile.data.sea[0] = 0
  assert.ok(s.start(0, 0, 'sea'))
  enter('astral', 'tide')
  assert.ok(s.startTrial('couch', 'astral', 610, 0, undefined, 'thunder'))
  enter('astral', 'thunder', 'foes')
  s.leaveTrial()
  enter('astral', 'tide')
  assert.ok(s.changeHero('wind').ok)
  enter('hero', 'tide')
  assert.deepEqual(seen, atlases)
})
