/** Two pages on the same origin must not silently roll each other back. */
import { chromium } from 'playwright'
import { strict as assert } from 'node:assert'
import { existsSync } from 'node:fs'
import { mkdir } from 'node:fs/promises'

const root = process.env.BASE_URL || 'http://127.0.0.1:3000'
const dir = process.env.CAPTURES
if (dir) await mkdir(dir, { recursive: true })
const browser = await chromium.launch({
  executablePath:
    process.env.CHROME_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
  args: [
    '--disable-webgl',
    '--disable-dev-shm-usage',
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
  ],
})
const context = await browser.newContext({ locale: 'zh-CN', viewport: { width: 1280, height: 720 } })
const errors = []
const loaded = (p) => p.waitForSelector('#loading', { state: 'detached', timeout: 20000 })
async function tab() {
  const p = await context.newPage()
  p.setDefaultTimeout(7000)
  p.on('pageerror', (e) => errors.push(String(e)))
  await p.goto(root)
  await loaded(p)
  return p
}
const key = (p, k) => p.keyboard.press(k)
const act = (p, code) =>
  p
    .locator('[data-do="' + code + '"]')
    .first()
    .click()
const saved = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('emberfall.save.v1')))
async function upgrade(p) {
  await key(p, 'b')
  await act(p, 'enhance')
  await key(p, 'Escape')
}
try {
  const current = await tab()
  await key(current, 'Escape')
  await key(current, 'Escape')
  const abandoned = await tab()
  const second = await tab()
  await upgrade(current)
  assert.equal((await saved(current)).items[0].plus, 1)
  await abandoned.goto('about:blank')
  assert.equal((await saved(current)).items[0].plus, 1)
  await key(second, 'Escape')
  await act(second, 'tab:settings')
  await second.waitForSelector('.save-alert')
  if (dir) await second.screenshot({ path: dir + '/shared-save.png' })
  const pending = second.waitForEvent('download')
  await act(second, 'export')
  const file = await pending,
    bytes = []
  for await (const data of await file.createReadStream()) bytes.push(data)
  assert.equal(JSON.parse(Buffer.concat(bytes).toString()).items[0].plus, 0)
  assert.equal((await saved(current)).items[0].plus, 1)
  await act(second, 'latest')
  await act(second, 'cancel')
  await act(second, 'latest')
  await Promise.all([second.waitForEvent('load'), act(second, 'reload')])
  await loaded(second)
  await upgrade(second)
  assert.equal((await saved(current)).items[0].plus, 2)
  await current.goto('about:blank')
  assert.equal((await saved(second)).items[0].plus, 2)
  assert.deepEqual(errors, [])
  console.log(
    'Same-origin pages preserved the newest gear. Export, reload, tab close and exchanging the active page all passed.',
  )
} finally {
  await browser.close()
}
