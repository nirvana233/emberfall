/** End-to-end arena checks with ordinary keyboard, touchscreen and room controls. */
import { chromium } from 'playwright'
import { strict as assert } from 'node:assert'
import { existsSync } from 'node:fs'
import { mkdir } from 'node:fs/promises'

const base = process.env.BASE_URL ?? 'http://127.0.0.1:3000'
const shots = process.env.CAPTURES
const visitor = process.env.ASTRAL ? '绯璃' : '霜翎'
if (shots) await mkdir(shots, { recursive: true })
const browser = await chromium.launch({
  executablePath:
    process.env.CHROME_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
  args: [
    '--disable-webgl',
    '--disable-dev-shm-usage',
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
    '--disable-backgrounding-occluded-windows',
  ],
})
const errors = [],
  streams = [[], []],
  results = [[], []]
const loaded = async (p) => {
  await p.waitForSelector('#loading', { state: 'detached', timeout: 20000 })
  await p.evaluate(() => document.fonts.ready)
}
const act = (p, code) =>
  p
    .locator('[data-do="' + code + '"]')
    .first()
    .click()
const main = (p) => p.locator('#hud>.status .identity b').textContent()
const save = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('emberfall.save.v1')))
const delay = (p, n) => p.waitForTimeout(n)
const snap = async (p, name, ms = 220) => {
  if (shots) {
    await delay(p, ms)
    await p.screenshot({ path: shots + '/duel-' + name + '.png' })
  }
}
async function open(i) {
  const p = await browser.newPage({ locale: 'zh-CN', viewport: { width: 1280, height: 720 }, hasTouch: true })
  p.setDefaultTimeout(8000)
  p.on('pageerror', (e) => errors.push(String(e.stack).slice(0, 350)))
  p.on('console', (m) => {
    if (['error', 'warning'].includes(m.type()) && !m.text().includes('GPU stall'))
      errors.push(m.text().slice(0, 245))
  })
  p.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.status() + ' ' + r.url())
  })
  p.on('websocket', (ws) => {
    if (ws.url().endsWith('/party/v1'))
      ws.on('framereceived', ({ payload }) => {
        const m = JSON.parse(payload.toString())
        if (m.kind === 'frames') streams[i].push(...m.inputs)
        if (['done', 'end'].includes(m.kind)) results[i].push(m)
      })
  })
  await p.goto(base)
  await loaded(p)
  return p
}
const host = await open(0)
let guest
const both = (fn) => Promise.all([host, guest].map(fn))
const closeMatch = async (p) => {
  await p.keyboard.press('Escape')
  await act(p, 'quit-duel')
  await act(p, 'leave-trial')
  await loaded(p)
}
async function practice(p) {
  await p.keyboard.press('y')
  await act(p, 'champion')
  await act(p, 'champion')
  await act(p, 'rival')
  assert.equal(await p.locator('.versus .trial-role').count(), 2)
  await snap(p, 'lobby')
  await act(p, 'duel:guided')
  await loaded(p)
  await p.waitForSelector('#coach.active')
  await p.locator('#coach').tap()
  await p.waitForSelector('#key-rush.prompted')
  await p.keyboard.press('Escape')
  await act(p, 'leave-trial')
  await loaded(p)
  await p.keyboard.press('y')
  await act(p, 'duel:practice')
  await loaded(p)
  assert.equal(await main(p), '曜鸣')
  await p.keyboard.press('h')
  await p.waitForFunction(() => document.querySelector('#drill-total')?.textContent.match(/总伤害 [1-9]/))
  await snap(p, 'training')
  await p.keyboard.press('2')
  await p.waitForFunction(() => document.querySelector('#drill-ai')?.textContent === '停止反击')
  await p.keyboard.press('2')
  await p.keyboard.press('1')
  await p.waitForFunction(() => document.querySelector('#drill-total')?.textContent.includes('总伤害 0'))
  assert.ok(!(await p.locator('#key-ultimate.cooling').count()))
  await p.setViewportSize({ width: 390, height: 844 })
  await delay(p, 300)
  await p.locator('.drills [data-action="mp"]').tap()
  await p.waitForFunction(() => document.querySelector('#drill-ai')?.textContent === '停止反击')
  await p.waitForSelector('#numbers span.wounded', { timeout: 9000 })
  await snap(p, 'practice-mobile')
  await p.locator('#pause-toggle').tap()
  await act(p, 'quit-duel')
  await loaded(p)
  await p.setViewportSize({ width: 1280, height: 720 })
  await act(p, 'local:couch')
  await act(p, 'duel:couch')
  await loaded(p)
  await p.waitForFunction(() => document.getElementById('round-time')?.textContent === '59')
  await p.keyboard.press('u')
  await p.keyboard.press('Numpad8')
  await p.waitForSelector('#ally-wave-cd:not(:empty)')
  await p.waitForSelector('#key-wave.cooling')
  await snap(p, 'couch')
  await closeMatch(p)
  assert.equal(await main(p), '苍岚')
  assert.equal((await save(p)).gold, 380)
  console.log('Training damage, reset, counterattack, portrait touch, mirror and couch controls passed.')
}
async function botFight(p) {
  await p.keyboard.press('y')
  await act(p, 'rival')
  await act(p, 'grade:0')
  await act(p, 'duel:bot')
  await loaded(p)
  await p.keyboard.down('x')
  const keys = ['g', 's', 'a', 'd', 'f']
  for (let i = 0; i < 280 && !(await p.locator('.duel-result').count()); i++) {
    const ult = await p.locator('#key-ultimate.charged').count()
    await p.keyboard.press(ult ? 'h' : keys[i % keys.length])
    if (i === 12) await snap(p, 'bronze-live')
    await delay(p, 478)
  }
  await p.keyboard.up('x')
  await p.waitForSelector('.duel-result')
  await snap(p, 'bronze-end', 550)
  const data = await save(p)
  assert.equal(data.arena.medals.thunder, 1)
  assert.equal(data.gold, 540)
  await p.setViewportSize({ width: 390, height: 844 })
  await snap(p, 'bronze-end-mobile', 530)
  await act(p, 'duel-again')
  await loaded(p)
  await snap(p, 'earned')
  assert.ok((await p.locator('.duel-award').innerText()).includes('已获'))
  await p.setViewportSize({ width: 1280, height: 720 })
  await p.keyboard.press('Escape')
  assert.equal(await main(p), '苍岚')
  console.log('First CPU medal paid to selected fighter and saved. Adventure restored.')
}
async function join() {
  await both(async (p) => {
    await loaded(p)
    await p.keyboard.press('y')
  })
  if (!(await host.locator('.versus .player-side').innerText()).includes('曜鸣')) {
    await act(host, 'champion')
    await act(host, 'champion')
  }
  for (
    let i = 0;
    i < 3 && !(await host.locator('.versus .trial-role').last().innerText()).includes(visitor);
    i++
  )
    await act(host, 'rival')
  await act(host, 'host')
  const code = await host.locator('#party-code').textContent()
  await guest.locator('#join-number').fill(code)
  await guest.keyboard.press('Enter')
  await both((p) => p.waitForSelector('#duel-round'))
  await both(loaded)
  assert.equal(await main(host), '曜鸣')
  assert.equal(await main(guest), visitor)
  await both((p) => p.waitForFunction(() => document.getElementById('round-time')?.textContent === '59'))
  await guest.keyboard.press('Escape')
  await host.waitForFunction(() =>
    document.querySelector('#trial-message')?.textContent.includes('对方已暂停'),
  )
  const stop = streams[0].length
  await delay(host, 260)
  assert.equal(streams[0].length, stop)
  assert.deepEqual(streams[0], streams[1])
  await guest.keyboard.press('Escape')
  await both((p) => p.keyboard.press('g'))
  await both((p, i) => snap(p, 'online' + i, 600))
  console.log('Online duel room, two seat assignments and shared pause passed.')
}
try {
  await practice(host)
  if (process.env.PLAY_THROUGH) await botFight(host)
  const balance = (await save(host)).gold
  guest = await open(1)
  await join()
  if (process.env.PLAY_THROUGH) {
    await guest.keyboard.down('x')
    for (let i = 0; i < 216 && !(await host.locator('.duel-result').count()); i++) {
      await guest.keyboard.press(['s', 'd', 'a', 'h', 'g', 'f'][i % 6])
      await delay(guest, 462)
    }
    await guest.keyboard.up('x')
    await both((p) => p.waitForSelector('.duel-result'))
    await both((p, i) => snap(p, 'result' + i, 500))
    assert.deepEqual(streams[0], streams[1])
    assert.deepEqual(results[0], results[1])
    assert.equal(results[0].at(-1).kind, 'done')
    assert.equal(results[0].at(-1).won, false)
    assert.equal(await host.locator('.duel-result.defeated').count(), 1)
    assert.equal(await guest.locator('.duel-result.victory').count(), 1)
    await both((p) => act(p, 'leave-trial'))
    await both(loaded)
    console.log(
      'Both peers replayed',
      streams[0].length / 2,
      'ticks and displayed opposite outcomes. Checksum',
      results[0].at(-1).checksum,
    )
  } else {
    await closeMatch(host)
    await guest.waitForFunction(() => document.getElementById('duel-mode')?.textContent.includes('电脑接替'))
    assert.equal(await main(guest), visitor)
    await closeMatch(guest)
    console.log('After departure a CPU replaced the absent fighter, while 2P retained control.')
  }
  assert.equal((await save(host)).gold, balance)
  assert.equal((await save(guest)).gold, 380)
  assert.equal(await main(guest), '苍岚')
  assert.deepEqual(errors, [])
} catch (e) {
  console.error(errors.slice(0, 8), results)
  await snap(host, 'failure')
  if (guest) await snap(guest, 'guest-failure')
  throw e
} finally {
  await browser.close()
}
