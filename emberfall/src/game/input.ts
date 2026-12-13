import { ASTRAL, type Button } from '../combat'
import type { HeroInput } from '../party/trial'
import type { Session } from './session'
import type { Settings } from '../progression/profile'
import { clamp } from '../util/math'
import { GamepadMenu, Gamepads, padLabels } from './gamepad'
import { relativePoint } from './layout'

export type Bind =
  | Button
  | 'left'
  | 'right'
  | 'up'
  | 'down'
  | 'hp'
  | 'mp'
  | 'skills'
  | 'map'
  | 'quests'
  | 'bag'
  | 'pause'
  | 'help'
  | 'confirm'
  | 'party'
  | 'heroes'
  | 'arena'
const common = {
  left: 'ArrowLeft',
  right: 'ArrowRight',
  up: 'ArrowUp',
  down: 'ArrowDown',
  hp: 'Digit1',
  mp: 'Digit2',
  map: 'KeyM',
  heroes: 'KeyN',
  party: 'KeyO',
  arena: 'KeyY',
  quests: 'KeyT',
  bag: 'KeyB',
  pause: 'Escape',
  help: 'Slash',
  confirm: 'Enter',
}
export const BINDINGS: Record<Settings['controls'], Record<Bind, string>> = {
  classic: {
    ...common,
    attack: 'KeyX',
    jump: 'KeyC',
    dash: 'Space',
    rise: 'KeyA',
    rush: 'KeyS',
    spin: 'KeyD',
    slam: 'KeyF',
    wave: 'KeyG',
    ultimate: 'KeyH',
    skills: 'KeyK',
  },
  wasd: {
    ...common,
    left: 'KeyA',
    right: 'KeyD',
    up: 'KeyW',
    down: 'KeyS',
    attack: 'KeyJ',
    jump: 'KeyK',
    dash: 'KeyL',
    rise: 'KeyQ',
    rush: 'KeyE',
    spin: 'KeyR',
    slam: 'KeyF',
    wave: 'KeyU',
    ultimate: 'KeyI',
    skills: 'KeyV',
  },
}
const secondBindings: Record<string, Bind> = {
  ArrowLeft: 'left',
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowRight: 'right',
  Numpad1: 'attack',
  Numpad2: 'jump',
  Numpad3: 'dash',
  Numpad4: 'rise',
  Numpad5: 'rush',
  Numpad6: 'spin',
  Numpad7: 'slam',
  Numpad8: 'wave',
  Numpad9: 'ultimate',
  Numpad0: 'hp',
  NumpadDecimal: 'mp',
}
const alt: Record<string, Bind> = {
  KeyZ: 'rise',
  ShiftLeft: 'dash',
  ShiftRight: 'dash',
  KeyX: 'attack',
  KeyC: 'jump',
  Space: 'dash',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'up',
  ArrowDown: 'down',
  KeyJ: 'attack',
  KeyL: 'dash',
  Numpad1: 'hp',
  Numpad2: 'mp',
  NumpadEnter: 'confirm',
  KeyP: 'pause',
  KeyI: 'bag',
}
export const actionLabels: Record<Exclude<Bind, Button> | 'attack' | 'jump' | 'dash', string> = {
  attack: '普攻',
  jump: '跳跃',
  dash: '闪避',
  left: '左移',
  right: '右移',
  up: '向上',
  down: '向下',
  hp: '生命药剂',
  mp: '魔力药剂',
  heroes: '角色',
  party: '组队',
  arena: '竞技',
  skills: '技能',
  map: '地图',
  quests: '委托',
  bag: '背包',
  pause: '暂停',
  help: '操作说明',
  confirm: '交互',
}
const displayKey: Record<string, string> = {
  ArrowLeft: '←',
  ArrowRight: '→',
  ArrowUp: '↑',
  ArrowDown: '↓',
  Space: 'Space',
  Escape: 'Esc',
  Slash: '?',
}
export function keyName(key: Bind, scheme: Settings['controls']) {
  const code = BINDINGS[scheme][key]
  return displayKey[code] ?? code.replace(/^(Key|Digit)/, '')
}
export const quickCommands: Bind[] = [
  'bag',
  'skills',
  'map',
  'quests',
  'party',
  'arena',
  'heroes',
  'help',
  'pause',
  'hp',
  'mp',
  'confirm',
]
export type Point = { x: number; y: number }

