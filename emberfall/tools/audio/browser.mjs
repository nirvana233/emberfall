// Headless integration check using the real Web Audio decoder and scheduling graph.
// No live server is needed. All requests are routed to the project's own files.
import assert from 'node:assert/strict'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from 'playwright'
import { build } from 'vite'

const bundle = await build({
  configFile: false,
  publicDir: false,
  logLevel: 'error',
  build: {
    write: false,
    minify: false,
    lib: { entry: 'src/audio/index.ts', name: 'gameAudio', formats: ['iife'] },
  },
})
const code = (Array.isArray(bundle) ? bundle[0] : bundle).output[0].code
const browser = await chromium.launch({
  executablePath:
    process.env.CHROME_PATH ||
    process.env.CHROMIUM ||
    (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
  args: ['--autoplay-policy=document-user-activation-required'],
})
try {
  const page = await browser.newPage()
  page.setDefaultTimeout(6000)
  if (process.env.SAMPLE_RATE) {
    await page.addInitScript((rate) => {
      const NativeContext = AudioContext
      window.AudioContext = class extends NativeContext {
        constructor(options) {
          super({ ...options, sampleRate: rate })
        }
      }
    }, Number(process.env.SAMPLE_RATE))
  }
  await page.addInitScript(() => {
    const connect = AudioNode.prototype.connect
    AudioNode.prototype.connect = function (target, ...args) {
      if (target instanceof AudioDestinationNode) {
        window.mixMeter = this.context.createAnalyser()
        mixMeter.fftSize = 32768
        connect.call(this, mixMeter)
      }
      return connect.call(this, target, ...args)
    }
  })
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  let reject = false
  let rejectFrost = true
  let rejectAstral = true
  const mediaRequests = []
  await page.route('https://audio.test/**', (route) => {
    const path = new URL(route.request().url()).pathname
    if (path.endsWith('.mp3')) mediaRequests.push(path)
    if (rejectFrost && path === '/sound/frost.mp3') {
      rejectFrost = false
      return route.fulfill({ status: 503, body: 'transient' })
    }
    if (rejectAstral && path === '/sound/astral.mp3') {
      rejectAstral = false
      return route.fulfill({ status: 503, body: 'transient' })
    }
    if (reject && path === '/sound/dusk.mp3') {
      reject = false
      return route.fulfill({ status: 503, body: 'transient' })
    }
    if (/^\/sound\/[a-z]+\.mp3$/.test(path)) {
      return route.fulfill({ path: resolve('public' + path), contentType: 'audio/mpeg' })
    }
    return route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Web Audio</title>' })
  })
  await page.goto('https://audio.test/')
  await page.addScriptTag({ content: code })
  assert.ok(
    await page.evaluate(async () => {
      const sound = (window.sound = gameAudio.sound)
      sound.prepare('wind')
      sound.music('day')
      await Promise.all(sound.downloads.values())
      window.addEventListener(
        'keydown',
        () => {
          window.startAt = performance.now()
          window.meter = sound.ctx.createAnalyser()
          meter.fftSize = 32768
          sound.fx.connect(meter)
          sound.play('swing')
        },
        { once: true },
      )
      return !sound.ctx
    }),
  )
  await page.waitForFunction(() => sound.bank && !sound.ctx)
  assert.deepEqual([...mediaRequests].sort(), ['/sound/day.mp3', '/sound/events.mp3'])
  await page.keyboard.press('x')
  await page.waitForFunction(() => sound.bank && sound.ctx.state === 'running')
  const decodedAt = await page.evaluate(() => Math.round(performance.now() - startAt))
  await page.waitForFunction(() => sound.active?.track === 'day')
  const initial = await page.evaluate(() => ({
    sampleRate: sound.ctx.sampleRate,
    seconds: sound.bank.duration,
    firstCue: sound.last.has('swing'),
    bgmDelay: Math.round(performance.now() - startAt),
  }))
  console.log('initial decode', { decodedAt, ...initial })
  assert.ok(Math.abs(initial.seconds - statSync('public/sound/events.mp3').size / 20_000) < 0.15)
  assert.ok(initial.firstCue, 'the first keypress should produce a sound')
  await page.waitForFunction(() => sound.voices === 0)
  const measured = await page.evaluate(() => {
    const data = new Float32Array(meter.fftSize)
    meter.getFloatTimeDomainData(data)
    return Math.max(...data.map(Math.abs))
  })
  console.log('first swing peak', measured)
  assert.ok(measured > 0.02 && measured < 1)
  assert.ok(
    await page.evaluate(() => {
      sound.play('hit', -0.8)
      sound.play('hit', -0.8)
      const guard = sound.voices === 1
      sound.pause(true)
      sound.play('crit')
      sound.play('open')
      return guard && sound.voices === 2 && !sound.last.has('crit')
    }),
  )
  await page.waitForFunction(() => sound.musicBus.gain.value < 0.18)
  await page.evaluate(() => {
    sound.pause(false)
    sound.configure({ muted: true })
  })
  await page.waitForFunction(() => sound.master.gain.value < 0.001)
  await page.evaluate(() => {
    sound.configure({ muted: false, master: 2, sfx: -1, music: NaN })
    Object.defineProperty(document, 'hidden', { value: true, configurable: true })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await page.waitForFunction(() => sound.ctx.state === 'suspended')
  assert.ok(
    await page.evaluate(() => {
      sound.play('level')
      delete document.hidden
      document.dispatchEvent(new Event('visibilitychange'))
      return (
        !sound.last.has('level') &&
        sound.settings.master === 1 &&
        sound.settings.sfx === 0 &&
        sound.settings.music === gameAudio.DEFAULT_AUDIO.music
      )
    }),
  )
  await page.waitForFunction(() => sound.ctx.state === 'running')
  await page.evaluate(() => sound.configure({ music: 1, sfx: 1, master: 1 }))
  await page.waitForFunction(() => sound.musicBus.gain.value > 0.99)
  const peak = await page.evaluate(async () => {
    for (const cue of ['slam', 'hit', 'crit', 'enemyDown', 'loot', 'coin', 'clear', 'level']) {
      sound.play(cue)
    }
    const start = sound.ctx.currentTime
    while (sound.ctx.currentTime - start < 0.49) {
      await new Promise((resolve) => requestAnimationFrame(resolve))
    }
    const data = new Float32Array(mixMeter.fftSize)
    mixMeter.getFloatTimeDomainData(data)
    return Math.max(...data.map(Math.abs))
  })
  console.log('stacked room clear peak at maximum volume', peak)
  assert.ok(peak > 0.08 && peak <= 0.881)
  assert.ok(
    await page.evaluate(() => {
      const before = sound.last.get('swing').time
      sound.combat({ type: 'action', kind: 'hero', motion: 'slash1' }, 0, 'frost')
      return sound.last.get('swing').time > before && !sound.last.has('iceSwing')
    }),
    'a missing optional bank should still give immediate feedback',
  )
  await page.waitForFunction(() => sound.accents.get('frost')?.retry > 0)
  await page.evaluate(() => window.dispatchEvent(new Event('online')))
  await page.waitForFunction(() => sound.accents.get('frost')?.buffer)
  assert.ok(
    await page.evaluate(() => {
      sound.prepare('frost')
      sound.combat({ type: 'action', kind: 'hero', motion: 'slash1' }, 0, 'frost')
      sound.play('freeze', 0.32)
      const first = sound.last.get('freeze')
      sound.play('freeze', 0.43)
      return (
        sound.last.has('iceSwing') &&
        first === sound.last.get('freeze') &&
        Math.abs(sound.accents.get('frost').buffer.duration - 18.55) < 0.1
      )
    }),
  )
  assert.equal(mediaRequests.filter((path) => path === '/sound/frost.mp3').length, 2)
  await page.waitForFunction(() => sound.voices === 0)
  assert.ok(
    await page.evaluate(() => {
      if (sound.accents.has('thunder')) return false
      sound.configure({ muted: true })
      sound.prepare('thunder')
      return !sound.accents.get('thunder').loading
    }),
    'do not transfer a third fighter until requested and unmuted',
  )
  // The single-file edition resolves relative names to locally embedded data.
  // Simulate that path without a server, including simultaneous room changes.
  assert.ok(
    await page.evaluate((base64) => {
      const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))
      const url = URL.createObjectURL(new Blob([bytes], { type: 'audio/mpeg' }))
      window.emberfallFile = (name) => (name === 'sound/thunder.mp3' ? url : './' + name)
      sound.configure({ muted: false })
      sound.play('thunder')
      sound.prepare('thunder')
      sound.music('reef')
      sound.music('day')
      return sound.last.has('quake') && !sound.last.has('thunder')
    }, readFileSync('public/sound/thunder.mp3').toString('base64')),
  )
  await page.waitForFunction(() => sound.accents.get('thunder').buffer && sound.voices === 0)
  assert.ok(!mediaRequests.includes('/sound/thunder.mp3'))
  const storm = await page.evaluate(async () => {
    const url = window.emberfallFile('sound/thunder.mp3')
    URL.revokeObjectURL(url)
    delete window.emberfallFile
    sound.combat({ type: 'action', kind: 'hero', motion: 'slash1' }, -0.64, 'thunder')
    sound.combat({ type: 'action', kind: 'hero', motion: 'slash1' }, 0.64, 'frost')
    sound.combat(
      { type: 'strike', kind: 'hero', motion: 'ultimate', index: 8, final: true },
      -0.64,
      'thunder',
    )
    sound.play('lionCrit')
    sound.play('thunder', -0.64)
    sound.play('thunder', -0.64)
    sound.combat({ type: 'hit', kind: 'grunt', arc: 2, move: 'ultimate' }, -0.12, 'thunder')
    sound.combat({ type: 'hit', kind: 'grunt', arc: 3, move: 'ultimate' }, 0.26, 'thunder')
    sound.play('freeze', 0.64)
    sound.play('bossDown')
    const voices = sound.voices
    const start = sound.ctx.currentTime
    while (sound.ctx.currentTime - start < 0.49) {
      await new Promise((resolve) => requestAnimationFrame(resolve))
    }
    const data = new Float32Array(mixMeter.fftSize)
    mixMeter.getFloatTimeDomainData(data)
    return {
      seconds: sound.accents.get('thunder').buffer.duration,
      peak: Math.max(...data.map(Math.abs)),
      voices,
      party: ['lionJab', 'iceSwing', 'lionFinish', 'thunder', 'lionArc2', 'lionArc3', 'freeze'].every((cue) =>
        sound.last.has(cue),
      ),
    }
  })
  console.log('offline thunder bank and simultaneous co-op finish at maximum volume', storm)
  assert.ok(Math.abs(storm.seconds - statSync('public/sound/thunder.mp3').size / 20_000) < 0.15)
  assert.equal(storm.voices, 9)
  assert.ok(storm.party && storm.peak > 0.08 && storm.peak <= 0.881)
  assert.ok(!mediaRequests.includes('/sound/astral.mp3'))
  await page.waitForFunction(() => sound.voices === 0)
  assert.ok(
    await page.evaluate(() => {
      sound.configure({ sfx: 0 })
      sound.prepare('astral')
      return !sound.accents.get('astral').loading
    }),
    'silent devices should not fetch the mage bank',
  )
  assert.ok(
    await page.evaluate(() => {
      sound.configure({ sfx: 1 })
      sound.combat({ type: 'strike', kind: 'hero', motion: 'slash1' }, -0.4, 'astral')
      return sound.voices === 1 && sound.last.has('projectile') && !sound.last.has('starShot')
    }),
    'a shot should sound immediately if the dedicated bank is missing',
  )
  await page.waitForFunction(() => sound.accents.get('astral').retry > 0)
  await page.evaluate(() => {
    window.dispatchEvent(new Event('online'))
    sound.prepare('astral')
    sound.music('tower')
    sound.music('day')
  })
  await page.waitForFunction(() => sound.accents.get('astral').buffer && sound.voices === 0)
  assert.equal(mediaRequests.filter((path) => path === '/sound/astral.mp3').length, 2)
  const flame = await page.evaluate(async () => {
    if (sound.last.has('starShot')) return null
    const hero = { kind: 'hero', id: 0 }
    const cast = (motion, type = 'action', index = 0, final = true) =>
      sound.combat({ ...hero, type, motion, index, final }, -0.51, 'astral')
    const wait = async (duration) => {
      const start = sound.ctx.currentTime
      while (sound.ctx.currentTime - start < duration) {
        await new Promise((resolve) => requestAnimationFrame(resolve))
      }
    }
    cast('slash3')
    await wait(0.13)
    cast('slash3', 'strike')
    await wait(0.16)
    sound.combat({ type: 'hit', kind: 'grunt', move: 'slash3', reflux: true, combo: 3 }, 0.26, 'astral')
    const first = sound.last.get('reflux')
    sound.play('reflux')
    if (!first || first !== sound.last.get('reflux')) return null
    cast('ultimate')
    await wait(0.28)
    if (sound.last.has('starPhoenix')) return null
    cast('ultimate', 'strike', 0, false)
    sound.combat({ ...hero, type: 'strike', motion: 'ultimate', final: true }, 0.51, 'thunder')
    sound.play('thunder', 0.51)
    sound.play('starCrit')
    await wait(0.09)
    const original = sound.last.get('starPhoenix')
    cast('ultimate', 'strike', 1, false)
    if (!original || original !== sound.last.get('starPhoenix')) return null
    cast('ultimate', 'strike', 8)
    await wait(0.23)
    const signal = new Float32Array(mixMeter.fftSize)
    mixMeter.getFloatTimeDomainData(signal)
    return {
      seconds: sound.accents.get('astral').buffer.duration,
      peak: Math.max(...signal.map(Math.abs)),
      sequence: [
        'starCharge',
        'starVolley',
        'starNova',
        'reflux',
        'starChant',
        'starPhoenix',
        'starFeather',
        'starFinish',
      ].every((cue) => sound.last.has(cue)),
    }
  })
  console.log('astral recovery, projectile timing, phoenix and co-op peak', flame)
  assert.ok(flame?.sequence && flame.peak > 0.08 && flame.peak <= 0.881)
  assert.ok(Math.abs(flame.seconds - statSync('public/sound/astral.mp3').size / 20_000) < 0.15)
  for (const name of [
    'day',
    'dusk',
    'night',
    'boss',
    'haven',
    'surf',
    'reef',
    'aurora',
    'dragon',
    'tower',
    'eclipse',
    'arena',
  ]) {
    await page.evaluate((track) => sound.music(track), name)
    await page.waitForFunction((track) => sound.active?.track === track, name)
    const result = await page.evaluate(() => {
      const { source } = sound.active
      const b = source.buffer
      const a = Math.round(source.loopStart * b.sampleRate)
      const z = Math.round(source.loopEnd * b.sampleRate)
      let residual = 0
      for (let c = 0; c < b.numberOfChannels; c++) {
        const x = b.getChannelData(c)
        residual = Math.max(residual, Math.abs(x[a - 1] - x[z - 1]))
      }
      return { duration: b.duration, residual, loops: source.loop && source.loopEnd < b.duration }
    })
    console.log(name, result)
    assert.ok(result.loops && result.residual < 0.001)
    if (name === 'tower') {
      await page.waitForFunction(() => sound.voices === 0)
      assert.ok(
        await page.evaluate(() => {
          const music = sound.active.source
          sound.pause(true)
          sound.play('lionKick')
          sound.play('blessing')
          sound.play('blessing')
          sound.music('tower')
          return sound.voices === 1 && sound.last.has('blessing') && sound.active.source === music
        }),
        'choosing a star while paused should play once without restarting the floor music',
      )
      // Chromium may stop evaluating an AudioParam on an idle action bus.
      // The playing score still ramps down while the panel is open.
      await page.waitForFunction(() => sound.musicBus.gain.value < 0.31)
      await page.waitForFunction(() => sound.ctx.currentTime - sound.last.get('blessing').time > 0.61)
      const blessing = await page.evaluate(() => {
        const data = new Float32Array(meter.fftSize)
        meter.getFloatTimeDomainData(data)
        sound.pause(false)
        return Math.max(...data.map(Math.abs))
      })
      console.log('star blessing peak while combat is paused', blessing)
      assert.ok(blessing > 0.05 && blessing < 1)
    }
    if (name === 'arena') {
      await page.waitForFunction(() => sound.voices === 0)
      const duel = await page.evaluate(async () => {
        const source = sound.active.source
        const peaks = []
        const data = new Float32Array(meter.fftSize)
        for (const cue of ['round', 'bell', 'knockout', 'point']) {
          sound.pause(cue !== 'bell')
          const count = sound.voices
          sound.play(cue)
          sound.play(cue)
          if (sound.voices !== count + 1 || !sound.last.has(cue)) return null
          const start = sound.ctx.currentTime
          while (sound.ctx.currentTime - start < 0.44) {
            await new Promise((resolve) => requestAnimationFrame(resolve))
          }
          meter.getFloatTimeDomainData(data)
          peaks.push(Math.max(...data.map(Math.abs)))
        }
        sound.pause(false)
        sound.music('arena')
        return { peaks, continuous: source === sound.active.source }
      })
      console.log('arena signals across pause and resume', duel)
      assert.ok(duel?.continuous && duel.peaks.every((x) => x > 0.05 && x < 1))
    }
  }
  await page.evaluate(() => {
    sound.music('day')
    sound.music('dusk')
    sound.music('boss')
  })
  await page.waitForFunction(() => sound.active?.track === 'boss' && !sound.loadingTrack)
  // An aborted request and an immediate switch back must not strand the old music.
  await page.evaluate(() => {
    sound.music('day')
    sound.music('night')
    sound.music('day')
  })
  await page.waitForFunction(() => sound.active?.track === 'day' && !sound.loadingTrack)
  reject = true
  await page.evaluate(() => sound.music('dusk'))
  await page.waitForFunction(() => sound.musicRetry > 0)
  assert.equal(await page.evaluate(() => sound.active?.track), 'day')
  await page.evaluate(() => window.dispatchEvent(new Event('online')))
  await page.waitForFunction(() => sound.active?.track === 'dusk')
  await page.evaluate(() => sound.music('none'))
  await page.waitForFunction(() => !sound.active && sound.voices === 0)
  assert.deepEqual(errors, [])
  console.log(
    'autoplay, repeat guards, menu duck, mute, suspension, stage changes, co-op effects, arena cues, astral spells, offline assets, connection recovery and loops passed',
  )
} finally {
  await browser.close()
}
