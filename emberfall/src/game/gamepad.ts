import type { Button } from '../combat'
import { isRotated } from './layout'

type PadAction = Button | 'hp' | 'mp' | 'pause'
type Direction = 'up' | 'down' | 'left' | 'right'
type MenuAction = Direction | 'confirm' | 'back'
const clockwise: Record<Direction, Direction> = { up: 'right', right: 'down', down: 'left', left: 'up' }

// W3C standard mapping, independent of the user's keyboard scheme.
const buttons: Record<PadAction, number> = {
  jump: 0,
  dash: 1,
  attack: 2,
  rise: 3,
  spin: 4,
  rush: 5,
  wave: 6,
  slam: 7,
  mp: 8,
  pause: 9,
  hp: 10,
  ultimate: 11,
}
const actions = Object.keys(buttons) as PadAction[]
export const padLabels = {
  jump: 'A',
  dash: 'B',
  attack: 'X',
  rise: 'Y',
  spin: 'LB',
  rush: 'RB',
  wave: 'LT',
  slam: 'RT',
  mp: 'View',
  pause: 'Start',
  hp: 'L3',
  ultimate: 'R3',
  confirm: 'A',
  left: '←',
  right: '→',
  up: '↑',
  down: '↓',
}

export type StandardPad = Pick<Gamepad, 'index' | 'id' | 'mapping' | 'connected' | 'axes' | 'buttons'>
type Source = () => readonly (StandardPad | null)[]
type Reading = { id: string; mask: number; x: number; y: number }

const browserPads: Source = () => (typeof navigator === 'undefined' ? [] : (navigator.getGamepads?.() ?? []))

/** Copy values. Some implementations mutate the same Gamepad objects between frames. */
function read(pad: StandardPad, previous?: Reading): Reading {
  const id = pad.index + ':' + pad.id
  let mask = 0
  for (let i = 0; i < 16; i++) {
    const key = pad.buttons[i]
    const bit = 1 << i
    const held = previous?.id === id && previous.mask & bit
    if (key?.pressed || key?.value >= (held ? 0.35 : 0.55)) mask |= bit
  }
  const x = pad.axes[0] || 0
  const y = pad.axes[1] || 0
  const length = Math.hypot(x, y)
  const scale = length <= 0.2 ? 0 : Math.min(1, (length - 0.2) / 0.76) / length
  return { id, mask, x: x * scale || 0, y: y * scale || 0 }
}

/** A tap between two simulation steps remains available until the next sample. */
class PadSeat {
  private last?: Reading
  private ignored = 0
  private ignoreStick = false
  private held = 0
  private taps = 0
  private edges = 0
  x = 0
  y = 0
  used = false

  reset(keepAttack = false) {
    const retained = keepAttack ? this.held & (1 << buttons.attack) : 0
    this.ignored = (this.last?.mask ?? 0) & ~retained
    this.ignoreStick = !!(this.last?.x || this.last?.y)
    this.x = this.y = this.taps = this.edges = 0
    this.held = retained
    this.used = false
  }

  update(pad: StandardPad | undefined, suppress: boolean, reassign: boolean) {
    const next = pad && read(pad, this.last)
    const changed = this.last?.id !== next?.id
    this.last = next
    if (changed || suppress) this.reset()
    if (!next) return
    if (changed && !reassign && !suppress) {
      this.ignored = 0
      this.ignoreStick = false
    }
    // Opening a dialog, changing seats or entering the next room requires
    // release only of the controls that were already held.
    this.ignored &= next.mask
    if (!next.x && !next.y) this.ignoreStick = false
    const mask = next.mask & ~this.ignored
    this.edges = mask & ~this.held
    this.taps |= this.edges
    this.held = mask
    const dpad = !!(mask & 0xf000)
    const x = dpad ? ((mask >> 15) & 1) - ((mask >> 14) & 1) : this.ignoreStick ? 0 : next.x
    const y = dpad ? ((mask >> 13) & 1) - ((mask >> 12) & 1) : this.ignoreStick ? 0 : next.y
    this.used =
      !!this.edges || (!!(x || y) && ((!this.x && !this.y) || Math.hypot(x - this.x, y - this.y) > 0.12))
    this.x = x
    this.y = y
  }

  pressed(action: PadAction) {
    return !!(this.edges & (1 << buttons[action]))
  }
  has(action: string) {
    return Object.hasOwn(buttons, action) && !!((this.held | this.taps) & (1 << buttons[action as PadAction]))
  }

