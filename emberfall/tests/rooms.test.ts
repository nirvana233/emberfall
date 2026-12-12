import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { WebSocket } from 'ws'
import { attachRooms } from '../server/rooms'
import { TRIAL_PATH, TRIAL_VERSION, type ClientMsg, type ServerMsg } from '../src/party/protocol'
import { Trial, packInput } from '../src/party/trial'

async function roomFixture(t: import('node:test').TestContext) {
  const server = createServer()
  const state = attachRooms(server)
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  assert.ok(address && typeof address !== 'string')
  const origin = 'http://127.0.0.1:' + address.port
  const url = origin.replace('http:', 'ws:') + TRIAL_PATH
  const peers: WebSocket[] = []
  t.after(async () => {
    for (const ws of peers) ws.terminate()
    await new Promise<void>((resolve) => server.close(() => resolve()))
  })
  async function join() {
    const ws = new WebSocket(url, { origin })
    peers.push(ws)
    await once(ws, 'open')
    const messages: ServerMsg[] = []
    let notify: () => void = () => {}
    ws.on('message', (data) => {
      messages.push(JSON.parse(data.toString()))
      notify()
    })
    async function wait<K extends ServerMsg['kind']>(kind: K): Promise<Extract<ServerMsg, { kind: K }>> {
      const deadline = performance.now() + 4000
      while (true) {
        const index = messages.findIndex((m) => m.kind === kind)
        if (index >= 0) return messages.splice(index, 1)[0] as Extract<ServerMsg, { kind: K }>
        const timeout = deadline - performance.now()
        if (timeout <= 0) throw new Error('No ' + kind)
        await new Promise<void>((resolve, reject) => {
          const timer = setTimeout(() => reject(new Error('No ' + kind)), timeout)
          notify = () => {
            clearTimeout(timer)
            resolve()
          }
        })
      }
    }
    return { ws, wait, messages, send: (m: ClientMsg) => ws.send(JSON.stringify(m)) }
  }
  return { join, ...state }
}
const host: ClientMsg = { kind: 'host', style: 'frost', version: TRIAL_VERSION }

test('room creation, two seats, brief input taps, lockstep, shared pause and cleanup', async (t) => {
  const { join, rooms } = await roomFixture(t)
  const [a, b] = await Promise.all([join(), join()])
  a.send(host)
  const { code } = await a.wait('lobby')
  assert.match(code, /^\d{6}$/)
  b.send({ kind: 'join', code, version: TRIAL_VERSION })
  const start0 = await a.wait('start'),
    start1 = await b.wait('start')
  assert.equal(start0.seat, 0)
  assert.equal(start1.seat, 1)
  assert.equal(start0.style, 'frost')
  assert.equal(start0.seed, start1.seed)
  const replay = new Trial(start0.seed, start0.style)
  a.send({ kind: 'input', mask: packInput({ attack: true }) })
  a.send({ kind: 'input', mask: 0 })
  b.send({ kind: 'input', mask: packInput({ y: -1, rush: true }) })
  let tap = 0,
    rush = 0
  for (let i = 0; i < 5; i++) {
    const batch = await a.wait('frames')
    assert.deepEqual(await b.wait('frames'), batch)
    assert.equal(batch.start, replay.frame)
    for (let j = 0; j < batch.inputs.length; j += 2) {
      const [x, y] = batch.inputs.slice(j, j + 2)
      replay.step(x, y)
      if (x & 1) tap++
      if (y & 16) rush++
    }
  }
  assert.equal(tap, 1)
  assert.ok(rush > 0)
  b.send({ kind: 'pause', value: true })
  assert.equal((await a.wait('paused')).value, true)
  assert.equal((await b.wait('paused')).value, true)
  assert.ok(rooms.get(code)?.pausedAt)
  b.send({ kind: 'pause', value: false })
  assert.equal((await a.wait('paused')).value, false)
  assert.equal((await b.wait('paused')).value, false)
  assert.equal(rooms.get(code)?.pausedAt, 0)
  b.ws.close()
  assert.equal((await a.wait('end')).reason, 'departed')
  assert.equal(rooms.size, 0)
})

test('outdated client, absent room and third player get specific messages', async (t) => {
  const { join, rooms } = await roomFixture(t)
  const old = await join()
  old.send({ ...host, version: 0 } as ClientMsg)
  assert.equal((await old.wait('end')).reason, 'version')
  const joiner = await join()
  joiner.send({ kind: 'join', code: '111111', version: TRIAL_VERSION })
  assert.equal((await joiner.wait('end')).reason, 'missing')
  const a = await join()
  a.send(host)
  const { code } = await a.wait('lobby')
  const request: ClientMsg = { kind: 'join', version: TRIAL_VERSION, code }
  const b = await join()
  b.send(request)
  await b.wait('start')
  const extra = await join()
  extra.send(request)
  assert.equal((await extra.wait('end')).reason, 'busy')
  assert.equal(rooms.size, 1)
  a.ws.send('[]')
  assert.equal((await b.wait('end')).reason, 'bad')
  assert.equal(rooms.size, 0)
})

test('duels allow mirror matchups, isolate trial codes and replicate inputs to both seats', async (t) => {
  const { join, rooms } = await roomFixture(t)
  const [a, b, wrong] = await Promise.all([join(), join(), join()])
  a.send({ kind: 'host', duel: true, version: TRIAL_VERSION, style: 'thunder', partner: 'thunder' })
  const { code } = await a.wait('lobby')
  wrong.send({ kind: 'join', version: TRIAL_VERSION, code })
  assert.equal((await wrong.wait('end')).reason, 'mode')
  assert.equal(rooms.size, 1)
  b.send({ kind: 'join', version: TRIAL_VERSION, code, duel: true })
  const one = await a.wait('start'),
    two = await b.wait('start')
  assert.equal(one.duel, true)
  assert.equal(two.duel, true)
  assert.equal(two.style, two.partner)
  assert.equal(one.seed, two.seed)
  b.send({ kind: 'input', mask: packInput({ wave: true }) })
  const batch = await a.wait('frames')
  assert.deepEqual(await b.wait('frames'), batch)
  a.ws.close()
  assert.equal((await b.wait('end')).reason, 'departed')
  assert.equal(rooms.size, 0)
})
