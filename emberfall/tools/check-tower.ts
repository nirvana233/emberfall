/**
 * Drive all twelve floors through the player-facing controls. Only the initial
 * save is a fixture. Reload and the actual climb use the production page.
 */
import { chromium } from 'playwright'
import { strict as assert } from 'node:assert'
import { existsSync } from 'node:fs'
import { mkdir } from 'node:fs/promises'
import { Profile, SAVE, type Save } from '../src/progression/profile'
import { TOWER_TOP, BLESSINGS, type Blessing } from '../src/game/tower'
const base = process.env.BASE_URL ?? 'http://127.0.0.1:3000'
const shots = process.env.CAPTURES
if (shots) await mkdir(shots, { recursive: true })
const browser = await chromium.launch({
  executablePath:
    process.env.CHROME_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
  args: [
    '--disable-dev-shm-usage',
    '--enable-unsafe-swiftshader',
    ...(process.env.WEBGL ? [] : ['--disable-webgl']),
  ],
})
const p = await browser.newPage({ locale: 'zh-CN', viewport: { width: 1280, height: 720 } })
const errors: string[] = []
p.on('pageerror', (e) => errors.push(e.message))
p.on('console', (m) => {
  if (['error', 'warning'].includes(m.type()) && !m.text().includes('GPU stall'))
    errors.push(m.text().slice(0, 260))
})
p.on('response', (r) => {
  if (r.status() >= 400) errors.push(r.status() + ' ' + r.url())
})
const wait = (ms: number) => p.waitForTimeout(ms)
const snap = async (name: string, delay = 280) => {
  if (shots) {
    await wait(delay)
    await p.screenshot({ path: shots + '/' + name + '.png' })
  }
}
const loaded = async () => {
  await p.waitForSelector('#loading', { state: 'detached', timeout: 25000 })
  await p.evaluate(() => document.fonts.ready)
}
const key = (k: string) => p.keyboard.press(k)
const click = (sel: string) => p.locator(sel).first().click({ timeout: 5000 })
const act = (code: string) => click('[data-do="' + code + '"]')
const saved = (): Promise<Save> => p.evaluate((k) => JSON.parse(localStorage.getItem(k)!), SAVE)
const options = () =>
  p
    .locator('.blessing-card')
    .evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-do')!.split(':')[1] as Blessing))
