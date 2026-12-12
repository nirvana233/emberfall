import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import { Gamepads, neighbor, type StandardPad } from '../src/game/gamepad'
import { Controls, type Bind } from '../src/game/input'
import { Session } from '../src/game/session'
import { Profile } from '../src/progression/profile'
import { type HeroInput, unpackInput } from '../src/party/trial'
import type { MatchLink } from '../src/party/link'

function pad(index = 0) {
  const buttons = Array.from({ length: 17 }, () => ({ value: 0, pressed: false, touched: false }))
  const axes = [0, 0, 0, 0]
  const device: StandardPad = {
    index,
    id: 'Controller ' + index,
    connected: true,
    mapping: 'standard',
    axes,
    buttons,
  }
  function hold(...keys: number[]) {
    buttons.forEach((button, i) => {
      button.pressed = keys.includes(i)
      button.value = Number(button.pressed)
    })
  }
  return { device, axes, buttons, hold }
}

function fixture(t: TestContext) {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
  const first = pad(2)
  const devices: (StandardPad | null)[] = [null, null, first.device]
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: { getGamepads: () => devices },
  })
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'navigator', original)
    else Reflect.deleteProperty(globalThis, 'navigator')
  })
  const session = new Session(new Profile())
  const commands: Bind[] = []
  const controls = new Controls(session, (key) => {
    commands.push(key)
    if (key === 'hp' || key === 'mp') session.potion(key)
  })
  const sample = () => {
    controls.pollGamepads()
    return controls.sample()
  }
  return { first, devices, session, controls, commands, sample }
}

