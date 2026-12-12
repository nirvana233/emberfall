import { sound } from './audio'
import { Arena, boot } from './game/scene'
import { Hud, type Command } from './ui/hud'
import { Controls, type Point } from './game/input'
import { applyLayout, measure, observePhoneViewport } from './game/layout'
import { Session, type GameEvent } from './game/session'
import { Profile, SAVE } from './progression/profile'
import { Panels } from './ui/panels'
import { residents } from './art/environment'
import { EXIT_X, EXIT_Y } from './game/content'
import { clamp } from './util/math'
import './ui/hud.css'
import './ui/panels.css'
import './ui/mobile.css'
import './ui/tower.css'
import './ui/duel.css'

const profile = new Profile()
let layout = measure(profile.settings.touch)
applyLayout(layout)
sound.configure(profile.settings)
sound.prepare(profile.style)
const session = new Session(profile, dispatch)
const controls = new Controls(session, command)
controls.clickGround = worldClick
const hud = new Hud(session, controls, layout, command)
controls.onGamepadChange = () => hud.labels()
const panels = new Panels(session, controls, hud, layout, resize)
const arena = new Arena(
  session,
  controls,
  layout,
  (x, w, h) => hud.draw(x, w, h),
  () => {
    const loader = document.getElementById('loading')!
    loader.classList.add('finished')
    window.setTimeout(() => loader.remove(), 360)
    if (!profile.persistent) hud.toast('浏览器未开启存储，当前进度仅本次有效', 'warn')
    if (session.phase === 'won') panels.open('victory')
    sound.music(session.place.music)
    if (document.fullscreenEnabled && !document.fullscreenElement)
      window.addEventListener('touchend', onPlayTouchEnd, { passive: true })
  },
)
boot(arena, layout)