// Work in the HUD's unzoomed, landscape coordinates, even on a rotated phone.
function phoneStick(element: HTMLElement, start: PointerEvent) {
  const hud = element.parentElement!
  const box = hud.getBoundingClientRect()
  const width = hud.clientWidth,
    height = hud.clientHeight
  const point = (e: PointerEvent) => {
    const p = relativePoint(box, e.clientX, e.clientY)
    return { x: p.x * width, y: p.y * height }
  }
  const right = width * 0.4,
    top = height * 0.4
  let { x: cx, y: cy } = point(start)
  if (cx > right || cy < top) return

  const size = element.offsetWidth
  const radius = size / 2
  const homeX = element.offsetLeft + radius,
    homeY = element.offsetTop + radius
  // Start exactly under the thumb, even when the first touch is near an edge.
  const left = Math.min(cx, radius),
    bottom = Math.max(cy, height - radius)
  const place = () => {
    const x = clamp(cx, left, right) - homeX
    const y = clamp(cy, top, bottom) - homeY
    element.style.translate = `${x}px ${y}px`
  }
  place()
  return (e: PointerEvent) => {
    const p = point(e)
    const dx = p.x - cx,
      dy = p.y - cy
    const distance = Math.hypot(dx, dy)
    if (distance > radius) {
      // Only the visible base is bounded. A swipe outside can still reverse immediately.
      cx = p.x - (dx * radius) / distance
      cy = p.y - (dy * radius) / distance
      place()
    }
    return { x: (p.x - cx) / size, y: (p.y - cy) / size }
  }
}

