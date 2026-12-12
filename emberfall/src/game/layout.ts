import { clamp } from '../util/math'

export type Layout = ReturnType<typeof measure>
export function measure(forceTouch = false) {
  const w = window.innerWidth || 1440,
    h = window.innerHeight || 810
  const portrait = w / h < 1.08,
    touch = forceTouch || matchMedia('(pointer:coarse)').matches || portrait || w < 720
  const playHeight = portrait ? Math.min(h * 0.64, Math.max(h * 0.553, w * 1.075)) : h
  const worldWidth = portrait ? 1110 : clamp(Math.round((w / h) * 810), 1330, 1660)
  const hudScale = portrait ? w / 880 : Math.min(w / 1440, h / 660)
  const dialogScale = Math.min((w - 18) / (portrait ? 808 : 1050), (h - 18) / (portrait ? 1100 : 670))
  const bodyRatio = Math.sqrt((worldWidth * playHeight) / (810 * w))
  return {
    w,
    h,
    bodyRatio,
    playHeight,
    portrait,
    touch,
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
