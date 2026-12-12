import { clamp } from '../util/math'

// The phone media query in index.html also applies before the JS bundle starts.
export function isRotated() {
  return !!getComputedStyle(document.body).getPropertyValue('--game-turn')
}

/** Undo the clockwise quarter-turn. Keep values outside the box for captured drags. */
export function relativePoint(box: DOMRect, clientX: number, clientY: number) {
  const x = (clientX - box.left) / box.width
  const y = (clientY - box.top) / box.height
  return isRotated() ? { x: y, y: 1 - x } : { x, y }
}

export type Layout = ReturnType<typeof measure>

// Mobile browser chrome can change 100dvh without a corresponding window resize.
export function observePhoneViewport(current: () => Layout, resize: () => void) {
  if (!current().phone || typeof ResizeObserver === 'undefined') return
  const app = document.getElementById('app')!
  new ResizeObserver(() => {
    const { w, h } = current()
    if (app.clientWidth !== w || app.clientHeight !== h) resize()
  }).observe(app)
}

export function measure(forceTouch = false) {
  const app = document.getElementById('app')!
  const w = app.clientWidth || 1440,
    h = app.clientHeight || 810
  const rotated = isRotated()
  const portrait = !rotated && w / h < 1.08
  const coarse = matchMedia('(pointer: coarse)').matches
  const touch = forceTouch || coarse || portrait || w < 720
  // A narrow desktop window or manually enabled touch controls should keep the original HUD.
  const phone = coarse && !portrait && Math.min(screen.width, screen.height) < 600 && Math.min(w, h) < 600
  const playHeight = portrait ? Math.min(h * 0.64, Math.max(h * 0.553, w * 1.075)) : h
  const worldWidth = portrait ? 1110 : clamp(Math.round((w / h) * 810), 1330, 1660)
  const hudScale = portrait ? w / 880 : Math.min(w / 1440, h / 660)
  const dialogScale = Math.min((w - 18) / (portrait ? 808 : 1050), (h - 18) / (portrait ? 1100 : 670))
  const bodyRatio = Math.sqrt((worldWidth * playHeight) / (810 * w))
  return {
    w,
    h,
    rotated,
    bodyRatio,
    playHeight,
    portrait,
    touch,
    phone,
    worldWidth,
    hudScale,
    dialogScale,
    uiHeight: playHeight / hudScale,
  }
}
export function applyLayout(layout: Layout) {
  const app = document.getElementById('app')!
  app.classList.toggle('portrait', layout.portrait)
  app.classList.toggle('touch', layout.touch)
  app.classList.toggle('phone', layout.phone)
  app.style.setProperty('--hudScale', String(layout.hudScale))
  app.style.setProperty('--dialogScale', String(layout.dialogScale))
  app.style.setProperty('--playH', layout.playHeight + 'px')
  app.style.setProperty('--uiH', layout.uiHeight + 'px')
  app.style.setProperty('--bottomH', (layout.h - layout.playHeight) / layout.hudScale + 'px')
  app.classList.toggle(
    'short-phone',
    layout.portrait && (layout.h - layout.playHeight) / layout.hudScale < 610,
  )
}