test('standard buttons map to actions and analog triggers work without a pressed flag', (t) => {
  const { first, sample, controls } = fixture(t)
  assert.equal(controls.label('jump'), 'C')
  const actions = [
    'jump',
    'dash',
    'attack',
    'rise',
    'spin',
    'rush',
    'wave',
    'slam',
    ,
    ,
    ,
    'ultimate',
  ] as const
  actions.forEach((action, i) => {
    if (!action) return
    first.hold(i)
    assert.deepEqual(sample(), { x: 0, y: 0, targetId: undefined, [action]: true })
    assert.ok(controls.held(action))
    assert.ok(controls.usingGamepad)
    assert.equal(controls.label(action), ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', , , , 'R3'][i])
  })
  first.hold()
  first.buttons[7].value = 0.73
  first.buttons[6].value = 0.1
  assert.ok(sample().slam)
  assert.ok(!controls.sample().wave)
  first.buttons[7].value = 0.48
  assert.ok(sample().slam)
  first.buttons[7].value = 0.12
  assert.ok(!sample().slam)
  assert.equal(controls.label('bag'), 'B')
})

test('stick dead zone, analog magnitude and D-pad override preserve two-axis movement', (t) => {
  const { first, sample, controls } = fixture(t)
  first.axes[0] = 0.09
  first.axes[1] = -0.12
  assert.equal(sample().x, 0)
  assert.equal(controls.sample().y, 0)
  assert.ok(!controls.usingGamepad)
  first.axes[0] = 0.58
  first.axes[1] = 0
  assert.ok(Math.abs(sample().x! - 0.5) < 1e-6)
  first.axes[0] = first.axes[1] = 1
  const { x, y } = sample()
  assert.ok(Math.abs(Math.hypot(x!, y!) - 1) < 1e-6)
  first.hold(12, 14)
  assert.deepEqual(sample(), { x: -1, y: -1, targetId: undefined })
  first.hold(13)
  assert.deepEqual(sample(), { x: 0, y: 1, targetId: undefined })
})

test('a short tap is buffered between simulation steps, held attacks repeat, and potions use edges', (t) => {
  const { first, sample, controls, session, commands } = fixture(t)
  first.hold(3)
  controls.pollGamepads(0)
  first.hold()
  controls.pollGamepads(8)
  assert.ok(controls.sample().rise)
  assert.ok(!controls.sample().rise)
  session.player.hp = 20
  session.player.mp = 10
  first.hold(2, 8, 10)
  for (let n = 0; n < 20; n++) assert.ok(sample().attack)
  assert.deepEqual(commands, ['hp', 'mp'])
  assert.ok(session.player.hp > 20 && session.player.mp > 10)
  first.hold()
  assert.ok(!sample().attack)
  first.hold(8)
  sample()
  assert.deepEqual(commands, ['hp', 'mp', 'mp'])
})

test('an accessible HUD activation lasts one simulation sample and cannot queue during a modal or load', (t) => {
  const { controls } = fixture(t)
  controls.tap('wave')
  assert.ok(controls.sample().wave)
  assert.ok(!controls.sample().wave)
  controls.blocked = true
  controls.tap('rush')
  controls.blocked = false
  controls.loading = true
  controls.tap('spin')
  controls.loading = false
  assert.deepEqual(controls.sample(), { x: 0, y: 0, targetId: undefined })
})

test('reset requires held controls to be released independently and confirm never leaks into a jump', (t) => {
  const { first, sample, session, controls, commands } = fixture(t)
  first.axes[0] = 1
  first.hold(2, 4, 9)
  sample()
  controls.reset()
  first.hold(2, 4, 9, 3)
  assert.deepEqual(sample(), { x: 0, y: 0, targetId: undefined, rise: true })
  first.hold()
  first.axes[0] = 0
  sample()
  session.phase = 'clear'
  first.hold(0)
  assert.ok(!sample().jump)
  assert.ok(!sample().jump)
  controls.reset()
  session.phase = 'ready'
  assert.ok(!sample().jump)
  first.hold()
  sample()
  first.hold(0)
  assert.ok(sample().jump)
  assert.deepEqual(commands, ['pause', 'confirm'])
})

test('buttons pressed behind a loading mask cannot fire on entry', (t) => {
  const { controls, first, sample, commands } = fixture(t)
  sample()
  controls.loading = true
  first.hold(0, 3, 8, 9, 14)
  controls.loading = false
  assert.deepEqual(sample(), { x: 0, y: 0, targetId: undefined })
  assert.deepEqual(commands, [])
  first.hold()
  sample()
  first.hold(3)
  assert.ok(sample().rise)
})

test('one couch pad drives 2P, two sort by physical index, and hotplug never moves a held attack to 1P', (t) => {
  const { first, devices, session, controls, sample, commands } = fixture(t)
  assert.ok(session.startTrial('couch', 'wind', 104))
  first.hold(2, 10, 8, 15)
  assert.ok(!sample().attack)
  assert.deepEqual(controls.samplePartner(), { x: 1, y: 0, attack: true, hp: true, mp: true })
  assert.deepEqual(commands, [])
  assert.ok(controls.partnerGamepad)
  assert.ok(!controls.usingGamepad)
  const last = pad(7)
  devices.unshift(last.device)
  assert.ok(!sample().attack)
  assert.ok(!controls.samplePartner().attack)
  assert.equal(controls.gamepadCount, 2)
  first.hold()
  sample()
  first.hold(4, 12)
  last.hold(5, 14)
  assert.deepEqual(sample(), { x: 0, y: -1, targetId: undefined, spin: true })
  assert.deepEqual(controls.samplePartner(), { x: -1, y: 0, rush: true })
  assert.ok(controls.usingGamepad)
  devices.length = 0
  assert.ok(!sample().spin)
  assert.ok(!controls.samplePartner().rush)
  assert.ok(!controls.partnerGamepad && !controls.usingGamepad)
})

test('an online guest sends the first controller into the local network stream only', (t) => {
  const { session, controls, first, devices } = fixture(t)
  const sent: HeroInput[] = []
  const link = {
    play: (_game: unknown, mask: number) => sent.push(unpackInput(mask)),
  } as unknown as MatchLink
  assert.ok(session.startTrial('online', 'wind', 104, 1, link))
  const extra = pad(6)
  extra.hold(3, 4)
  devices.push(extra.device)
  first.hold(2, 7, 15)
  controls.pollGamepads()
  assert.deepEqual(controls.samplePartner(), {})
  session.step(controls.sample())
  assert.deepEqual(sent, [{ x: 1, y: 0, targetId: undefined, attack: true, slam: true }])
  assert.equal(session.player.id, -1)
})

test('unavailable, forbidden, disconnected and nonstandard controllers leave no inputs behind', () => {
  const first = pad()
  let allowed = true
  const pads = new Gamepads(() => {
    if (!allowed) throw new DOMException('Gamepads disabled', 'SecurityError')
    return [null, { ...first.device, connected: false }, { ...first.device, mapping: '' }, first.device]
  })
  first.hold(2)
  pads.poll(false, false, 0)
  assert.equal(pads.count, 1)
  assert.ok(pads.local.has('attack'))
  allowed = false
  pads.poll(false, false, 1)
  assert.equal(pads.count, 0)
  assert.ok(!pads.local.has('attack'))
  allowed = true
  first.hold()
  pads.poll(false, false, 2100)
  assert.equal(pads.count, 1)
  assert.doesNotThrow(() => new Gamepads().poll(false, false, 0))
})

test('menu movement repeats by elapsed time and held buttons cannot confirm across a transition', () => {
  const first = pad()
  const pads = new Gamepads(() => [first.device])
  first.hold(0, 9)
  assert.equal(pads.poll(false, false, 0), 'back')
  assert.equal(pads.poll(false, true, 1), undefined)
  first.hold(13)
  assert.equal(pads.poll(false, true, 10), 'down')
  assert.equal(pads.poll(false, true, 300), undefined)
  assert.equal(pads.poll(false, true, 330), 'down')
  assert.equal(pads.poll(false, true, 441), undefined)
  assert.equal(pads.poll(false, true, 448), 'down')
  first.hold(0)
  assert.equal(pads.poll(false, true, 500), 'confirm')
  assert.equal(pads.poll(false, true, 600), undefined)
  pads.poll(false, false, 700)
  assert.ok(!pads.local.has('jump'))
  first.hold(1)
  assert.equal(pads.poll(false, true, 800), 'back')
  pads.reset(true)
  first.hold(9)
  assert.equal(pads.poll(false, true, 900), undefined)
})

test('near-diagonal stick jitter cannot bounce menu focus between two axes', () => {
  const first = pad()
  const pads = new Gamepads(() => [first.device])
  first.axes[0] = 0.8
  first.axes[1] = 0.7
  assert.equal(pads.poll(false, true, 0), 'right')
  first.axes[0] = 0.7
  first.axes[1] = 0.74
  assert.equal(pads.poll(false, true, 33), undefined)
  first.axes[0] = 0.02
  assert.equal(pads.poll(false, true, 66), 'down')
})

test('menu navigation selects a geometric neighbor across rows and unequal button widths', () => {
  const box = (left: number, top: number, width = 130) => ({ left, top, width, height: 45 })
  const boxes = [box(0, 0, 280), box(0, 70), box(150, 70), box(0, 130), box(150, 130)]
  assert.equal(neighbor(boxes, 0, 'down'), 1)
  assert.equal(neighbor(boxes, 1, 'right'), 2)
  assert.equal(neighbor(boxes, 2, 'down'), 4)
  assert.equal(neighbor(boxes, 4, 'right'), 4)
  assert.equal(neighbor(boxes, 4, 'left'), 3)
  assert.equal(neighbor(boxes, 2, 'up'), 0)
})

test('between rounds held attacks continue, but movement, skills and menu resets do not carry over', (t) => {
  const { first, controls, sample } = fixture(t)
  first.hold(2, 3, 15)
  const initial = sample()
  assert.ok(initial.attack && initial.rise && initial.x)
  controls.reset(true)
  const next = sample()
  assert.ok(next.attack)
  assert.equal(next.x, 0)
  assert.ok(!next.rise)
  controls.reset()
  assert.ok(!sample().attack)
  first.hold()
  assert.ok(!sample().attack)
  first.hold(2)
  assert.ok(sample().attack)
  first.hold()
  assert.ok(!sample().attack)
  controls.reset(true)
  assert.ok(!sample().attack)
})
