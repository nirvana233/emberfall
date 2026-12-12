import { chromium } from 'playwright'
import { existsSync } from 'node:fs'
import { mkdir } from 'node:fs/promises'
const base = process.env.BASE_URL ?? 'http://localhost:3000'
const dir = process.env.CAPTURES ?? 'test-results/checks'
await mkdir(dir, { recursive: true })
const browser = await chromium.launch({
  executablePath:
    process.env.CHROME_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
  headless: true,
  args: [
    '--disable-dev-shm-usage',
    '--enable-unsafe-swiftshader',
    '--disable-background-timer-throttling',
    ...(process.env.CANVAS ? ['--disable-webgl'] : []),
  ],
})
const page = await browser.newPage({
  viewport: { width: +process.env.WIDTH || 1440, height: +process.env.HEIGHT || 810 },
  deviceScaleFactor: +process.env.SCALE || 1,
  locale: 'zh-CN',
  hasTouch: !!process.env.TOUCH,
})
const report = []
page.on('pageerror', (e) => report.push(String(e.stack)))
page.on('console', (m) => {
  if (!m.text().includes('GPU stall') && m.type() !== 'debug') console.log(m.type(), m.text().slice(0, 350))
})
page.on('requestfailed', (r) => console.log('failed:', r.url(), r.failure()))
const shot = async (name) => {
  const path = dir + '/' + name + '.png'
  await page.screenshot({ path, animations: 'allow' })
  console.log(path)
}
try {
  await page.goto(base, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('#loading', { state: 'detached', timeout: 15000 })
  await page.evaluate(() => document.fonts.ready)
  for (const arg of process.argv.slice(2)) {
    const [type, first, arg2] = arg.split(':')
    const value = ['click', 'hover', 'print'].includes(type) ? arg.slice(type.length + 1) : first
    if (type === 'key') await page.keyboard.press(value)
    else if (type === 'down') await page.keyboard.down(value)
    else if (type === 'up') await page.keyboard.up(value)
    else if (type === 'click') await page.locator(value).first().click({ timeout: 3000 })
    else if (type === 'tap') await page.mouse.click(+value, +arg2)
    else if (type === 'hover') await page.locator(value).first().hover({ timeout: 3000 })
    else if (type === 'size') {
      await page.setViewportSize({ width: +value, height: +arg2 })
      await page.waitForTimeout(300)
    } else if (type === 'wait') await page.waitForTimeout(+value)
    else if (type === 'print') console.log(await page.locator(value).first().innerText())
    else if (type === 'save')
      console.log(await page.evaluate(() => JSON.parse(localStorage.getItem('emberfall.save.v1'))))
    else await shot(type)
  }
  if (!process.argv[2]) await shot('initial')
} catch (e) {
  console.error(e)
  await shot('error')
  process.exitCode = 1
} finally {
  for (const msg of report) console.error(msg)
  if (report.length) process.exitCode = 1
  await browser.close()
}
