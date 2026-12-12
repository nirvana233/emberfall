/** Verify the roster, high-res atlas changes, pointer aiming, spells and arena from the shipped client. */
import { chromium } from 'playwright'
import { strict as assert } from 'node:assert'
import { existsSync } from 'node:fs'
import { mkdir } from 'node:fs/promises'

const dir = process.env.CAPTURES
const base = process.env.BASE_URL || 'http://127.0.0.1:3000'
const webgl = !!process.env.WEBGL
if (dir) await mkdir(dir, { recursive: true })
const browser = await chromium.launch({
  executablePath:
    process.env.CHROME_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
  args: ['--disable-dev-shm-usage', ...(webgl ? ['--enable-unsafe-swiftshader'] : ['--disable-webgl'])],
})
const p = await browser.newPage({ locale: 'zh-CN', viewport: { width: 1440, height: 810 } })
const errors = []
p.setDefaultTimeout(13000)
p.on('response', (r) => {
  if (r.status() >= 400) errors.push(r.status() + ' ' + r.url())
})
p.on('pageerror', (e) => errors.push(String(e.stack).slice(0, 340)))
p.on('console', (m) => {
  if (['error', 'warning'].includes(m.type()) && !m.text().includes('GPU stall'))
    errors.push(m.text().slice(0, 200))
})
const wait = (ms) => p.waitForTimeout(ms)
const key = (k) => p.keyboard.press(k)
const click = (sel) => p.locator(sel).first().click()
const act = (code) => click('[data-do="' + code + '"]')
const loaded = async () => {
  await p.waitForSelector('#loading', { state: 'detached', timeout: 22000 })
  await p.evaluate(() => document.fonts.ready)
}
const snap = async (name, delay = 0) => {
  if (dir) {
    if (delay) await wait(delay)
    await p.screenshot({ path: dir + '/roster-' + name + '.png' })
  }
}
const main = () => p.locator('#hud>.status .identity b').innerText()
const meter = () => p.locator('#drill-total').textContent()

