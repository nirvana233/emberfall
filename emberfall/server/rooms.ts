import { Duel } from '../src/party/duel'
import { isHeroStyle } from '../src/game/content'
import { randomInt } from 'node:crypto'
import type { IncomingMessage } from 'node:http'
import type { Duplex } from 'node:stream'
import { WebSocketServer, WebSocket } from 'ws'
import { otherStyle, Trial, validInput, BUTTON_MASK, type Seat } from '../src/party/trial'
import { TRIAL_PATH, TRIAL_VERSION, type ServerMsg } from '../src/party/protocol'
import type { HeroStyle } from '../src/combat'

type Client = {
  socket: WebSocket
  room?: Room
  lastMask: number
  taps: number
  paused: boolean
  heartbeat: boolean
  connectedAt: number
  rateWindow: number
  messages: number
}
type Room = {
  code: string
  style: HeroStyle
  partner: HeroStyle
  host: Client
  guest?: Client
  trial?: Trial | Duel
  duel: boolean
  createdAt: number
  previous: number
  carried: number
  pausedAt: number
  inputs: number[]
}
type EndReason = Extract<ServerMsg, { kind: 'end' }>['reason']
const MAX_ROOMS = 100,
  LOBBY_TIMEOUT = 5 * 60_000,
  MAX_PAUSE = 3 * 60_000
const tickMs = 1000 / 60

/** The server is the sole owner of time, room membership, inputs and match results.
 * Peers render deterministic replays of its compact input batches. No profile is sent.
 */
