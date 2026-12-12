import { chromium } from 'playwright'
import { strict as assert } from 'node:assert'
import { existsSync } from 'node:fs'
import { mkdir } from 'node:fs/promises'

const base = process.env.BASE_URL ?? 'http://127.0.0.1:3000/'
const shots = process.env.CAPTURES
const secondHero = process.env.ASTRAL ? '绯璃' : process.env.THUNDER ? '曜鸣' : '霜翎'
if (shots) await mkdir(shots, { recursive: true })
const browser = await chromium.launch({
  executablePath:
    process.env.CHROME_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
  args: [
    '--disable-webgl',
    '--disable-dev-shm-usage',
    '--disable-renderer-backgrounding',
    '--disable-background-timer-throttling',
    '--disable-backgrounding-occluded-windows',
  ],
})
const failures = [],
  masks = [[], []],
  results = [[], []]
const take = async (p, name) => {
  if (shots) await p.screenshot({ path: shots + '/' + name + '.png' })
}
const pages = await Promise.all(
  [0, 1].map(async (i) => {
    const p = await browser.newPage({ viewport: { width: 1280, height: 720 }, locale: 'zh-CN' })
    p.on('pageerror', (e) => failures.push(e.stack))
    p.on('websocket', (ws) => {
      if (!ws.url().endsWith('/party/v1')) return
      ws.on('framereceived', ({ payload }) => {
        const m = JSON.parse(payload.toString())
        if (m.kind === 'frames') masks[i].push(...m.inputs)
        if (['done', 'paused', 'end'].includes(m.kind)) results[i].push(m)
      })
    })
    return p
  }),
)
const [host, guest] = pages
const both = (fn) => Promise.all(pages.map(fn))
const act = (p, key) => p.locator('[data-do="' + key + '"]').click({ timeout: 5000 })
async function join() {
  await both((p) => p.keyboard.press('o'))
  if (process.env.THUNDER || process.env.ASTRAL) await act(host, 'teammate')
  if (process.env.ASTRAL) await act(host, 'teammate')
  await act(host, 'host')
  const number = await host.locator('#party-code').textContent({ timeout: 7000 })
  assert.match(number, /^\d{6}$/)
  await guest.locator('#join-number').fill(number)
  await guest.keyboard.press('Enter')
  await both((p) => p.waitForSelector('#trial-timer', { timeout: 10000 }))
  await both((p) => p.waitForSelector('#loading', { state: 'detached', timeout: 15000 }))
  await both((p) =>
    p.waitForFunction(() => document.getElementById('match-mode').textContent.includes('在线协作')),
  )
  assert.equal(await host.locator('.identity b').textContent(), '苍岚')
  assert.equal(await guest.locator('.identity b').textContent(), secondHero)
  console.log('Joined from two isolated browser contexts, assigned distinct heroes')
}
try {
  await both(async (p) => {
    await p.goto(base)
    await p.waitForSelector('#loading', { state: 'detached', timeout: 25000 })
  })
  await join()
  await both((p) => p.keyboard.down('x'))
  await both((p) => p.waitForFunction(() => document.getElementById('trial-timer')?.textContent === '03:59'))
  await guest.keyboard.press('g')
  await host.keyboard.press('s')
  await host.waitForTimeout(620)
  await guest.keyboard.press('Escape')
  await host.waitForFunction(() => document.querySelector('#trial-message')?.innerText.includes('队友已暂停'))
  const stopped = masks[0].length
  await take(host, 'syncpause')
  await host.waitForTimeout(340)
  assert.equal(stopped, masks[0].length)
  assert.deepEqual(masks[1], masks[0])
  console.log('Shared pause and identical authoritative input for', stopped / 2, 'ticks')
  await guest.keyboard.press('Escape')
  await both((p) => p.keyboard.up('x'))
  await both((p) => p.keyboard.down('x'))
  await both((p) => p.keyboard.press('d'))
  await host.waitForTimeout(1200)
  assert.ok(masks[0].length > stopped)
  await both((p, i) => take(p, 'side' + i))
  if (process.env.PLAY_THROUGH) {
    const deadline = Date.now() + 135000
    let iteration = 0
    while (Date.now() < deadline && !(await host.locator('.settlement').count())) {
      await both(async (p, i) => {
        await p.keyboard.up('x')
        await p.keyboard.down('x')
        const k = ['d', 's', 'g', 'a', 'h', 'f', '1', '2'][(iteration + i * 2) % 8]
        await p.keyboard.press(k)
      })
      await host.waitForTimeout(390)
      iteration++
    }
    await both((p) => p.waitForSelector('.paired', { timeout: 5000 }))
    await both((p, i) => take(p, 'teamend' + i))
    assert.deepEqual(masks[0], masks[1])
    assert.deepEqual(results[0], results[1])
    assert.equal(results[1].at(-1)?.kind, 'done')
    const won = results[1].at(-1).won
    const balance = won ? 860 : 380
    await both(async (p) => {
      assert.equal(await p.locator('.paired.victory').count(), Number(won))
      await act(p, 'leave-trial')
      assert.equal(Number(await p.locator('#balance').innerText()), balance)
    })
    console.log('Synchronized result', results[1].at(-1), 'and balance', balance)
    assert.ok(won, 'The test party did not defeat both bosses')
  } else {
    await host.keyboard.press('Escape')
    await act(host, 'quit-trial')
    await act(host, 'leave-trial')
    await guest.waitForFunction(
      () => document.querySelector('#match-mode')?.textContent.includes('电脑队友'),
      null,
      { timeout: 5000 },
    )
    assert.equal(await guest.locator('.identity b').textContent(), secondHero)
    await take(guest, 'fallback')
    assert.equal(await host.locator('#location').textContent(), '落枫长桥')
    await guest.keyboard.press('Escape')
    await act(guest, 'quit-trial')
    await act(guest, 'leave-trial')
    assert.equal(await guest.locator('.identity b').textContent(), '苍岚')
    assert.equal(await guest.locator('#balance').textContent(), '380')
    console.log(
      'Host departure preserved guest control of 2P with a computer partner, both adventures restored',
    )
  }
  assert.deepEqual(failures, [])
} catch (e) {
  await both((p, i) => take(p, 'online-failure-' + i))
  console.error(failures, results)
  throw e
} finally {
  await browser.close()
}