  /** Player one uses the regular potion command, player two sends potion bits. */
  sample(into: { add(action: PadAction): unknown }, partner = false, interact = false) {
    for (const action of actions) {
      if (action === 'pause' || (interact && action === 'jump')) continue
      if (!partner && (action === 'hp' || action === 'mp')) continue
      if (this.has(action)) into.add(action)
    }
    this.taps = 0
  }

  direction(previous?: Direction): Direction | undefined {
    // Avoid alternating directions when the stick moves around a diagonal.
    const difference = Math.abs(this.x) - Math.abs(this.y)
    const horizontal =
      previous && Math.abs(difference) < 0.15 ? previous === 'left' || previous === 'right' : difference > 0
    const direction = horizontal ? (this.x > 0 ? 'right' : 'left') : this.y > 0 ? 'down' : 'up'
    const strength = Math.abs(horizontal ? this.x : this.y)
    if (strength >= (previous === direction ? 0.32 : 0.55)) return direction
  }
}

/** Routes physical pads to local input streams, regardless of network seat IDs. */
export class Gamepads {
  readonly local = new PadSeat()
  readonly partner = new PadSeat()
  count = 0
  private previouslyConnected = false
  private suppress = false
  private modal = false
  private direction?: Direction
  private repeatAt = 0
  private retryAt = 0

  constructor(private source: Source = browserPads) {}

  reset(disarmNext = false, keepAttack = false) {
    this.local.reset(keepAttack)
    this.partner.reset(keepAttack)
    this.direction = undefined
    this.suppress ||= disarmNext
  }

  private connected(now: number) {
    if (now < this.retryAt) return []
    try {
      return this.source()
        .filter((pad): pad is StandardPad => !!pad?.connected && pad.mapping === 'standard')
        .sort((a, b) => a.index - b.index)
    } catch {
      // An iframe can expose the API while denying access. Avoid throwing
      // another permission exception every animation frame.
      this.retryAt = now + 2000
      return []
    }
  }

  poll(couch: boolean, modal: boolean, now: number): MenuAction | undefined {
    if (modal !== this.modal) this.reset()
    this.modal = modal
    const pads = this.connected(now)
    this.count = pads.length
    const onePadCouch = couch && pads.length === 1
    this.local.update(onePadCouch ? undefined : pads[0], this.suppress, this.previouslyConnected)
    this.partner.update(
      couch ? pads[onePadCouch ? 0 : 1] : undefined,
      this.suppress,
      this.previouslyConnected,
    )
    this.previouslyConnected ||= this.count > 0
    this.suppress = false

    const pressed = (key: PadAction) => this.local.pressed(key) || this.partner.pressed(key)
    if (pressed('pause') || (modal && pressed('dash'))) return 'back'
    if (!modal) return
    if (pressed('jump')) return 'confirm'
    const next = this.local.direction(this.direction) ?? this.partner.direction(this.direction)
    if (!next) {
      this.direction = undefined
      return
    }
    if (next === this.direction && now < this.repeatAt) return
    this.repeatAt = now + (next === this.direction ? 115 : 320)
    this.direction = next
    return next
  }
}

type Box = Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>

/** Prefer controls in the same row/column, even when button sizes differ. */
export function neighbor(boxes: readonly Box[], from: number, direction: Direction) {
  const base = boxes[from]
  const horizontal = direction === 'left' || direction === 'right'
  const sign = direction === 'left' || direction === 'up' ? -1 : 1
  let best = from
  let score = Infinity
  boxes.forEach((box, i) => {
    const dx = box.left - base.left + (box.width - base.width) / 2
    const dy = box.top - base.top + (box.height - base.height) / 2
    const along = sign * (horizontal ? dx : dy)
    const cross = Math.abs(horizontal ? dy : dx)
    const extent = horizontal ? box.height + base.height : box.width + base.width
    const gap = Math.max(0, cross - extent / 2)
    if (along < 2 || along < gap * 0.35) return
    const distance = along + cross * 0.5 + gap * 2.5
    // Subpixel rounding must not reverse a tie between columns.
    if (distance < score - 1) {
      best = i
      score = distance
    }
  })
  return best
}

const focusable = 'button:enabled, input:enabled:not([hidden]):not([type="hidden"]):not([type="file"])'
const controlKey = (el: HTMLElement) => el.dataset.do ?? el.dataset.volume ?? el.id
const announce = (input: HTMLInputElement, event: string) =>
  input.dispatchEvent(new Event(event, { bubbles: true }))

/**
 * Use real dialog controls so keyboard, mouse and pad share the same handlers.
 * Panels replace their contents on updates. Remember the selected action rather
 * than relying on a detached element, including repeated inventory buttons.
 */
