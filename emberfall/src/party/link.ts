import { type ClientMsg, type ServerMsg, TRIAL_PATH, TRIAL_VERSION } from './protocol'
import type { HeroStyle } from '../combat'
import type { Trial } from './trial'

type Invitation = ({ style: HeroStyle; partner?: HeroStyle } | { code: string }) & { duel?: boolean }
type Start = Extract<ServerMsg, { kind: 'start' }>
type Listener = {
  created: (code: string) => void
  start: (link: MatchLink, config: Start) => void
  error: (message: string) => void
}
type ReplayFrame = { index: number; a: number; b: number; checksum?: number }
const disconnect = '无法连接房间服务，可选择同屏或人机模式'
const REASONS: Record<Extract<ServerMsg, { kind: 'end' }>['reason'], string> = {
  departed: '对方已离开',
  timeout: '房间等待超时',
  missing: '房间不存在或已关闭',
  version: '游戏版本不同，请刷新后重试',
  capacity: '房间已满，请稍后重试',
  busy: '房间已有两名玩家',
  bad: '连接信息无效',
  mode: '模式不同，请切换竞技场或双人试炼后再加入',
}
export function supportsOnline() {
  return (
    !('emberfallFile' in globalThis) &&
    typeof WebSocket !== 'undefined' &&
    ['http:', 'https:'].includes(location.protocol)
  )
}

/** Callbacks only own the lobby. After joining the game the session drives the
 * link, consuming a short input buffer in order alongside the renderer. */
export class MatchLink {
  private socket?: WebSocket
  private manual = false
  private started = false
  private completed = false
  private timeout?: number
  private lastInput = -1
  private frames: ReplayFrame[] = []
  paused = false
  lost = ''
  constructor(
    invite: Invitation,
    private listener: Listener,
  ) {
    if (!supportsOnline()) {
      queueMicrotask(() => this.fail('请在联网版创建或加入房间'))
      return
    }
    try {
      const url = new URL(TRIAL_PATH, location.href)
      url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:'
      const ws = (this.socket = new WebSocket(url))
      this.timeout = window.setTimeout(() => this.fail(disconnect), 10000)
      ws.onopen = () =>
        this.send(
          'code' in invite
            ? { kind: 'join', code: invite.code, duel: invite.duel, version: TRIAL_VERSION }
            : {
                kind: 'host',
                style: invite.style,
                partner: invite.partner,
                duel: invite.duel,
                version: TRIAL_VERSION,
              },
        )
      ws.onmessage = (event) => {
        let msg: ServerMsg
        try {
          msg = JSON.parse(event.data)
        } catch {
          this.fail(disconnect)
          return
        }
        if (!this.manual) this.receive(msg)
      }
      ws.onerror = () => this.fail(this.started ? '房间连接中断' : disconnect)
      ws.onclose = () => {
        if (!this.completed) this.fail(this.started ? '房间连接中断' : disconnect)
      }
    } catch {
      queueMicrotask(() => this.fail(disconnect))
    }
  }
  private send(msg: ClientMsg) {
    if (this.socket?.readyState === WebSocket.OPEN) this.socket.send(JSON.stringify(msg))
  }
  private fail(message: string) {
    if (this.manual || this.completed) return
    this.close()
    this.lost = message
    if (!this.started) this.listener.error(message)
  }
  close() {
    this.manual = true
    window.clearTimeout(this.timeout)
    this.socket?.close()
  }
  private receive(m: ServerMsg) {
    switch (m.kind) {
      case 'lobby':
        window.clearTimeout(this.timeout)
        if (!this.started && /^[0-9]{6}$/.test(m.code)) this.listener.created(m.code)
        break
      case 'start':
        if (this.started) return
        window.clearTimeout(this.timeout)
        this.started = true
        this.listener.start(this, m)
        break
      case 'frames':
        if (!this.started || !Array.isArray(m.inputs) || m.inputs.length % 2 || m.inputs.length > 64) {
          this.fail(disconnect)
          return
        }
        for (let i = 0; i < m.inputs.length; i += 2) {
          this.frames.push({
            index: m.start + i / 2,
            a: m.inputs[i],
            b: m.inputs[i + 1],
            checksum: i + 2 === m.inputs.length ? m.checksum : undefined,
          })
        }
        break
      case 'paused':
        this.paused = m.value
        this.lastInput = -1
        break
      case 'end':
        this.fail(REASONS[m.reason] || disconnect)
        break
      case 'done':
        this.completed = true
        break
    }
  }
  pause(value: boolean) {
    if (!this.started || this.completed) return
    this.send({ kind: 'pause', value })
    this.lastInput = -1
  }
  /** Catch up in bounded batches after frame stalls, always replaying input in order. */
  play(game: Pick<Trial, 'frame' | 'checksum'>, mask: number, step: (a: number, b: number) => void) {
    if (this.lost || this.paused) return
    if (mask !== this.lastInput) {
      this.lastInput = mask
      if (!this.completed) this.send({ kind: 'input', mask })
    }
    const n = Math.min(this.frames.length, Math.min(12, Math.max(1, this.frames.length - 2)))
    for (let i = 0; i < n; i++) {
      const f = this.frames.shift()!
      if (f.index !== game.frame) {
        this.fail('联机进度中断')
        return
      }
      step(f.a, f.b)
      if (f.checksum !== undefined && f.checksum !== game.checksum()) {
        this.fail('联机进度不同步')
        return
      }
    }
  }
}
