import { chromium } from 'playwright'
import { strict as assert } from 'node:assert'
import { existsSync } from 'node:fs'
import { mkdir } from 'node:fs/promises'

const base = process.env.BASE_URL ?? 'http://127.0.0.1:3000/'
const dir = process.env.CAPTURES
if (dir) await mkdir(dir, { recursive: true })
const browser = await chromium.launch({
  executablePath:
    process.env.CHROME_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
  args: [
    '--enable-unsafe-swiftshader',
    '--disable-dev-shm-usage',
    ...(process.env.WEBGL ? [] : ['--disable-webgl']),
  ],
})
const p = await browser.newPage({ locale: 'zh-CN', viewport: { width: 1280, height: 720 } })
const errors = []
p.on('pageerror', (e) => errors.push(e.stack))
p.on('console', (m) => {
  if (['error', 'warning'].includes(m.type()) && !m.text().includes('GPU stall'))
    errors.push(m.text().slice(0, 260))
})
p.on('response', (r) => {
  if (r.status() >= 400) errors.push(r.status() + ' ' + r.url())
})
const go = async () => {
  await p.goto(base)
  await loaded()
}
const loaded = async () => {
  await p.waitForSelector('#loading', { state: 'detached', timeout: 25000 })
  await p.evaluate(() => document.fonts.ready)
}
const wait = (ms) => p.waitForTimeout(ms)
const snap = async (name, delay = 220) => {
  if (dir) {
    await wait(delay)
    await p.screenshot({ path: dir + '/' + name + '.png' })
  }
}
const key = (k) => p.keyboard.press(k)
const click = (selector) => p.locator(selector).first().click({ timeout: 5500 })
const act = (code) => click('[data-do="' + code + '"]')
const saved = () => p.evaluate(() => JSON.parse(localStorage.getItem('emberfall.save.v1')))
const text = (sel) => p.locator(sel).first().textContent({ timeout: 5000 })
const changeFile = (body) =>
  p
    .locator('#save-file')
    .setInputFiles({ name: 'save.json', mimeType: 'application/json', buffer: Buffer.from(body) })

