// Frame-step Chromium, retaining all of Phaser's update/draw code unchanged.
export function install({ save, seed, crop }) {
  localStorage.setItem('emberfall.save.v1', JSON.stringify(save))
  Math.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const now = performance.now.bind(performance),
    time = Date.now.bind(Date)
  const raf = requestAnimationFrame.bind(window),
    caf = cancelAnimationFrame.bind(window)
  const timeout = window.setTimeout.bind(window),
    stop = window.clearTimeout.bind(window)
  let locked = false,
    id = 1e7,
    start = 0,
    t = 0,
    clockZero = 0,
    canvas,
    view,
    vc
  const frames = new Map(),
    tasks = new Map(),
    up = new Set()
  Object.defineProperty(performance, 'now', { value: () => (locked ? t : now()) })
  Date.now = () => (locked ? Math.round(t + clockZero) : time())
  window.requestAnimationFrame = (cb) => {
    const k = ++id,
      r = { cb }
    frames.set(k, r)
    if (!locked)
      r.token = raf((time) => {
        if (!locked && frames.delete(k)) {
          t = time
          cb(time)
        }
      })
    return k
  }
  window.cancelAnimationFrame = (k) => {
    const r = frames.get(k)
    if (r?.token) caf(r.token)
    frames.delete(k)
  }
  window.setTimeout = (cb, delay = 0, ...args) => {
    if (!locked || typeof cb !== 'function') return timeout(cb, delay, ...args)
    const k = ++id
    tasks.set(k, { cb, args, time: t + Number(delay) })
    return k
  }
  window.clearTimeout = (k) => {
    if (!tasks.delete(k)) stop(k)
  }
  function lock() {
    if (locked) return
    locked = true
    start = t
    clockZero = time() - t
    for (const r of frames.values()) if (r.token) caf(r.token)
    canvas = document.querySelector('#world canvas')
    view = document.createElement('canvas')
    view.width = crop.width
    view.height = crop.height
    vc = view.getContext('2d', { alpha: false, willReadFrequently: true })
  }
  const watch = new MutationObserver(() => {
    if (document.querySelector('#loading.finished')) {
      lock()
      watch.disconnect()
    }
  })
  watch.observe(document, { attributes: true, childList: true, subtree: true })
  function tick() {
    t += 1000 / 60 + 1e-7
    for (const [k, r] of tasks)
      if (r.time <= t) {
        tasks.delete(k)
        r.cb(...r.args)
      }
    for (const [k, r] of [...frames.entries()]) if (frames.delete(k)) r.cb(t)
  }
  function press(code, active) {
    window.dispatchEvent(
      new KeyboardEvent(active ? 'keydown' : 'keyup', {
        code,
        key: code,
        bubbles: true,
        cancelable: true,
      }),
    )
  }
  let draws = []
  const draw = CanvasRenderingContext2D.prototype.drawImage
  CanvasRenderingContext2D.prototype.drawImage = function (img, ...args) {
    if (this.canvas === canvas) {
      const m = this.getTransform()
      if (args.length === 8 && (Math.abs(m.f - 592) < 48 || Math.abs(m.f - 471) < 0.1)) {
        draws.push([
          m.e,
          m.f,
          +m.a.toFixed(5),
          +m.d.toFixed(5),
          img.width,
          img.height,
          ...args.map((x) => +x.toFixed(3)),
        ])
      }
    }
    return draw.call(this, img, ...args)
  }
  function step({ ks = [], ticks = 1, snap = false } = {}) {
    if (!locked) throw Error('No lock')
    for (const k of up)
      if (!ks.includes(k)) {
        press(k, false)
        up.delete(k)
      }
    for (const k of ks)
      if (!up.has(k)) {
        press(k, true)
        up.add(k)
      }
    for (let i = 0; i < ticks; i++) {
      draws = []
      tick()
    }
    if (snap)
      vc.drawImage(canvas, crop.left, crop.top, crop.width, crop.height, 0, 0, view.width, view.height)
    return {
      clock: (t - start) * 0.001,
      draws,
      png: snap ? view.toDataURL('image/png').slice(22) : null,
    }
  }
  const state = () => ({
    locked,
    t,
    q: frames.size,
    clock: (t - start) * 0.001,
    width: canvas?.width,
    height: canvas?.height,
    char: document.querySelector('.identity b')?.textContent,
    loc: document.querySelector('#location')?.textContent,
    overlay: document.querySelector('#overlay:not([hidden])')?.textContent?.slice(0, 80) ?? '',
  })
  window.reel = { step, state }
}