export class Controls {
  blocked = false
  private busy = false
  /** Optional HUD notification when controller assignments or local labels change. */
  onGamepadChange?: () => void
  private pads = new Gamepads()
  private padMenu = new GamepadMenu()
  private padMenuActive = false
  private padLabels = false
  private padStatus = '0-false-false'
  private focused = true
  private second = new Map<string, Bind>()
  private secondPending = new Set<Bind>()
  private keys = new Map<string, Bind>()
  private pointers = new Map<number, Bind>()
  private pending = new Set<Bind>()
  private target?: Point & { id?: number; deadline: number }
  private joystick?: { id: number; element: HTMLElement; follow?: (e: PointerEvent) => Point; tap?: Point }
  private axis = { x: 0, y: 0 }
  private pointerTarget = -1
  private chase = false
  private session: Session
  private command: (key: Bind) => void
  public toWorld: (x: number, y: number) => Point = (x, y) => ({ x, y })
  public interactAt: (point: Point) => boolean = () => false
  public onWalk?: (point: Point) => void
  constructor(session: Session, command: (key: Bind) => void) {
    this.session = session
    this.command = command
    if (typeof window === 'undefined') return
    window.addEventListener('keydown', this.keydown)
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code)
      this.second.delete(e.code)
    })
    window.addEventListener('pointerup', this.pointerup)
    window.addEventListener('pointercancel', this.pointerup)
    window.addEventListener('pointermove', this.drag, { passive: true })
    window.addEventListener('pointerdown', this.pointerdown)
    window.addEventListener('contextmenu', (e) => e.preventDefault())
    window.addEventListener('blur', () => {
      this.focused = false
      this.reset()
      this.pads.reset(true)
    })
    window.addEventListener('focus', () => {
      this.focused = true
    })
  }
  get couch() {
    return this.session.partyMode === 'couch'
  }
  get loading() {
    return this.busy
  }
  set loading(value: boolean) {
    this.busy = value
    // The scene skips polling during asset transfers. Release any buttons
    // pressed while the loading mask was covering the game.
    if (value) this.pads.reset(true)
  }
  get scheme() {
    return this.couch ? 'wasd' : this.session.profile.settings.controls
  }
  /** Connected standard controllers, including pads beyond the two playable seats. */
  get gamepadCount() {
    return this.pads.count
  }
  /** Whether the local HUD currently uses pad prompts. */
  get usingGamepad() {
    return this.padLabels
  }
  /** In shared-screen play, a single controller belongs to the second player. */
  get partnerGamepad() {
    return this.couch && this.gamepadCount > 0
  }
  label(action: Bind) {
    if (this.usingGamepad && Object.hasOwn(padLabels, action))
      return padLabels[action as keyof typeof padLabels]
    return keyName(action, this.scheme)
  }
  private prompts(pad: boolean) {
    this.padLabels = pad && this.gamepadCount > (this.couch ? 1 : 0)
    const status = this.gamepadCount + '-' + this.usingGamepad + '-' + this.partnerGamepad
    if (status !== this.padStatus) {
      this.padStatus = status
      this.onGamepadChange?.()
    }
  }
  private manualInput() {
    this.padMenu.reset()
    this.padMenuActive = false
    this.prompts(false)
  }
  private get interact() {
    return this.session.town || this.session.phase === 'clear'
  }
  /** Poll once per rendered frame, including while a modal blocks simulation. */
  pollGamepads(nowMs = performance.now()) {
    if (this.loading || !this.focused || (typeof document !== 'undefined' && document.hidden)) {
      this.pads.reset(true)
      return
    }
    const action = this.pads.poll(this.couch, this.blocked, nowMs)
    const local = this.pads.local
    this.prompts(local.used || this.usingGamepad)
    if (!this.gamepadCount) {
      if (this.padMenuActive) this.manualInput()
      return
    }
    if (this.blocked) {
      if (action || this.usingGamepad) this.padMenuActive = true
      // A click can replace a dialog without unblocking the game. Keep held
      // directions from repeating into the next screen or room-code digit.
      if (action === 'back' || action === 'confirm') this.pads.reset()
      if (this.padMenuActive) this.padMenu.drive(action, () => this.command('pause'))
      return
    }
    if (action === 'back') {
      this.command('pause')
      if (this.blocked) {
        this.padMenuActive = true
        this.padMenu.drive(undefined, () => this.command('pause'))
      }
      return
    }
    if (local.used) this.target = undefined
    if (this.interact && local.pressed('jump')) {
      this.command('confirm')
      return
    }
    if (local.pressed('hp')) this.command('hp')
    if (local.pressed('mp')) this.command('mp')
  }
  private bind(code: string) {
    const keys = BINDINGS[this.scheme]
    return (Object.keys(keys) as Bind[]).find((k) => keys[k] === code) ?? alt[code]
  }
  private keydown = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    if (!e.repeat) this.manualInput()
    if (
      (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) &&
      !['Escape', 'Enter'].includes(e.code)
    )
      return
    if (this.couch && !this.blocked && secondBindings[e.code]) {
      e.preventDefault()
      if (e.repeat) return
      const key = secondBindings[e.code]
      this.second.set(e.code, key)
      this.secondPending.add(key)
      return
    }
    const b = this.bind(e.code)
    if (!b) return
    if (this.blocked && (e.code === 'Space' || b === 'confirm') && e.target instanceof HTMLButtonElement)
      return
    e.preventDefault()
    if (e.repeat) return
    if (quickCommands.includes(b)) {
      this.command(b)
      return
    }
    if (this.blocked) return
    this.keys.set(e.code, b)
    this.pending.add(b)
    this.target = undefined
  }
  private pointerdown = (e: PointerEvent) => {
    this.manualInput()
    if (this.blocked || this.loading || !(e.target instanceof Element)) return
    const button = e.target.closest<HTMLElement>('[data-hold]')
    if (button) {
      const action = button.dataset.hold as Bind
      this.pointers.set(e.pointerId, action)
      this.pending.add(action)
      if (!this.target?.id) this.target = undefined
      button.setPointerCapture(e.pointerId)
      e.preventDefault()
      return
    }
    const world = e.target.closest('#world')
    if (!this.joystick && this.startStick(e, e.target, !!world)) {
      e.preventDefault()
      return
    }
    if (!world) return
    e.preventDefault()
    if (this.joystick?.follow && e.pointerType === 'touch') return
    const pt = this.toWorld(e.clientX, e.clientY)
    const c = this.session.combat
    const closest = c.foes
      .filter((f) => {
        const size = f.kind === 'boss' ? 275 : f.kind === 'brute' ? 205 : 163
        return (
          f.hp > 0 &&
          Math.abs(f.x - pt.x) < size * 0.64 &&
          pt.y <= f.y - f.z + 25 &&
          pt.y >= f.y - f.z - size - 60
        )
      })
      .sort((a, b) => Math.abs(a.x - pt.x) - Math.abs(b.x - pt.x))[0]
    const opponent = this.session.duel ? this.session.partner : undefined
    const rival =
      opponent?.hp &&
      Math.abs(opponent.x - pt.x) < 103 &&
      pt.y <= opponent.y - opponent.z + 28 &&
      pt.y >= opponent.y - opponent.z - 230
    const targetId = rival ? 31 : closest?.id
    if (this.interactAt(pt)) return
    if (!targetId) this.onWalk?.(pt)
    this.pointerTarget = e.pointerId
    this.chase = !!targetId
    this.target = {
      x: pt.x,
      y: clamp(pt.y, c.minY, c.maxY),
      id: targetId,
      deadline: this.session.clock + (targetId ? 195 : 230),
    }
    if (e.button === 2) this.pending.add('dash')
  }
  private pointerup = (e: PointerEvent) => {
    this.pointers.delete(e.pointerId)
    if (this.joystick?.id === e.pointerId) {
      const { tap } = this.joystick
      this.stopStick()
      if (tap && e.type === 'pointerup') this.interactAt(tap)
    } else if (
      this.joystick?.follow &&
      e.type === 'pointerup' &&
      e.pointerType === 'touch' &&
      !e.isPrimary &&
      e.target instanceof Element
    ) {
      // Secondary touches don't generate a click. Require both ends of the tap on the same potion.
      const potion = e.target.closest<HTMLButtonElement>('.potions button')
      if (potion?.contains(document.elementFromPoint(e.clientX, e.clientY))) potion.click()
    }
    if (e.pointerId === this.pointerTarget) {
      if (this.target?.id) this.target.deadline = this.session.clock + 195
      this.pointerTarget = -1
      this.chase = false
    }
  }
  private startStick(e: PointerEvent, target: Element, world: boolean) {
    const phone = e.pointerType === 'touch' && target.closest('#app.phone')
    const element =
      target.closest<HTMLElement>('[data-stick]') ||
      (phone && world && phone.querySelector<HTMLElement>('[data-stick]'))
    if (!element) return false
    let follow, tap
    if (phone) {
      follow = phoneStick(element, e)
      if (!follow) return false
      // A tap can still open a resident or exit. Dragging from the same spot always moves.
      if (world && (this.session.town || this.session.phase === 'clear'))
        tap = this.toWorld(e.clientX, e.clientY)
    }
    this.target = undefined
    this.joystick = { id: e.pointerId, element, follow, tap }
    element.setPointerCapture(e.pointerId)
    this.drag(e)
    return true
  }
  private drag = (e: PointerEvent) => {
    if (!this.joystick || e.pointerId !== this.joystick.id) return
    const { element: elem, follow } = this.joystick
    let offset: Point,
      sx = 29,
      sy = 29
    if (follow) offset = follow(e)
    else {
      const b = elem.getBoundingClientRect()
      const pt = relativePoint(b, e.clientX, e.clientY)
      offset = { x: pt.x - 0.5, y: pt.y - 0.5 }
      sx *= b.width / elem.offsetWidth
      sy *= b.height / elem.offsetHeight
    }
    const x = offset.x / 0.35
    const y = offset.y / 0.35
    const n = Math.max(1, Math.hypot(x, y))
    this.axis.x = Math.abs(x) < 0.16 ? 0 : x / n
    this.axis.y = Math.abs(y) < 0.16 ? 0 : y / n
    if (this.axis.x || this.axis.y) this.joystick.tap = undefined
    elem.style.setProperty('--sx', this.axis.x * sx + '%')
    elem.style.setProperty('--sy', this.axis.y * sy + '%')
  }
  private stopStick() {
    this.axis = { x: 0, y: 0 }
    if (this.joystick?.follow) this.joystick.element.style.removeProperty('translate')
    this.joystick?.element.style.removeProperty('--sx')
    this.joystick?.element.style.removeProperty('--sy')
    this.joystick = undefined
  }
  reset(keepAttack = false) {
    this.pads.reset(false, keepAttack)
    this.padMenu.reset()
    this.padMenuActive = false
    this.stopStick()
    // Reset movement, skill edges and chase targets. Continuing rounds can
    // retain only an ordinary attack that the player still physically holds.
    const clear = <K>(held: Map<K, Bind>) => {
      for (const [key, action] of held) if (!keepAttack || action !== 'attack') held.delete(key)
    }
    clear(this.pointers)
    clear(this.keys)
    this.pending.clear()
    this.target = undefined
    this.chase = false
    this.pointerTarget = -1
    clear(this.second)
    this.secondPending.clear()
    // Only the authoritative simulation may change input history in a network game.
    if (!this.session.link) this.session.combat.releaseInput()
  }
  held(b: Bind) {
    return (
      this.pending.has(b) ||
      [...this.keys.values(), ...this.pointers.values()].includes(b) ||
      (!this.blocked && this.pads.local.has(b))
    )
  }
  /** Queue an accessible HUD button activation for exactly one simulation sample. */
  tap(button: Button) {
    if (!this.blocked && !this.loading) this.pending.add(button)
  }
  /** An edge marker can be tapped like a monster in the viewport. */
  pursue(id: number) {
    if (this.blocked || this.loading || (this.session.phase !== 'combat' && this.session.phase !== 'ready'))
      return
    const foe = this.session.combat.foes.find((f) => f.id === id && f.hp > 0)
    if (!foe) return
    this.pointerTarget = -1
    this.chase = false
    this.target = { x: foe.x, y: foe.y, id, deadline: this.session.clock + 240 }
  }
  samplePartner(): HeroInput {
    if (!this.couch || this.blocked) return {}
    const held = new Set([...this.second.values(), ...this.secondPending])
    this.secondPending.clear()
    const pad = this.pads.partner
    pad.sample(held, true)
    const input: HeroInput = {
      x: Number(held.has('right')) - Number(held.has('left')) || pad.x,
      y: Number(held.has('down')) - Number(held.has('up')) || pad.y,
    }
    for (const key of held)
      if (!['left', 'right', 'up', 'down'].includes(key)) input[key as Button | 'hp' | 'mp'] = true
    return input
  }
  sample(): HeroInput {
    if (this.blocked) return {}
    const held = new Set([...this.keys.values(), ...this.pointers.values(), ...this.pending])
    this.pending.clear()
    const pad = this.pads.local
    pad.sample(held, false, this.interact)
    const horizontal = Number(held.has('right')) - Number(held.has('left'))
    const vertical = Number(held.has('down')) - Number(held.has('up'))
    let x = horizontal || this.axis.x || pad.x,
      y = vertical || this.axis.y || pad.y
    if (x || y) this.target = undefined
    if (this.target) {
      const c = this.session.combat,
        hero = this.session.player
      const f =
        this.target.id === 31 && this.session.duel
          ? this.session.partner
          : this.target.id
            ? c.foes.find((t) => t.id === this.target!.id && t.hp > 0)
            : undefined
      if ((this.target.id && !f) || (!this.chase && this.session.clock > this.target.deadline)) {
        this.target = undefined
      } else {
        const dx = (f ?? this.target).x - hero.x,
          dy = (f ?? this.target).y - hero.y
        const reach = hero.style === 'astral' ? ASTRAL.standOff : 116
        if (Math.abs(dx) > (f ? reach : 6)) x = Math.sign(dx)
        if (Math.abs(dy) > (f ? 24 : 5)) y = Math.sign(dy)
        if (!x && !y) {
          if (f) held.add('attack')
          else this.target = undefined
        }
      }
    }
    const input: HeroInput = { x, y, targetId: this.session.duel ? undefined : this.target?.id }
    for (const key of held) {
      if (!['left', 'right', 'up', 'down'].includes(key)) input[key as Button] = true
    }
    return input
  }
}
