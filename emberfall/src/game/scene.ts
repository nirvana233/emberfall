import { Resources } from './resources'
import Phaser from 'phaser'
import { Actors } from '../art/actors'
import { Scenery } from '../art/environment'
import { Effects } from '../art/effects'
import { atmosphereTextures } from '../art/textures'
import type { Controls } from './input'
import { relativePoint, type Layout } from './layout'
import type { GameEvent, Session } from './session'
import { STAGE_H, WIDTH } from './content'
import { blend, clamp } from '../util/math'
import { sound } from '../audio'

const d = 1_000 / 60
type FrameHandler = (x: number, w: number, h: number) => void

export class Arena extends Phaser.Scene {
  private scenery!: Scenery
  private actors!: Actors
  private effects!: Effects
  private elapsed = 0
  private scroll = 0
  private ready = false
  private resources!: Resources
  private transfer?: HTMLElement
  private lastRender = 0
  constructor(
    readonly session: Session,
    private controls: Controls,
    private layout: Layout,
    private renderHud: FrameHandler,
    private started: () => void,
  ) {
    super({ key: 'arena' })
  }
  preload() {
    this.controls.loading = true
    this.resources = new Resources(this, this.session)
    const bar = document.querySelector<HTMLElement>('#loading i')!
    this.load.on('progress', (value: number) => {
      const meter = this.transfer?.querySelector<HTMLElement>('i') ?? bar
      meter.style.width = 8 + 92 * value + '%'
    })
    this.resources.enqueue()
  }
  private failed() {
    const node = this.transfer ?? document.getElementById('loading')!
    node.innerHTML = '<h1>资源加载中断</h1><button type="button">重新载入</button>'
    node.style.pointerEvents = 'auto'
    node.querySelector('button')!.onclick = () => location.reload()
  }
  create() {
    if (this.resources.missing().length) {
      this.failed()
      return
    }
    this.controls.loading = false
    atmosphereTextures(this)
    this.scenery = new Scenery(this, this.session)
    this.actors = new Actors(this, this.session)
    this.effects = new Effects(this, this.session, this.actors)
    this.ready = true
    this.resize(this.layout)
    // A tap can open a dialog on pointerdown. Don't click its backdrop on release.
    this.game.canvas.addEventListener('touchend', (e) => {
      if (this.controls.blocked && e.cancelable) e.preventDefault()
    })
    this.controls.toWorld = (x, y) => {
      const pt = relativePoint(this.game.canvas.getBoundingClientRect(), x, y)
      return {
        x: pt.x * this.scale.width + this.scroll,
        y: pt.y * STAGE_H,
      }
    }
    this.resetCamera()
    this.draw(0)
    this.resources.entered()
    this.started()
  }
  private get cameraTarget() {
    if (this.session.duel) return (WIDTH - this.layout.worldWidth) * 0.5
    const { player, partner, town } = this.session
    const middle = this.controls.couch && partner?.hp && player.hp
    const focus = middle ? (player.x + partner.x) * 0.5 : !player.hp && partner?.hp ? partner.x : player.x
    return clamp(
      focus - this.layout.worldWidth * (middle || town ? 0.5 : 0.448),
      0,
      WIDTH - this.layout.worldWidth,
    )
  }
  private resetCamera() {
    this.scroll = this.cameraTarget
    this.cameras.main.setScroll(this.scroll, 0)
  }
  resize(layout: Layout) {
    this.layout = layout
    if (!this.ready || this.controls.loading) return
    this.scale.resize(layout.worldWidth, STAGE_H)
    this.cameras.main.setViewport(0, 0, layout.worldWidth, STAGE_H)
    this.scenery.resize()
    this.actors.bodyRatio = layout.bodyRatio
    this.resetCamera()
    this.draw(0)
  }
  private enter() {
    this.controls.loading = false
    this.transfer?.remove()
    this.transfer = undefined
    this.scenery.enter()
    this.resources.entered()
    this.resize(this.layout)
  }
  event(e: GameEvent) {
    if (!this.ready) return
    if (e.type !== 'room') {
      this.effects.event(e)
      return
    }
    this.actors.reset()
    this.effects.reset()
    this.resources.limitAtlases()
    if (!this.resources.missing().length) {
      this.enter()
      return
    }
    // A network game must not run ahead while one peer is fetching a boss.
    this.session.link?.pause(true)
    this.controls.loading = true
    this.elapsed = 0
    const mask = document.createElement('div')
    mask.id = 'loading'
    mask.className = 'travel-mask'
    mask.setAttribute('role', 'status')
    mask.innerHTML = '<h1>' + this.session.place.title + '</h1><div><i></i></div>'
    this.transfer = mask
    document.body.append(mask)
    const fetchRoom = (retries: number) => {
      this.resources.enqueue()
      this.load.once('complete', () => {
        if (this.resources.missing().length) {
          if (retries > 0) window.setTimeout(() => fetchRoom(retries - 1), 300)
          else this.failed()
          return
        }
        this.enter()
        if (!this.controls.blocked) this.session.link?.pause(false)
      })
      this.load.start()
    }
    fetchRoom(1)
  }
  private step() {
    this.session.step(this.controls.sample(), this.controls.samplePartner(), this.advanceGaits)
    if (this.controls.loading) return
    if (this.controls.couch && !this.session.duel) {
      // Same-screen fighters push the edges of the shared viewport together.
      const { player: a, partner: b } = this.session
      if (a.hp && b?.hp) {
        const margin = Math.abs(a.x - b.x) - (this.layout.worldWidth - 250)
        if (margin > 0) {
          const shift = (Math.sign(a.x - b.x) * margin) / 2
          a.x -= shift
          b.x += shift
        }
      }
    }
    if (!this.session.link) this.advanceGaits()
    this.scroll = blend(this.scroll, this.cameraTarget, 0.115)
    if (Math.abs(this.cameraTarget - this.scroll) < 0.25) this.scroll = this.cameraTarget
  }
  private advanceGaits = () => {
    if (this.controls.loading) return
    const c = this.session.combat
    for (const h of c.heroes) {
      const contact = this.actors.step(h, c.tick)
      if (!contact) continue
      this.effects.footfall(contact.x, contact.y, contact.effort)
      if (h === this.session.player) sound.play('step', 0, 0.36 + 0.4 * contact.effort)
    }
  }
  private draw(delta: number) {
    const x = Math.round(this.scroll)
    this.cameras.main.setScroll(x, 0)
    this.scenery.update(x, this.session.clock)
    this.actors.update(delta)
    this.effects.update(delta)
    this.renderHud(x, this.layout.worldWidth, this.layout.uiHeight)
  }
  update(time: number, delta: number) {
    if (!this.ready || this.controls.loading) return
    this.controls.pollGamepads()
    if (this.controls.loading) return
    if (this.controls.blocked) {
      this.elapsed = 0
      if (time - this.lastRender >= 500) {
        this.draw(0)
        this.lastRender = time
      }
      return
    }
    this.elapsed += Math.min(delta, 125)
    let ticks = 0
    while (this.elapsed >= d && !this.controls.blocked && !this.controls.loading) {
      this.elapsed -= d
      this.step()
      ticks++
    }
    if (ticks && !this.controls.loading) {
      this.draw(ticks)
      this.lastRender = time
    }
  }
}
export function boot(scene: Arena, layout: Layout) {
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'world',
    width: layout.worldWidth,
    height: STAGE_H,
    scene,
    backgroundColor: '#15283b',
    transparent: false,
    banner: false,
    audio: { noAudio: true },
    input: { keyboard: false, mouse: false, touch: false, gamepad: false },
    scale: { mode: Phaser.Scale.NONE },
    disableContextMenu: true,
    render: { antialias: true, roundPixels: false, powerPreference: 'high-performance' },
    fps: { smoothStep: false, target: 60 },
  })
  return game
}