export function attachRooms(server: {
  on(event: 'upgrade', listener: (req: IncomingMessage, socket: Duplex, head: Buffer) => void): unknown
  on(event: 'close', listener: () => void): unknown
}) {
  const sockets = new WebSocketServer({ noServer: true, maxPayload: 512, perMessageDeflate: false })
  const rooms = new Map<string, Room>(),
    clients = new Set<Client>()
  function send(c: Client, data: ServerMsg) {
    if (c.socket.readyState !== WebSocket.OPEN) return
    if (c.socket.bufferedAmount > 128_000) {
      c.socket.terminate()
      return
    }
    c.socket.send(JSON.stringify(data))
  }
  function stop(c: Client, reason?: EndReason) {
    if (reason) send(c, { kind: 'end', reason })
    c.room = undefined
    if (c.socket.readyState === WebSocket.OPEN) c.socket.close(1000)
  }
  function both(room: Room, msg: ServerMsg) {
    send(room.host, msg)
    if (room.guest) send(room.guest, msg)
  }
  function destroy(room: Room, reason?: EndReason) {
    rooms.delete(room.code)
    stop(room.host, reason)
    if (room.guest) stop(room.guest, reason)
  }
  function attach(c: Client, r: Room, seat: Seat) {
    c.room = r
    send(c, { kind: 'start', seed: r.trial!.seed, duel: r.duel, style: r.style, partner: r.partner, seat })
  }
  function receive(c: Client, data: unknown) {
    if (!data || typeof data !== 'object' || Array.isArray(data))
      return c.room ? destroy(c.room, 'bad') : stop(c, 'bad')
    const m = data as Record<string, unknown>
    const now = performance.now()
    const room = c.room
    if (!room) {
      if (m.version !== TRIAL_VERSION) return stop(c, 'version')
      if (m.duel !== undefined && typeof m.duel !== 'boolean') return stop(c, 'bad')
      if (m.kind === 'host' && isHeroStyle(m.style)) {
        const partner = m.partner ?? otherStyle(m.style)
        if (!isHeroStyle(partner) || (!m.duel && m.style === partner)) return stop(c, 'bad')
        if (rooms.size >= MAX_ROOMS) return stop(c, 'capacity')
        let code: string
        do code = String(randomInt(100000, 1000000))
        while (rooms.has(code))
        c.room = {
          code,
          duel: m.duel === true,
          style: m.style,
          partner,
          host: c,
          createdAt: now,
          carried: 0,
          previous: now,
          pausedAt: 0,
          inputs: [],
        }
        rooms.set(code, c.room)
        return send(c, { kind: 'lobby', code })
      }
      if (m.kind === 'join' && typeof m.code === 'string' && /^[0-9]{6}$/.test(m.code)) {
        const matched = rooms.get(m.code)
        if (!matched || matched.host.socket.readyState !== WebSocket.OPEN) return stop(c, 'missing')
        if (matched.guest) return stop(c, 'busy')
        if (matched.duel !== (m.duel === true)) return stop(c, 'mode')
        matched.guest = c
        matched.previous = now
        const Simulation = matched.duel ? Duel : Trial
        matched.trial = new Simulation(randomInt(1, 2 ** 30), matched.style, matched.partner)
        attach(matched.host, matched, 0)
        attach(c, matched, 1)
        return
      }
      return stop(c, 'bad')
    }
    if (!room.guest || !room.trial) return
    if (m.kind === 'input' && validInput(m.mask)) {
      if (room.pausedAt) return
      c.taps |= ~c.lastMask & m.mask & BUTTON_MASK
      c.lastMask = m.mask
    } else if (m.kind === 'pause' && typeof m.value === 'boolean') {
      c.paused = m.value
      const wasPaused = room.pausedAt > 0
      if (room.host.paused || room.guest.paused) {
        if (!wasPaused) room.pausedAt = now
      } else {
        room.pausedAt = 0
        room.previous = now
      }
      if (wasPaused !== !!room.pausedAt) {
        for (const p of [room.host, room.guest]) p.lastMask = p.taps = 0
        both(room, { kind: 'paused', value: !!room.pausedAt })
      }
    }
  }
  function update() {
    const now = performance.now()
    for (const r of rooms.values()) {
      const { host, guest, trial } = r
      if (!guest || !trial) {
        if (now - r.createdAt > LOBBY_TIMEOUT) destroy(r, 'timeout')
        continue
      }
      if (r.pausedAt) {
        if (now - r.pausedAt > MAX_PAUSE) destroy(r, 'timeout')
        continue
      }
      r.carried += Math.min(now - r.previous, 150)
      r.previous = now
      while (r.carried >= tickMs && !trial.done) {
        const a = host.lastMask | host.taps,
          b = guest.lastMask | guest.taps
        host.taps = guest.taps = 0
        r.carried -= tickMs
        trial.step(a, b)
        r.inputs.push(a, b)
      }
      if (r.inputs.length >= 4 || trial.done) {
        const known = trial.frame
        both(r, {
          kind: 'frames',
          start: known - r.inputs.length / 2,
          inputs: r.inputs,
          checksum: known % 120 < 2 || trial.done ? trial.checksum() : undefined,
        })
        r.inputs = []
      }
      if (trial.done) {
        both(r, {
          kind: 'done',
          won: trial.phase === 'won',
          draw: trial instanceof Duel ? trial.winner === -1 : undefined,
          checksum: trial.checksum(),
        })
        destroy(r)
      }
    }
  }
  const loop = setInterval(update, 8)
  const heart = setInterval(() => {
    for (const c of clients) {
      if (!c.heartbeat || (!c.room && performance.now() - c.connectedAt > 15_000)) {
        c.socket.terminate()
        continue
      }
      c.heartbeat = false
      if (c.socket.readyState === WebSocket.OPEN) c.socket.ping()
    }
  }, 15_000)
  loop.unref()
  heart.unref()
  sockets.on('connection', (socket) => {
    const now = performance.now()
    const c: Client = {
      socket,
      lastMask: 0,
      taps: 0,
      paused: false,
      heartbeat: true,
      connectedAt: now,
      rateWindow: now,
      messages: 0,
    }
    clients.add(c)
    socket.on('pong', () => {
      c.heartbeat = true
    })
    socket.on('close', () => {
      clients.delete(c)
      if (c.room) destroy(c.room, 'departed')
    })
    socket.on('error', () => socket.terminate())
    socket.on('message', (buf, binary) => {
      if (socket.readyState !== WebSocket.OPEN) return
      const time = performance.now()
      if (time - c.rateWindow > 1000) {
        c.rateWindow = time
        c.messages = 0
      }
      if (binary || ++c.messages > 180) {
        socket.close(1008)
        return
      }
      try {
        receive(c, JSON.parse(buf.toString()))
      } catch {
        socket.close(1007)
      }
    })
  })
  server.on('upgrade', (req, socket, head) => {
    if (req.url !== TRIAL_PATH) return
    const origin = req.headers.origin
    const allowed = new Set([req.headers.host, process.env.PREVIEW_HOST])
    if (origin) {
      try {
        if (!allowed.has(new URL(origin).host)) {
          socket.destroy()
          return
        }
      } catch {
        socket.destroy()
        return
      }
    }
    if (clients.size >= MAX_ROOMS * 2 + 24) {
      socket.destroy()
      return
    }
    sockets.handleUpgrade(req, socket, head, (ws) => sockets.emit('connection', ws, req))
  })
  server.on('close', () => {
    clearInterval(loop)
    clearInterval(heart)
    for (const c of clients) c.socket.terminate()
    sockets.close()
  })
  return { rooms, clients }
}
