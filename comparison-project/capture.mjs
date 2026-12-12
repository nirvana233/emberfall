// No server. Browser requests are intercepted in-process and resolved from
// the chosen dist snapshot. Only the game's actual canvas enters the reel.
import { chromium } from 'playwright'
import { install } from './browser.mjs'
import { cases, width, height, n, crop, saveData, control, fileName, intro } from './plan.mjs'
import fs from 'node:fs'
import { resolve, join, sep } from 'node:path'
import { createHash } from 'node:crypto'
const position = process.argv.slice(2)
const tag = position.shift() ?? 'old'
if (!/^[a-zA-Z0-9_-]+$/.test(tag)) throw Error('Invalid snapshot tag')
const folder = resolve(tag === 'old' ? process.env.BEFORE_DIR || tag : process.env.AFTER_DIR || tag),
  base = 'http://127.0.0.1:51791/'
const html = fs.readFileSync(join(folder, 'index.html'), 'utf8')
const bundle = html.match(/src="\.\/assets\/(index-.*?\.js)"/)?.[1]
if (!bundle) throw Error('Not built')
const sha = createHash('sha256')
  .update(fs.readFileSync(join(folder, 'assets', bundle)))
  .digest('hex')
const names = position.length ? position : Object.keys(cases)
const stride = Number(process.env.STRIDE) || 1
const end = Math.min(n, Number(process.env.FRAMES) || n)
const preview = stride > 1 || end < n
const paths = preview ? 'preview' : 'frames'
const browser = await chromium.launch({
  headless: true,
  executablePath:
    process.env.CHROMIUM || (fs.existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
  args: [
    '--disable-webgl',
    '--disable-dev-shm-usage',
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
    '--disable-backgrounding-occluded-windows',
    '--autoplay-policy=no-user-gesture-required',
    '--disable-gpu',
    '--num-raster-threads=1',
    '--disable-accelerated-2d-canvas',
    '--mute-audio',
  ],
})
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a)
async function take(style) {
  const stage = cases[style],
    save = saveData(style),
    dir = join(paths, tag, style)
  fs.mkdirSync(dir, { recursive: true })
  const errors = [],
    records = [],
    start = performance.now()
  const p = await browser.newPage({
    viewport: { width, height },
    locale: 'zh-CN',
    deviceScaleFactor: 1,
    serviceWorkers: 'block',
  })
  try {
    p.on('pageerror', (err) => {
      console.warn(err.stack)
      errors.push(err.stack)
    })
    p.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.status() + ' ' + r.url())
    })
    await p.route('**/*', async (route) => {
      const url = route.request().url()
      if (!url.startsWith(base)) return route.abort()
      const rel = decodeURIComponent(new URL(url).pathname.slice(1)) || 'index.html'
      const path = resolve(folder, rel)
      if (!path.startsWith(folder + sep) || !fs.existsSync(path))
        return route.fulfill({ status: 404, body: 'missing' })
      return route.fulfill({ path })
    })
    await p.addInitScript(install, { save, seed: stage.seed, crop })
    await p.goto(base)
    await p.waitForFunction(() => window.reel?.state().locked, undefined, {
      polling: 50,
      timeout: 20000,
    })
    const state = () => p.evaluate(() => window.reel.state())
    const step = (keys, ticks, snap = false) =>
      p.evaluate((args) => window.reel.step(args), { ks: keys, ticks, snap })
    const before = await state()
    log(tag, style, 'locked', before)
    if (before.width !== width || before.height !== height) throw Error('Unexpected resolution')
    for (const [keys, ticks] of intro(style)) await step(keys, ticks)
    await p.evaluate(async () => document.fonts.ready)
    const ready = await state()
    if (ready.char !== stage.char || ready.loc !== stage.loc || ready.overlay)
      throw Error('Unexpected game state ' + JSON.stringify(ready))
    for (let f = 0; f < end; f++) {
      const keys = control(f),
        snap = f % stride === 0 || f === end - 1
      const { clock, draws, png } = await step(keys, 1, snap)
      if (png) fs.writeFileSync(join(dir, fileName(f)), Buffer.from(png, 'base64'))
      records.push({ f, clock, keys, draws, snap })
      if (f % 60 === 0) log(tag, style, f, draws.length)
    }
    const after = await state()
    const dur = after.clock - ready.clock
    if (Math.abs(dur - end / 60) > 1e-5) throw Error('Bad clock')
    const meta = {
      tag,
      bundle,
      sha,
      stage,
      style,
      crop,
      stride,
      end,
      ready,
      after,
      dur,
      records,
      errors,
    }
    fs.writeFileSync(join(dir, 'capture.json'), JSON.stringify(meta))
    if (errors.length) throw Error(errors.join('\n'))
    log(tag, style, 'done', end, 'frames in', (performance.now() - start) / 1000, 's')
  } finally {
    await p.close()
  }
}
try {
  for (const style of names) await take(style)
} finally {
  await browser.close()
}
