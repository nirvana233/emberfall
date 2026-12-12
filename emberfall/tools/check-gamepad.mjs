import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { chromium } from 'playwright'

// Run against the development or production server with its online room endpoint.
// The only simulated device API lives in these isolated browser contexts.
const base = process.env.BASE_URL ?? 'http://127.0.0.1:3000/'
const browser = await chromium.launch({
  executablePath:
    process.env.CHROME_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
  args: [
    '--disable-webgl',
    '--disable-dev-shm-usage',
    '--disable-renderer-backgrounding',
    '--disable-background-timer-throttling',
    '--disable-backgrounding-occluded-windows',
  ],
})
const errors = []
const keys = {
  A: 0,
  B: 1,
  X: 2,
  Y: 3,
  LB: 4,
  RB: 5,
  LT: 6,
  RT: 7,
  Start: 9,
  R3: 11,
  Up: 12,
  Down: 13,
  Left: 14,
  Right: 15,
}

async function controller() {
  const page = await browser.newPage({ locale: 'zh-CN', viewport: { width: 1280, height: 720 } })
  page.setDefaultTimeout(8000)
  page.on('pageerror', (error) => errors.push(error.message))
  await page.addInitScript(() => {
    const pads = [0, 1].map((index) => ({
      id: 'Standard ' + index,
      index,
      mapping: 'standard',
      connected: index === 0,
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
    }))
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => pads })
    window.addEventListener('keydown', (e) => {
      if (!e.isTrusted) throw new Error('Gamepad emitted a synthetic keyboard event')
    })
  })
  const loaded = () => page.waitForSelector('#loading', { state: 'detached', timeout: 25000 })
  await page.goto(base)
  await loaded()
  await page.evaluate(() => document.fonts.ready)
  async function hold(first = [], second) {
    await page.evaluate(
      async (buttons) => {
        navigator.getGamepads().forEach((pad, i) => {
          pad.connected = !!buttons[i]
          pad.buttons.forEach((button, id) => {
            button.pressed = !!buttons[i]?.includes(id)
            button.value = Number(button.pressed)
          })
        })
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
      },
      [first.map((key) => keys[key]), second?.map((key) => keys[key])],
    )
  }
  // Deliver one pressed and one released poll per tap. Under CPU contention,
  // two animation frames can otherwise exceed the menu's hold-repeat delay.
  const tap = (...actions) =>
    page.evaluate(
      (codes) =>
        new Promise((resolve, reject) => {
          const read = navigator.getGamepads
          const restore = () => Object.defineProperty(navigator, 'getGamepads', { value: read })
          const timer = setTimeout(() => {
            restore()
            reject(new Error('Game stopped polling the simulated pad'))
          }, 15000)
          const queue = codes.flatMap((key) => [key, -1])
          Object.defineProperty(navigator, 'getGamepads', {
            value: () => {
              const pads = read()
              const active = queue.shift()
              pads[0].buttons.forEach((button, i) => {
                button.pressed = i === active
                button.value = Number(button.pressed)
              })
              if (!queue.length) {
                restore()
                clearTimeout(timer)
                resolve()
              }
              return pads
            },
          })
        }),
      actions.map((action) => keys[action]),
    )
  const focus = () =>
    page.evaluate(() => {
      const el = document.activeElement
      return el.dataset.do ?? el.dataset.volume ?? el.id
    })
  const battle = async (target) => {
    const deadline = Date.now() + 24000
    let move = 0
    while (Date.now() < deadline && !(await page.locator(target).count())) {
      await hold(['X', ['LT', 'RB', 'LB', 'RT', 'Y', 'R3'][move++ % 6]])
      await page.waitForTimeout(125)
    }
    await hold()
    assert.ok(await page.locator(target).count(), 'Did not reach ' + target)
  }
  return { page, hold, tap, focus, battle, loaded }
}

