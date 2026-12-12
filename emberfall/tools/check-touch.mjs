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
const point = async (sel, id) => {
  const box = await p.locator(sel).first().boundingBox()
  assert.ok(box, sel + ' is visible')
  const { width, height, x, y } = box
  return { x: Math.round(x + width / 2), y: Math.round(y + height / 2), id }
}
const send = (type, ...touchPoints) => touch.send('Input.dispatchTouchEvent', { type, touchPoints })
async function checkHud(width, height) {
  await p.setViewportSize({ width, height })
  await wait(160)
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
try {
  await p.goto(base)
  await loaded()
  for (const size of [
    [320, 568],
    [844, 390],
    [667, 375],
    [1024, 768],
    [768, 1024],
    [390, 844],
  ])
    await checkHud(...size)
  await tap('#edge-right')
  await p.waitForSelector('#edge-right', { state: 'hidden' })
  await p.waitForSelector('#numbers span')
  await snap('pursuit')
  await tap('#pause-toggle')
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
  await tap('.status')
  await act('select-hero:thunder')
  await loaded()
  assert.equal(await p.locator('.identity b').innerText(), '曜鸣')
  await p.setViewportSize({ width: 844, height: 390 })
  await wait(300)
  const joystick = await point('.stick', 1)
  const attack = await point('#key-attack', 2)
  const skill = await point('#key-wave', 3)
  const pushed = { ...joystick, x: joystick.x + 27 }
  await send('touchStart', joystick)
  await send('touchMove', pushed)
  await send('touchStart', pushed, attack)
  await p.waitForSelector('#key-attack.pressed')
  assert.ok(await p.locator('.stick').evaluate((el) => parseFloat(el.style.getPropertyValue('--sx')) > 5))
  await snap('multitouch')
  await send('touchEnd')
  await p.waitForSelector('#key-attack.pressed', { state: 'hidden' })
  assert.equal(await p.locator('.stick').evaluate((el) => el.style.getPropertyValue('--sx')), '')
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
  assert.deepEqual(errors, [])
  console.log(
    'Six mobile layouts, edge targeting, tower, town, hero change, simultaneous contacts, skill and rotation passed.',
  )
} catch (e) {
  console.error(errors)
  await snap('failure')
  throw e
} finally {
  await browser.close()
}