export class GamepadMenu {
  private remembered = new Map<string, { key: string; occurrence: number }>()
  private focused?: HTMLElement
  private restore?: () => void
  private editing?: { field: HTMLInputElement; before: string; digit: number }

  reset() {
    this.restore?.()
    this.focused = undefined
    this.editing = undefined
    this.remembered.clear()
  }

  private focus(el: HTMLElement, items: HTMLElement[], page: string) {
    const key = controlKey(el)
    const occurrence = items.filter((item) => controlKey(item) === key).indexOf(el)
    this.remembered.set(page, { key, occurrence })
    if (this.focused === el && document.activeElement === el) return
    this.restore?.()
    this.focused = el
    el.focus({ preventScroll: true })
    el.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    // Programmatic focus after a pointer event may not match :focus-visible.
    const { outline, outlineOffset } = el.style
    el.style.outline = '3px solid #ffdf85'
    el.style.outlineOffset = '2px'
    this.restore = () => {
      el.style.outline = outline
      el.style.outlineOffset = outlineOffset
      this.restore = undefined
    }
  }

  private editCode(field: HTMLInputElement, action: MenuAction, items: HTMLElement[], page: string) {
    if (!this.editing) {
      this.editing = { field, before: field.value, digit: 0 }
      field.value = field.value.padEnd(6, '0')
    } else if (action === 'back') {
      field.value = this.editing.before
      this.editing = undefined
      announce(field, 'input')
      return
    } else if (action === 'confirm' && this.editing.digit === 5) {
      this.editing = undefined
      const join = items.find((el) => el.dataset.do === 'join')
      if (join) this.focus(join, items, page)
      return
    } else if (action === 'left') this.editing.digit = Math.max(0, this.editing.digit - 1)
    else if (action === 'right' || action === 'confirm')
      this.editing.digit = Math.min(5, this.editing.digit + 1)
    else {
      const i = this.editing.digit
      const n = (Number(field.value[i]) + (action === 'up' ? 1 : 9)) % 10
      field.value = field.value.slice(0, i) + n + field.value.slice(i + 1)
    }
    announce(field, 'input')
    field.setSelectionRange(this.editing.digit, this.editing.digit + 1)
  }

  drive(action: MenuAction | undefined, back: () => void) {
    if (typeof document === 'undefined') return
    if (!action && this.focused?.isConnected) return
    const dialog = document.querySelector<HTMLElement>('#overlay:not([hidden]) [role="dialog"]')
    if (!dialog) return
    const confirm = dialog.querySelector<HTMLElement>('.confirm-layer')
    const root = confirm ?? dialog
    const page = confirm ? 'confirm' : (dialog.getAttribute('aria-label') ?? '')
    const items = [...root.querySelectorAll<HTMLElement>(focusable)].filter(
      (el) =>
        !el.closest('[hidden],[inert],[aria-hidden="true"],[aria-disabled="true"]') &&
        el.getClientRects().length &&
        getComputedStyle(el).visibility !== 'hidden',
    )
    if (!items.length) {
      if (action === 'back') back()
      return
    }
    const previous = this.remembered.get(page)
    const remembered = previous && items.filter((el) => controlKey(el) === previous.key)[previous.occurrence]
    const current =
      items.find((el) => el === document.activeElement) ??
      (confirm ? items.find((el) => el.dataset.do === 'cancel') : remembered) ??
      items.find((el) => el.matches('.panel-content .chosen, .bag-grid .picked, .point.selected')) ??
      items.find((el) => el.matches('.primary')) ??
      items.find((el) => !el.matches('.x-mark')) ??
      items[0]
    this.focus(current, items, page)
    if (this.editing?.field !== current) this.editing = undefined
    if (!action) return
    if (current.id === 'join-number' && (this.editing || action === 'confirm')) {
      this.editCode(current as HTMLInputElement, action, items, page)
    } else if (action === 'back') back()
    else if (action === 'confirm') {
      if (current instanceof HTMLButtonElement) current.click()
    } else if (
      current instanceof HTMLInputElement &&
      current.type === 'range' &&
      (action === 'left' || action === 'right')
    ) {
      const before = current.value
      current.stepUp(action === 'left' ? -5 : 5)
      if (before !== current.value) {
        announce(current, 'input')
        announce(current, 'change')
      }
    } else {
      const next = neighbor(
        items.map((el) => el.getBoundingClientRect()),
        items.indexOf(current),
        isRotated() ? clockwise[action] : action,
      )
      this.focus(items[next], items, page)
    }
  }
}
