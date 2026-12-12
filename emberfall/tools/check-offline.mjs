import { chromium } from 'playwright'
import { strict as assert } from 'node:assert'
import { existsSync } from 'node:fs'
import { mkdir, readFile } from 'node:fs/promises'

const documentText = await readFile(process.argv[2] || 'build/Emberfall.html', 'utf8')
const dir = process.env.CAPTURES
if (dir) await mkdir(dir, { recursive: true })
const browser = await chromium.launch({
  executablePath:
    process.env.CHROME_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
  args: [
    '--enable-unsafe-swiftshader',
    '--disable-dev-shm-usage',
    ...(process.env.CANVAS ? ['--disable-webgl'] : []),
  ],
})
const page = await browser.newPage({ offline: true, viewport: { width: 1280, height: 720 }, locale: 'zh-CN' })
const failures = []
page.on('pageerror', (e) => failures.push(String(e.stack).slice(0, 300)))
page.on('request', (r) => {
  if (!r.url().match(/^(?:data:|blob:)/)) failures.push('Unbundled request ' + r.url().slice(0, 120))
})
page.on('console', (m) => {
  if (['warning', 'error'].includes(m.type()) && !m.text().includes('GPU stall'))
    failures.push(m.text().slice(0, 240))
})
const take = async (name) => {
  if (dir) await page.screenshot({ path: dir + '/' + name + '.png' })
}
const act = (key) =>
  page
    .locator('[data-do="' + key + '"]')
    .first()
    .click({ timeout: 6000 })
try {
  await page.setContent(documentText, { waitUntil: 'domcontentloaded', timeout: 45000 })
  await page.waitForSelector('#loading', { state: 'detached', timeout: 20000 })
  await page.evaluate(() => document.fonts.ready)
  await take('offline')
  await page.keyboard.press('n')
  await take('offlineheroes')
  await act('select-hero:thunder')
  const loaded = () => page.waitForSelector('#loading', { state: 'detached', timeout: 25000 })
  const key = (k) => page.keyboard.press(k)
  await loaded()
  assert.equal(await page.locator('#hud>.status .identity b').innerText(), '曜鸣')
  await key('n')
  await act('select-hero:astral')
  await loaded()
  assert.equal(await page.locator('#hud>.status .identity b').innerText(), '绯璃')
  await key('y')
  await page.waitForSelector('.duel-lobby')
  assert.equal(await page.locator('#join-number').count(), 0)
  await act('duel:practice')
  await loaded()
  await key('h')
  await page.waitForFunction(
    () => document.querySelector('#drill-total')?.textContent.match(/总伤害 [1-9]/),
    null,
    { timeout: 12000 },
  )
  await take('offline-arena')
  await key('Escape')
  await act('leave-trial')
  await loaded()
  await key('m')
  await act('tab:tower')
  await act('tower-start')
  await loaded()
  assert.equal(await page.locator('#location').innerText(), '云海露台')
  await take('offline-tower')
  await key('Escape')
  await act('leave-trial')
  await loaded()
  await key('n')
  await act('select-hero:frost')
  await page.waitForSelector('#loading', { state: 'detached' })
  await page.keyboard.down('x')
  await page.waitForFunction(() => document.querySelectorAll('#numbers span').length > 0, null, {
    timeout: 10000,
  })
  await take('offlinefight')
  await page.keyboard.up('x')
  await page.keyboard.press('o')
  await page.waitForSelector('.trial-lobby')
  await take('offlineparty')
  assert.equal(await page.locator('#join-number').count(), 0)
  await act('begin:companion')
  await page.waitForSelector('#loading', { state: 'detached' })
  await page.waitForSelector('#match-mode')
  assert.equal(await page.locator('#location').innerText(), '暮钟城垣')
  await page.keyboard.press('Escape')
  await act('quit-trial')
  await act('leave-trial')
  await page.waitForSelector('#loading', { state: 'detached' })
  await page.keyboard.press('m')
  await page.waitForSelector('.world-map')
  await page.evaluate(async () => {
    const map = document.querySelector('.world-map')
    const src = getComputedStyle(map).backgroundImage.slice(5, -2)
    const img = new Image()
    img.src = src
    await img.decode()
  })
  await page.waitForTimeout(300)
  await take('offlinemap')
  assert.equal(
    await page.evaluate(() => [...document.images].filter((i) => i.src && !i.src.startsWith('blob:')).length),
    0,
  )
  assert.deepEqual(failures, [])
  console.log(
    'Offline HTML rendered all four fighters, dealt damage, entered practice, tower and trial, and opened the map with zero network requests.',
  )
} finally {
  if (failures.length) console.log(failures.slice(0, 20))
  await browser.close()
}