function resize() {
  const next = measure(profile.settings.touch)
  if (next.rotated !== layout.rotated || next.phone !== layout.phone) controls.reset()
  layout = next
  applyLayout(layout)
  hud.resize(layout)
  panels.resize(layout)
  arena.resize(layout)
}
// Wait until the last finger lifts so a resize cannot interrupt a held joystick.
function onPlayTouchEnd(e: TouchEvent) {
  if (
    !layout.phone ||
    !e.isTrusted ||
    e.touches.length ||
    controls.loading ||
    controls.blocked ||
    session.finished
  )
    return
  if (!(e.target instanceof Element) || !e.target.closest('#world, [data-stick], [data-hold]')) return
  void fullscreen(true)
}
async function fullscreen(automatic = false) {
  // A manual toggle or a rejected request must also end the automatic attempt.
  window.removeEventListener('touchend', onPlayTouchEnd)
  if (automatic && document.fullscreenElement) return
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen({ navigationUI: 'hide' })
  } catch {
    if (!automatic) hud.toast('当前浏览器无法切换全屏', 'warn')
  }
}
function command(key: Command) {
  if (controls.loading) return
  if (key === 'fullscreen') {
    void fullscreen()
    return
  }
  if (key === 'sound') {
    profile.settings.muted = !profile.settings.muted
    sound.configure(profile.settings)
    profile.save()
    hud.soundIcon()
    sound.play('click')
    return
  }
  if (panels.visible) {
    panels.key(key)
    return
  }
  if (session.finished) return
  if (session.awaitingInput && key === 'confirm') {
    session.awaitingInput = false
    return
  }
  if (session.duel && !['pause', 'help', 'settings'].includes(key)) {
    if (session.duel.training && (key === 'hp' || key === 'mp')) {
      const reset = key === 'hp'
      session.practice(reset ? 'reset' : 'toggle')
      hud.toast(reset ? '已重置练习' : session.duel.targetMoving ? '陪练开始反击' : '陪练停止反击', 'good')
      sound.play('click')
    } else if (session.duel.training && key === 'confirm') {
      session.practice('coach')
      sound.play('click')
    } else if (key === 'confirm' || key === 'arena') panels.open('help')
    return
  }
  if (session.tower && !['hp', 'mp', 'pause', 'help', 'settings'].includes(key)) {
    if (key === 'boons' || key === 'bag' || key === 'heroes' || key === 'map') panels.open('boons')
    if (key === 'confirm') panels.open('help')
    return
  }
  if (session.trial && !['hp', 'mp', 'pause', 'help', 'settings'].includes(key)) {
    if (key === 'confirm' || key === 'party') panels.open('help')
    return
  }
  if (key === 'hp' || key === 'mp') {
    const result = session.potion(key)
    if (!result.ok) {
      hud.toast(result.text, 'warn')
      sound.play('error')
    }
  } else if (key === 'next') session.next()
  else if (key === 'resume') session.resume()
  else if (key === 'confirm') {
    if (session.phase === 'clear') session.next()
    else if (session.town) {
      const { x } = session.combat.hero
      if (Math.abs(x - residents[0].x) < 165) panels.open('forge')
      else if (Math.abs(x - residents[1].x) < 165) panels.open('shop')
      else if (!session.resume()) panels.open('map')
    } else if (session.phase === 'ready') panels.open('help')
  } else if (
    key === 'pause' ||
    key === 'settings' ||
    key === 'bag' ||
    key === 'skills' ||
    key === 'quests' ||
    key === 'map' ||
    key === 'help' ||
    key === 'heroes' ||
    key === 'party' ||
    key === 'arena' ||
    key === 'shop' ||
    key === 'forge'
  )
    panels.open(key)
}
function worldClick(point: Point, foe?: number) {
  if (session.town) {
    for (const [i, r] of residents.entries())
      if (Math.abs(point.x - r.x) < 104 && point.y > r.y - 213 && point.y < r.y + 12) {
        panels.open(i === 0 ? 'forge' : 'shop')
        return true
      }
  }
  if (session.phase === 'clear' && Math.abs(point.x - EXIT_X) < 142 && point.y > EXIT_Y - 260) {
    session.next()
    return true
  }
  if (!foe) arena.event({ type: 'walk', x: point.x, y: clamp(point.y, 492, 676) })
  return false
}
function dispatch(e: GameEvent) {
  if (e.type === 'room') {
    const nextRound = (session.trial?.round ?? session.duel?.round ?? 0) > 0
    controls.reset(nextRound && !panels.visible)
    panels.close()
    sound.prepare(session.style)
    if (session.trial || session.duel) sound.prepare(session.partner.style)
    sound.music(session.place.music)
    if (!session.duel?.training) sound.play(session.duel ? 'round' : 'portal')
  } else if (e.type === 'duel-go' || e.type === 'duel-ko' || e.type === 'duel-point') {
    sound.play(e.type === 'duel-go' ? 'bell' : e.type === 'duel-ko' ? 'knockout' : 'point')
  } else if (e.type === 'drill-clear') {
    sound.play('point')
  } else if (e.type === 'handoff') {
    hud.toast(e.reason + (session.duel ? '，由电脑完成本场切磋' : '，电脑队友接替战斗'), 'warn')
  } else if (e.type === 'blessing') {
    panels.open('blessing')
    sound.play('clear')
  } else if (e.type === 'defeat') {
    panels.open('defeat')
    sound.play('defeat')
  } else if (e.type === 'won') {
    panels.open('victory')
    sound.play('victory')
  } else if (e.type === 'clear') sound.play('clear')
  else if (e.type === 'wave') sound.play('danger')
  else if (e.type === 'revive' || e.type === 'level') sound.play('level')
  else if (e.type === 'restore') sound.play('potion')
  else if (e.type === 'reward') sound.play(e.gear ? 'loot' : 'coin')
  else if ('id' in e) {
    const id = e.type === 'hit' && (e.kind !== 'hero' || session.duel) ? e.sourceId : e.id
    const style = session.combat.heroes.find((a) => a.id === id)?.style
    const pan = clamp((e.x - session.player.x) / 900, -0.84, 0.84)
    sound.combat(e, pan, style)
    if (e.type === 'hit' && e.shatter) sound.play('freeze', pan)
    if (e.type === 'hit' && e.charge === 0) sound.play('thunder', pan)
  }
  hud.event(e)
  arena.event(e)
}
window.addEventListener('resize', resize)
observePhoneViewport(() => layout, resize)
document.addEventListener('fullscreenchange', () => {
  window.removeEventListener('touchend', onPlayTouchEnd)
  resize()
  hud.soundIcon()
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    controls.reset()
    if (
      !panels.visible &&
      !session.finished &&
      (session.trial || session.duel || session.phase === 'combat' || session.phase === 'interlude')
    )
      panels.open('pause')
    session.save()
  }
})
window.addEventListener('storage', (e) => {
  if ((e.key !== SAVE && e.key !== null) || profile.stale) return
  profile.checkStorage()
  if (profile.stale) {
    panels.storageChanged()
    hud.toast('其他页面更新了存档。本页已暂停保存，可在设置中导出或重新载入。', 'warn')
  }
})
window.addEventListener('pagehide', () => session.save())
window.addEventListener('blur', () => {
  if (
    !panels.visible &&
    !session.link &&
    !session.finished &&
    (session.trial || session.duel || session.phase === 'combat' || session.phase === 'interlude')
  )
    panels.open('pause')
})