const begin = async (code: string) => {
  await loaded()
  await key('m')
  await act('tab:tower')
  await act(code)
  await loaded()
}
const fixture = new Profile().data
fixture.level = 10
fixture.style = 'thunder'
for (const g of fixture.items) {
  g.tier = 2
  g.plus = 2
}
await p.addInitScript(
  ({ k, v }) => {
    if (!localStorage.getItem(k)) localStorage.setItem(k, v)
  },
  { k: SAVE, v: JSON.stringify(fixture) },
)
const moves = ['g', 's', 'd', 'a', 'f', 'h']
async function floor(n: number) {
  await loaded()
  const savedEntry = (await saved()).tower.checkpoint!
  assert.equal(savedEntry.picked.length, n - 1)
  if (n === 2) {
    await click('.tower-status')
    await p.waitForSelector('.boon-list')
    await snap('tower-list')
    await key('Escape')
    await key('Escape')
    await act('leave-trial')
    await loaded()
    assert.deepEqual((await saved()).tower.checkpoint, savedEntry)
    await begin('tower-resume')
    assert.equal(await p.locator('.identity b').innerText(), '曜鸣')
  }
  if (n === 1 || n === 5 || n === 9) await snap('floor-' + n)
  const start = Date.now()
  let nextMove = 0,
    k = 0
  await p.keyboard.down('x')
  for (;;) {
    const state = await p.evaluate(() => {
      const [hp, life] = document.querySelector('#hp-value')!.textContent!.split('/').map(Number)
      const [mp, mana] = document.querySelector('#mp-value')!.textContent!.split('/').map(Number)
      const slots = [...document.querySelectorAll('.skill.slot')]
      return {
        done: !!document.querySelector('.panel-blessing,.panel-victory'),
        lost: !!document.querySelector('.panel-defeat'),
        hp: hp / life,
        mp: mp / mana,
        keys: ['a', 's', 'd', 'f', 'g', 'h', '1', '2'].filter(
          (_, i) => !slots[i].matches('.cooling,.insufficient'),
        ),
      }
    })
    if (state.done) break
    assert.ok(!state.lost, 'Lost on floor ' + n)
    assert.ok(Date.now() - start < 90000, 'Timeout on floor ' + n)
    if (state.hp < 0.52 && state.keys.includes('1')) await key('1')
    if (state.mp < 0.24 && state.keys.includes('2')) await key('2')
    if (Date.now() >= nextMove) {
      const move = state.keys.includes('h') ? 'h' : moves[k++ % moves.length]
      if (state.keys.includes(move)) await key(move)
      nextMove = Date.now() + 460
      if (n % 4 === 0 && k === 5) {
        k++
        await snap('floor-boss-' + n, 100)
      }
    }
    await wait(130)
  }
  await p.keyboard.up('x')
  const state = await saved()
  assert.equal(state.tower.best, n)
  assert.equal(state.items.length, 4 + Math.floor(n / 4))
  if (n === TOWER_TOP) {
    await p.waitForSelector('.panel-victory')
    assert.equal(state.tower.checkpoint, undefined)
    assert.equal(state.tower.wins, 1)
    assert.ok(state.tower.time > 0)
    assert.deepEqual(
      state.items.slice(-3).map((g) => g.tier),
      [2, 3, 4],
    )
    await snap('summit')
    console.log('All twelve floors completed in', state.tower.time, 'ticks. Three boss rewards recorded.')
    return
  }
  const offer = await options()
  assert.equal(new Set(offer).size, 3)
  if (n === 1) {
    await snap('tower-first-choice')
    await act('leave-trial')
    await loaded()
    await p.reload()
    await loaded()
    await key('n')
    await act('select-hero:frost')
    await loaded()
    await begin('tower-resume')
    await p.waitForSelector('.panel-blessing', { timeout: 8000 })
    assert.deepEqual(await options(), offer)
    assert.equal((await saved()).gold, state.gold)
    assert.equal(await p.locator('.identity b').innerText(), '曜鸣')
  }
  const priority: Blessing[] = [
    'comet',
    'sun',
    'crown',
    'spring',
    'lens',
    'vial',
    'aegis',
    'bell',
    'flame',
    'moon',
  ]
  const chosen = priority.find((b) => offer.includes(b))!
  await act('choose:' + chosen)
  await loaded()
  assert.equal((await saved()).tower.checkpoint!.picked.at(-1), chosen)
  console.log('Floor', n, 'passed. Chose', BLESSINGS[chosen].name, 'gold', state.gold)
}
try {
  await p.goto(base)
  await begin('tower-start')
  const count = process.env.PLAY_THROUGH ? TOWER_TOP : 2
  for (let i = 1; i <= count; i++) await floor(i)
  if (count === TOWER_TOP) {
    await act('tower-again')
    await loaded()
    assert.equal((await saved()).tower.checkpoint!.completed, 0)
    assert.equal((await saved()).tower.wins, 1)
    assert.equal(await p.locator('.identity b').innerText(), '曜鸣')
  }
  await key('Escape')
  await act('leave-trial')
  await loaded()
  assert.equal(await p.locator('.identity b').innerText(), '霜翎')
  assert.equal(await p.locator('#location').innerText(), '落枫长桥')
  assert.equal((await saved()).hp, fixture.hp)
  assert.deepEqual(errors, [])
  console.log('Restored exact solo hero, potions and adventure after leaving the tower.')
} catch (e) {
  console.error(errors)
  await snap('tower-failure')
  throw e
} finally {
  await browser.close()
}