async function portraits() {
  await key('n')
  await p.waitForSelector('.hero-choice.astral')
  await p.evaluate(async () =>
    Promise.all([...document.querySelectorAll('.hero-choice img')].map((img) => img.decode())),
  )
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [768, 1024],
    [844, 390],
    [1440, 810],
  ]) {
    await p.setViewportSize({ width, height })
    await wait(215)
    const report = await p.evaluate(() =>
      [...document.querySelectorAll('.hero-choice')].map((card) => {
        const button = card.querySelector('button')
        const bounds = button.getBoundingClientRect()
        const desc = card.querySelector('.hero-intro p').getBoundingClientRect()
        const above = document.elementFromPoint(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2)
        return {
          fits:
            bounds.left >= 0 &&
            bounds.right <= innerWidth &&
            bounds.top > 0 &&
            bounds.bottom <= innerHeight &&
            desc.bottom <= bounds.top + 1,
          top: button.contains(above),
          icons: card.querySelectorAll('.ability-preview img').length,
        }
      }),
    )
    await snap(width + 'x' + height)
    assert.equal(report.length, 4)
    for (const r of report) assert.deepEqual(r, { fits: true, top: true, icons: 6 }, width + '×' + height)
  }
  for (const [style, name] of [
    ['frost', '霜翎'],
    ['thunder', '曜鸣'],
    ['astral', '绯璃'],
    ['wind', '苍岚'],
    ['astral', '绯璃'],
  ]) {
    await click('.hero-choice.' + style + ' .hall')
    await loaded()
    assert.equal(await main(), name)
    await key('n')
  }
  await key('Escape')
  assert.equal(await main(), '绯璃')
  await snap('entry', 1840)
  await key('b')
  await p.waitForSelector('[title="远星法珠"]')
  await p.evaluate(() =>
    Promise.all([...document.querySelectorAll('.equipment-view img')].map((img) => img.decode())),
  )
  await snap('gear')
  await key('Escape')
  await key('k')
  await act('skill:rush')
  assert.ok((await p.locator('.specs').innerText()).includes('4.13 秒'))
  await snap('skill')
  await key('Escape')
  console.log(
    'Four complete cards, five viewport sizes, repeated hero switching, gear and skill details passed.',
  )
}
async function practice() {
  await key('/')
  await act('tutorial')
  await loaded()
  await p.waitForSelector('#coach.active')
  assert.equal(await main(), '绯璃')
  await key('Escape')
  await act('leave-trial')
  await loaded()
  await key('y')
  await act('duel:practice')
  await loaded()
  assert.equal(await main(), '绯璃')
  for (const [bind, slot] of [
    ['a', 'rise'],
    ['f', 'slam'],
    ['g', 'wave'],
    ['s', 'rush'],
    ['d', 'spin'],
    ['h', 'ultimate'],
  ]) {
    await key('1')
    await p.waitForFunction(() => document.getElementById('drill-total')?.textContent.includes('总伤害 0'))
    await key(bind)
    await p.waitForSelector('#key-' + slot + '.cooling')
    if (slot === 'slam') await snap('falling', 244)
    if (slot === 'ultimate') {
      await snap('cast', 211)
      await snap('bird', 259)
    }
    await p.waitForFunction(() => /^总伤害 [1-9]/.test(document.getElementById('drill-total')?.textContent))
    if (slot === 'ultimate') {
      await p.waitForFunction(() =>
        document.getElementById('drill-total')?.textContent.includes('最高连击 9'),
      )
      console.log('Phoenix finisher', await meter())
    } else await snap(slot, 108)
    await wait(320)
  }
  await key('1')
  await p.keyboard.down('x')
  await p.waitForSelector('#numbers .reflux')
  await snap('passive')
  await p.keyboard.up('x')
  await key('Enter')
  await p.waitForSelector('#coach.active')
  await key('g')
  await p.waitForSelector('#coach.failed')
  await key('1')
  await p.waitForSelector('#coach.active:not(.failed)')
  await p.keyboard.down('x')
  await p.waitForSelector('#coach.success')
  await p.keyboard.up('x')
  const chain = async (steps) => {
    await key('Enter')
    for (const [bind, slot] of steps) {
      await p.waitForSelector('#key-' + slot + '.prompted')
      await key(bind)
    }
    await p.waitForSelector('#coach.success')
  }
  await chain([
    ['a', 'rise'],
    ['f', 'slam'],
    ['g', 'wave'],
  ])
  await snap('drill2')
  await chain([
    ['g', 'wave'],
    ['s', 'rush'],
    ['d', 'spin'],
    ['a', 'rise'],
    ['h', 'ultimate'],
  ])
  await snap('drill3')
  await key('Enter')
  await p.waitForSelector('#coach:not(.active)')
  console.log('Practice failure, reset, three combo lessons and return to free practice passed.')
  await key('Escape')
  await act('leave-trial')
  await loaded()
  assert.equal(await main(), '绯璃')
  console.log('All six spells dealt damage. Third shot triggered mana and cooldown return.')
}
try {
  await p.goto(base)
  await loaded()
  const renderer = await p.evaluate(() => {
    const canvas = document.querySelector('#world canvas')
    return canvas.getContext('webgl') || canvas.getContext('webgl2') ? 'webgl' : 'canvas'
  })
  assert.equal(renderer, webgl ? 'webgl' : 'canvas')
  await portraits()
  await practice()
  // Exactly the fresh game's third enemy. Attacking by pointer should retain long-range spacing.
  await p.mouse.click(1250, 440)
  await p.waitForSelector('#numbers span')
  await snap('pointer')
  assert.deepEqual(errors, [])
  console.log('Point-and-click ranged attack and rendering passed in ' + renderer + '.')
} catch (error) {
  console.error(errors.slice(0, 6))
  await snap('failure')
  throw error
} finally {
  await browser.close()
}