async function checkFeatures() {
  await key('m')
  await act('realm:sea')
  assert.equal(await text('.chapters .chosen'), '苍穹遗迹')
  await act('mode:1')
  assert.equal(await text('.modes .chosen'), '普通')
  await act('area:3')
  assert.ok(await p.locator('[data-do=travel]').isDisabled())
  await key('Escape')
  await key('k')
  await act('skill:spin')
  await act('learn')
  assert.equal((await saved()).skills.spin, 2)
  await act('respec')
  await act('cancel')
  assert.equal((await saved()).skills.spin, 2)
  await act('respec')
  await act('respec-now')
  assert.equal((await saved()).points, 1)
  await key('Escape')
  await key('b')
  await act('enhance')
  assert.equal((await saved()).items[0].plus, 1)
  await act('tab:shop')
  await act('buy-potion:hp')
  assert.equal((await saved()).hp, 6)
  await key('Escape')
  await key('n')
  await act('select-hero:frost')
  await loaded()
  await key('Escape')
  await act('tab:settings')
  await act('toggle:shake')
  await act('keys:wasd')
  assert.equal((await saved()).settings.controls, 'wasd')
  await snap('adventure-settings')
  const transfer = p.waitForEvent('download', { timeout: 7000 })
  await act('export')
  const file = await transfer
  const buffer = []
  for await (const data of await file.createReadStream()) buffer.push(data)
  const copy = Buffer.concat(buffer).toString()
  assert.equal(JSON.parse(copy).style, 'frost')
  await act('keys:classic')
  await changeFile('{"version":1,"style":"wind"}')
  await p.waitForFunction(() => document.querySelector('#notices')?.innerText.includes('有效的烬刃存档'))
  assert.equal((await saved()).style, 'frost')
  await changeFile(copy)
  await p.waitForSelector('.verify')
  await snap('adventure-import')
  await act('import-now')
  await loaded()
  assert.equal((await saved()).settings.controls, 'wasd')
  await key('Escape')
  await act('tab:settings')
  await act('keys:classic')
  await act('toggle:shake')
  await key('Escape')
  await act('town')
  await loaded()
  assert.equal(await text('#location'), '白曜城')
  await snap('adventure-town', 1800)
  await click('[data-action=forge]')
  await p.waitForSelector('.panel-forge')
  await key('Escape')
  await click('#town-links [data-action=shop]')
  await p.waitForSelector('.panel-shop')
  await key('Escape')
  await click('#exit')
  await loaded()
  const state = await saved()
  assert.equal(state.inTown, false)
  assert.equal(state.gold, 190)
  assert.equal(state.style, 'frost')
  await p.reload()
  await loaded()
  assert.equal(await text('.identity b'), '霜翎')
  assert.equal(await text('#balance'), '190')
  assert.deepEqual(errors, [])
  console.log(
    'UI flows passed: map locks, skills, respec, forge, vendor, switching, portable saves, town and reload',
  )
}
async function playRoom(chapter, i) {
  await loaded()
  const area = await text('#location')
  const start = Date.now()
  await p.keyboard.down('x')
  let nextMove = 0,
    n = 0
  const moves = ['g', 's', 'd', 'a', 'f', 'h']
  if (i === 4) await snap('boss-' + chapter, 410)
  while (Date.now() - start < 100000) {
    const state = await p.evaluate(() => ({
      done: !document.querySelector('#exit')?.hidden || !!document.querySelector('.panel-victory'),
      defeat: !!document.querySelector('.panel-defeat'),
      hp:
        parseInt(document.querySelector('#hp-value').textContent) /
        Number(document.querySelector('#hp-value').textContent.split('/')[1]),
      mp: parseInt(document.querySelector('#mp-value').textContent),
      usable: ['a', 's', 'd', 'f', 'g', 'h', '1', '2']
        .map((k, i) => [k, document.querySelectorAll('.skill.slot')[i]])
        .filter(([, b]) => !b.classList.contains('cooling') && !b.classList.contains('insufficient'))
        .map(([k]) => k),
    }))
    if (state.done) break
    if (state.defeat) {
      await p.keyboard.up('x')
      await act('revive')
      await p.keyboard.down('x')
      continue
    }
    if (state.hp < 0.5 && state.usable.includes('1')) await key('1')
    if (state.mp < 30 && state.usable.includes('2')) await key('2')
    if (Date.now() >= nextMove) {
      let k = moves[n++ % moves.length]
      if (state.usable.includes('h')) k = 'h'
      if (state.usable.includes(k)) await key(k)
      nextMove = Date.now() + 490
    }
    if (i === 4 && n === 7) {
      n++
      await snap('boss-fight-' + chapter, 10)
    }
    await wait(135)
  }
  await p.keyboard.up('x')
  const d = await saved()
  assert.equal(d.run.area, i)
  assert.equal(d.run.phase, i === 4 ? 'won' : 'clear')
  if (i === 4) await p.waitForSelector('.panel-victory', { timeout: 10000 })
  console.log(area, 'cleared; total kills', d.run.kills, 'level', d.level, 'revives', d.run.revives)
  if (i === 0 && chapter === 0) {
    await key('t')
    await act('claim:0')
    assert.ok((await saved()).claimed.includes(0))
    await key('b')
    const weapon = (await saved()).items.find((g) => g.tier === 2 && g.slot === 'weapon')
    await act('pick:' + weapon.id)
    await act('equip')
    assert.equal((await saved()).equipped.weapon, weapon.id)
    await act('pick:1')
    await act('sell')
    await act('sell-now')
    assert.ok(!(await saved()).items.some((g) => g.id === 1))
    await key('Escape')
    await p.reload()
    await loaded()
    assert.equal((await saved()).run.kills, 3)
    assert.ok(await p.locator('#exit').isVisible())
  }
  if (i < 4) {
    await key('Enter')
    await loaded()
  } else {
    await snap('chapter-end-' + chapter)
    if (chapter === 0) {
      assert.ok(d.sea[0] >= 0)
      await act('sail')
      await loaded()
      await key('m')
      await snap('sea-map', 500)
      assert.equal(await text('.chapters .chosen'), '冰潮海域')
      await key('Escape')
    }
  }
}
try {
  await go()
  await checkFeatures()
  if (process.env.PLAY_THROUGH) {
    if (process.env.ASTRAL) {
      await key('n')
      await act('select-hero:astral')
      await loaded()
      assert.equal(await text('.identity b'), '绯璃')
      assert.equal((await saved()).items[0].plus, 1)
    }
    for (let c = 0; c < 2; c++) for (let i = 0; i < 5; i++) await playRoom(c, i)
    const d = await saved()
    assert.equal(d.stats.victories, 2)
    assert.ok(d.highest[1] >= 0 && d.sea[1] >= 0)
    assert.ok(d.items.some((g) => g.tier === 4))
    await act('town')
    await loaded()
    assert.equal(await text('#location'), '白曜城')
    await key('m')
    await act('mode:1')
    await act('area:0')
    await act('travel')
    await loaded()
    assert.equal((await saved()).run.mode, 1)
    console.log('Both full campaigns, new difficulty and mythic drops passed')
  }
  assert.deepEqual(errors, [])
} catch (e) {
  console.error(errors)
  await snap('adventure-failure')
  throw e
} finally {
  await browser.close()
}
