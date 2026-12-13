/** Test the mobile HUD in a simulated touch browser, including simultaneous contacts. */
import { chromium } from 'playwright'
import { strict as assert } from 'node:assert'
import { existsSync } from 'node:fs'
import { mkdir } from 'node:fs/promises'
const base = process.env.BASE_URL ?? 'http://127.0.0.1:3000/'
const shots = process.env.CAPTURES
if (shots) await mkdir(shots, { recursive: true })
const browser = await chromium.launch({
  executablePath:
    process.env.CHROME_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
  args: [
    '--enable-unsafe-swiftshader',
    '--disable-dev-shm-usage',
    ...(process.env.WEBGL ? [] : ['--disable-webgl']),
  ],
})
const p = await browser.newPage({
  hasTouch: true,
  isMobile: true,
  viewport: { width: 390, height: 844 },
  locale: 'zh-CN',
})
p.setDefaultTimeout(8500)
const touch = await p.context().newCDPSession(p)
const errors = []
p.on('pageerror', (e) => errors.push(e.message))
p.on('response', (r) => {
  if (r.status() >= 400) errors.push(r.status() + ' ' + r.url())
})
p.on('console', (m) => {
  if (['warning', 'error'].includes(m.type()) && !m.text().includes('GPU stall'))
    errors.push(m.text().slice(0, 220))
})
const wait = (ms) => p.waitForTimeout(ms)
const snap = async (name) => {
  if (shots) await p.screenshot({ path: shots + '/touch-' + name + '.png' })
}
const loaded = async () => {
  await p.waitForSelector('#loading', { state: 'detached', timeout: 25000 })
  await p.evaluate(() => document.fonts.ready)
}
const tap = (sel) => p.locator(sel).first().tap()
const act = (code) => tap('[data-do="' + code + '"]')
async function checkFullscreen() {
  const isFullscreen = () => p.evaluate(() => !!document.fullscreenElement)
  await tap('#pause-toggle')
  await act('close')
  assert.equal(await isFullscreen(), false, 'Menus must not trigger fullscreen')
  await tap('.stick')
  await p.waitForFunction(() => document.fullscreenElement === document.documentElement)
  await tap('#fullscreen-toggle')
  await p.waitForFunction(() => !document.fullscreenElement)
  await tap('.stick')
  await wait(200)
  assert.equal(await isFullscreen(), false, 'Leaving fullscreen must disable automatic re-entry')
}
async function checkToolbarResize() {
  // Model a browser toolbar changing the visible area without dispatching a window resize.
  const bar = await p.addStyleTag({ content: '#app.phone { height: calc(100dvh - 48px) }' })
  const fit = (height) =>
    p.waitForFunction((h) => document.querySelector('#world canvas').clientHeight === h, height)
  await fit(342)
  const attack = await p.locator('#key-attack').boundingBox()
  assert.equal(attack.width, attack.height)
  assert.ok(attack.y + attack.height <= 342)
  await bar.evaluate((el) => el.remove())
  await fit(390)
}
const point = async (sel, id) => {
  const box = await p.locator(sel).first().boundingBox()
  assert.ok(box, sel + ' is visible')
  const { width, height, x, y } = box
  return { x: Math.round(x + width / 2), y: Math.round(y + height / 2), id }
}
async function send(type, ...touchPoints) {
  await touch.send('Input.dispatchTouchEvent', { type, touchPoints })
  // Browsers can coalesce pointer moves until the next rendered frame.
  if (type === 'touchMove') await p.evaluate(() => new Promise((resolve) => requestAnimationFrame(resolve)))
}
async function checkHud(width, height, rotated = false) {
  await p.setViewportSize({ width, height })
  await wait(160)
  assert.deepEqual(
    await p.locator('#app').evaluate((el) => [el.clientWidth, el.clientHeight]),
    rotated ? [height, width] : [width, height],
  )
  const phone = Math.min(width, height) < 600
  assert.equal(await p.locator('#app.phone').count(), Number(phone))
  if (phone) {
    const skills = await p.locator('.skill-row .slot').evaluateAll(
      (buttons, rotated) =>
        buttons.map((button) => {
          const b = button.getBoundingClientRect()
          return rotated ? [b.top / innerHeight, b.left] : [b.left / innerWidth, b.top]
        }),
      rotated,
    )
    assert.equal(skills.length, 6)
    assert.ok(
      skills.every(([x]) => x > 0.6),
      'All skills should be within right-thumb reach',
    )
    assert.ok(new Set(skills.map(([, y]) => y)).size > 2, 'Skills should form an arc')
  }
  const blocked = await p.evaluate(() => {
    const selectors = ['.status', '.area', '.stick', '#pause-toggle', '.basic', '.skill.slot', '.shortcut']
    return [...document.querySelectorAll(selectors.join(','))].flatMap((el) => {
      const b = el.getBoundingClientRect(),
        top = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)
      if (
        !b.width ||
        !b.height ||
        b.x < -0.5 ||
        b.y < -0.5 ||
        b.right > innerWidth + 0.5 ||
        b.bottom > innerHeight + 0.5 ||
        !el.contains(top)
      )
        return [el.id || el.className]
      return []
    })
  })
  await snap(width + 'x' + height)
  assert.deepEqual(blocked, [], 'Unreachable controls on ' + width + 'x' + height + ': ' + blocked.join(', '))
}
async function checkStick(rotated) {
  const stick = await point('.stick', 1)
  const attack = await point('#key-attack', 2)
  const right = rotated ? { ...stick, y: stick.y + 27 } : { ...stick, x: stick.x + 27 }
  const down = rotated ? { ...stick, x: stick.x - 27 } : { ...stick, y: stick.y + 27 }
  const axis = (name) => p.locator('.stick').evaluate((el, key) => el.style.getPropertyValue(key), name)
  await send('touchStart', right)
  assert.deepEqual(await point('.stick', 1), right, 'A press inside the original ring also recenters it')
  assert.equal(parseFloat(await axis('--sx')), 0)
  await send('touchEnd')
  await send('touchStart', stick)
  await send('touchMove', down)
  assert.ok(parseFloat(await axis('--sy')) > 5)
  await send('touchMove', right)
  await send('touchStart', right, attack)
  await p.waitForSelector('#key-attack.pressed')
  assert.ok(parseFloat(await axis('--sx')) > 5)
  assert.equal(parseFloat(await axis('--sy')), 0)
  assert.deepEqual(await point('.stick', 1), stick, 'Small drags keep the base in place')
  const horizontal = rotated ? 'y' : 'x'
  const swipe = (distance) => ({ ...stick, [horizontal]: stick[horizontal] + distance })
  await send('touchMove', swipe(135), attack)
  const shift = (await point('.stick', 1))[horizontal] - stick[horizontal]
  const radius = (await p.locator('.stick').boundingBox()).width / 2
  assert.ok(Math.abs(shift + radius - 135) < 1, 'Base should follow after the thumb crosses the rim')
  assert.ok(await p.locator('#key-attack.pressed').count())
  await snap(rotated ? 'rotated-multitouch' : 'multitouch')
  await send('touchMove', swipe(55), attack)
  assert.ok(parseFloat(await axis('--sx')) < 0, 'Reverse without returning to the original center')
  await send('touchEnd')
  await p.waitForSelector('#key-attack.pressed', { state: 'hidden' })
  assert.equal(await axis('--sx'), '')
  assert.deepEqual(await point('.stick', 1), stick)
  const at = (x, y) => (rotated ? { x: 390 - y, y: x, id: 1 } : { x, y, id: 1 })
  const start = at(315, 195)
  await send('touchStart', start)
  assert.deepEqual(await point('.stick', 1), start, 'A distant press becomes the center')
  assert.equal(parseFloat(await axis('--sx')), 0)
  assert.equal(parseFloat(await axis('--sy')), 0)
  await snap(rotated ? 'rotated-floating' : 'floating')
  await send('touchMove', at(520, 195))
  assert.ok(parseFloat(await axis('--sx')) > 20, 'The stick keeps control outside the initial zone')
  assert.ok((await point('.stick', 1))[horizontal] <= Math.ceil(844 * 0.4))
  await send('touchMove', at(430, 195))
  assert.ok(parseFloat(await axis('--sx')) < 0, 'Direction can reverse outside the initial zone')
  await send('touchCancel')
  assert.equal(await axis('--sx'), '')
  assert.deepEqual(await point('.stick', 1), stick)
  const potion = await point('#key-hp', 2)
  const beside = { ...potion, id: 1, [horizontal]: potion[horizontal] - 36 }
  await send('touchStart', beside)
  await send('touchStart', beside, potion)
  await send('touchEnd', potion)
  await p.getByText('生命值已满', { exact: true }).waitFor()
  assert.deepEqual(await point('.stick', 1), beside, 'A second finger can tap a potion over the base')
  await send('touchEnd')
  await send('touchStart', potion)
  assert.equal(await axis('--sx'), '', 'Potion buttons take priority over the stick')
  await send('touchEnd')
}
try {
  await p.goto(base, { waitUntil: 'domcontentloaded' })
  assert.equal(await p.locator('#loading i').evaluate((el) => el.clientHeight), 3)
  await loaded()
  await checkFullscreen()
  for (const size of [
    [390, 844, true],
    [320, 568, true],
    [844, 390],
    [667, 375],
    [1024, 768],
    [768, 1024],
  ]) {
    await checkHud(...size)
    if (size[0] === 844) await checkToolbarResize()
  }
  // The tablet's portrait viewport still has off-screen foes. Phones show all three.
  await tap('#edge-right')
  await p.waitForSelector('#edge-right', { state: 'hidden' })
  await p.waitForSelector('#numbers span')
  await snap('pursuit')
  await tap('#pause-toggle')
  await p.setViewportSize({ width: 390, height: 844 })
  await act('tab:map')
  await snap('map')
  await act('tab:tower')
  await act('tower-start')
  await loaded()
  assert.equal(await p.locator('#location').innerText(), '云海露台')
  await tap('#pause-toggle')
  await act('leave-trial')
  await loaded()
  await p.waitForSelector('#resume-prompt')
  const before = await p.locator('#hp-value').innerText()
  await wait(650)
  assert.equal(await p.locator('#hp-value').innerText(), before)
  await snap('safe-return')
  await tap('#resume-prompt')
  await p.waitForSelector('#resume-prompt', { state: 'hidden' })
  await tap('#pause-toggle')
  await act('town')
  await loaded()
  // Tap the smith on the rotated canvas, below the floating label in game coordinates.
  const smith = await point('.npc-tag[data-action="forge"]', 1)
  await send('touchStart', { ...smith, x: smith.x - 50 })
  await send('touchMove', { ...smith, x: smith.x - 50, y: smith.y + 32 })
  await send('touchEnd')
  assert.equal(await p.locator('.panel-forge').count(), 0, 'Dragging from the smith should move')
  await p.touchscreen.tap(smith.x - 50, smith.y)
  await p.waitForSelector('.panel-forge')
  await act('close')
  await tap('.status')
  await act('select-hero:thunder')
  await loaded()
  assert.equal(await p.locator('.identity b').innerText(), '曜鸣')
  await checkStick(true)
  await p.setViewportSize({ width: 844, height: 390 })
  await wait(300)
  await checkStick(false)
  const skill = await point('#key-wave', 3)
  await wait(630)
  await send('touchStart', skill)
  await send('touchEnd')
  await p.waitForSelector('#key-wave.cooling')
  await snap('skill')
  await tap('#pause-toggle')
  await act('tab:settings')
  await snap('settings')
  await p.setViewportSize({ width: 390, height: 844 })
  await wait(320)
  await act('toggle:numbers')
  await act('close')
  await act('close')
  assert.equal(await p.locator('#location').innerText(), '白曜城')
  await p.setViewportSize({ width: 844, height: 390 })
  await tap('#exit')
  await loaded()
  // Clear the opening wave. Equipment and the running total must leave both thumbs free.
  await p.keyboard.down('x')
  const skills = ['rush', 'spin', 'wave', 'rise', 'slam', 'ultimate']
  for (let i = 0; i < 36 && !(await p.locator('#exit').isVisible()); i++) {
    await tap('#key-' + skills[i % skills.length])
    await wait(240)
  }
  await p.keyboard.up('x')
  await p.waitForSelector('#exit')
  const loot = p.locator('#loot-feed')
  assert.equal(await loot.locator('div').count(), 2)
  assert.equal(await loot.getByText(/金币.*经验/).count(), 1)
  const feed = await loot.boundingBox()
  const potions = await p.locator('.potions').boundingBox()
  const actions = await p.locator('.skill-row').boundingBox()
  assert.ok(feed.x > potions.x + potions.width && feed.x + feed.width < actions.x)
  assert.equal(await loot.evaluate((el) => getComputedStyle(el).pointerEvents), 'none')
  await snap('loot')
  await tap('#exit')
  await loaded()
  assert.equal(await loot.locator('div').count(), 0)
  assert.deepEqual(errors, [])
  console.log(
    'Loading bar, fullscreen, six layouts, fan skills, floating stick, multitouch, rotation, tower, town and loot passed.',
  )
} catch (e) {
  console.error(errors)
  await snap('failure')
  throw e
} finally {
  await browser.close()
}
