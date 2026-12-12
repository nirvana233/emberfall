import assert from 'node:assert/strict'
import test from 'node:test'
import { Session } from '../src/game/session'
import { Profile } from '../src/progression/profile'
import { HERO_IDS } from '../src/game/content'

for (const style of HERO_IDS)
  test(style + ' can learn all three lessons by hitting each highlighted action once', () => {
    const s = new Session(new Profile())
    assert.ok(s.startDuel({ style, opponent: 'frost', mode: 'companion', training: true, seed: 42032 }))
    const d = s.duel!,
      guide = d.coach
    assert.ok(!guide.lesson)
    for (let index = 0; index < 3; index++) {
      assert.ok(s.practice('coach'))
      assert.equal(guide.index, index)
      const lesson = d.coach.lesson!
      assert.equal(guide.progress, 0)
      let waiting = 0
      for (let t = 0; t < 1300 && !guide.complete && !guide.failed; t++) {
        if (index === 0) {
          s.step({ attack: true })
          continue
        }
        const next = lesson.steps[guide.progress]
        if (guide.canAct(s.combat) && ++waiting >= 13) {
          s.step({ [next]: true })
          waiting = 0
        } else s.step({})
      }
      assert.ok(guide.complete, style + ' ' + lesson.title + ' step ' + guide.progress)
      for (let t = 0; t < 150; t++) s.step({})
      assert.ok(guide.complete)
      s.practice('reset')
      assert.equal(d.coach.lesson?.title, lesson.title)
      assert.equal(guide.progress, 0)
      assert.ok(!guide.failed)
    }
    s.practice('coach')
    assert.equal(d.coach.lesson, undefined)
  })
test('a hit by the wrong move fails the lesson, resetting makes a clean attempt possible', () => {
  const s = new Session(new Profile())
  s.startDuel({ mode: 'companion', opponent: 'thunder', training: true })
  s.practice('coach')
  s.step({ wave: true })
  for (let t = 0; t < 42; t++) s.step({})
  assert.ok(s.duel!.coach.failed)
  s.practice('reset')
  for (let t = 0; t < 120; t++) s.step({ attack: true })
  assert.ok(s.duel!.coach.complete)
})