async function adventure() {
  const { page, tap, hold, focus, battle, loaded } = await controller()
  await tap('Start', 'Down', 'Down', 'Down', 'A', 'Left')
  assert.equal(await focus(), 'master')
  const volume = page.locator('[data-volume="master"]')
  const before = Number(await volume.inputValue())
  await tap('Left')
  assert.equal(Number(await volume.inputValue()), before - 5)
  await tap('Right', 'B', 'Start')
  assert.equal(await page.locator('#key-jump kbd').textContent(), 'A')
  await page.keyboard.press('Escape')
  assert.equal(await page.locator('#key-jump kbd').textContent(), 'C')
  await tap('B')
  await page.keyboard.press('k')
  await page.locator('[data-do="respec"]').focus()
  await hold(['A', 'Right'])
  await page.waitForSelector('.confirm-layer')
  await page.waitForTimeout(460)
  assert.equal(await focus(), 'cancel', 'Held direction escaped into a confirmation dialog')
  await hold()
  await tap('Right')
  assert.equal(await focus(), 'respec-now')
  await tap('B', 'Start')
  await page.locator('#key-wave').focus()
  await page.keyboard.press('Enter')
  await page.waitForSelector('#key-wave.cooling')
  assert.equal(await page.locator('#overlay:not([hidden])').count(), 0)
  const location = await page.locator('#location').textContent()
  await battle('#exit:not([hidden])')
  assert.equal(await page.locator('#exit kbd').textContent(), 'A')
  await tap('A')
  await loaded()
  await page.waitForFunction(
    (previous) => document.querySelector('#location').textContent !== previous,
    location,
  )
  await tap('Start', 'Down', 'Down', 'Down', 'Down', 'Right', 'A')
  assert.equal(await focus(), 'tower-start')
  await tap('A')
  await loaded()
  await battle('.blessing-card')
  await tap('Right')
  const choice = page.locator('.blessing-card').nth(1)
  assert.equal(await focus(), await choice.getAttribute('data-do'))
  const name = await choice.locator('h3').textContent()
  await tap('A')
  await loaded()
  await tap('Start', 'Down', 'A')
  assert.ok((await page.locator('.boon-list').textContent()).includes(name))
  await page.close()
  console.log('Pad prompts, menus, portal, tower blessing and boon review passed')
}

async function couch() {
  const { page, tap, hold, loaded } = await controller()
  await tap('Start', 'Down', 'A', 'Left', 'A', 'A')
  await loaded()
  await page.waitForSelector('#trial-timer')
  await hold(['X', 'LB'])
  await page.waitForFunction(() => !!document.querySelector('#ally-spin-cd')?.textContent)
  assert.equal(await page.locator('#key-spin.cooling').count(), 0)
  assert.equal(await page.locator('#key-jump kbd').textContent(), 'K')
  await hold([], [])
  // Let the partner finish spinning before the next, non-repeatable skill press.
  await page.waitForTimeout(1050)
  await hold(['X', 'RB'], ['X', 'RT'])
  await page.waitForFunction(
    () =>
      document.querySelector('#key-rush.cooling') && !!document.querySelector('#ally-slam-cd')?.textContent,
  )
  assert.equal(await page.locator('#key-jump kbd').textContent(), 'A')
  await hold([], ['Start'])
  await page.waitForSelector('.panel-pause')
  await hold([], [])
  await hold([], ['B'])
  await page.waitForSelector('#overlay', { state: 'hidden' })
  await page.close()
  console.log('One-pad couch partner, hotplug, two-pad combat and 2P pause passed')
}

async function online() {
  const [host, guest] = await Promise.all([controller(), controller()])
  const frames = []
  guest.page.on('websocket', (socket) => {
    if (!socket.url().includes('/party/')) return
    socket.on('framereceived', ({ payload }) => {
      const message = JSON.parse(payload.toString())
      if (message.kind === 'frames') frames.push(...message.inputs)
    })
  })
  await host.tap('Start', 'Down', 'A', 'Right', 'A')
  const code = await host.page.locator('#party-code').textContent()
  assert.match(code, /^\d{6}$/)
  await guest.tap('Start', 'Down', 'A', 'Right', 'Right')
  assert.equal(await guest.focus(), 'join-number')
  await guest.tap('A', 'Up', 'B')
  assert.equal(await guest.page.locator('#join-number').inputValue(), '')
  await guest.tap('A')
  for (const digit of code) {
    const n = Number(digit)
    await guest.tap(...Array(Math.min(n, 10 - n)).fill(n <= 5 ? 'Up' : 'Down'), 'A')
  }
  assert.equal(await guest.focus(), 'join')
  assert.equal(await guest.page.locator('#join-number').inputValue(), code)
  await guest.tap('A')
  for (const peer of [host, guest]) {
    await peer.page.waitForSelector('#trial-timer')
    await peer.loaded()
    await peer.page.waitForFunction(() =>
      document.querySelector('#trial-timer')?.textContent.startsWith('03:'),
    )
  }
  await Promise.all([host.hold(['X', 'LT']), guest.hold(['X', 'RB'])])
  await guest.page.waitForFunction(() => !!document.querySelector('#key-rush.cooling'))
  await guest.tap('Start')
  await host.page.waitForFunction(() =>
    document.querySelector('#trial-message')?.textContent.includes('已暂停'),
  )
  assert.ok(
    frames.some((mask, i) => i % 2 === 0 && mask === 129 && frames[i + 1] === 17),
    'Expected synchronized host attack + wave and guest attack + rush',
  )
  console.log(
    'Controller-only room creation, digit editing, joining, simultaneous online play and shared pause passed',
  )
}

try {
  await adventure()
  await couch()
  await online()
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
