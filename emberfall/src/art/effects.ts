import Phaser from 'phaser'
import type { GameEvent, Session } from '../game/session'
import type { Foe, Hero, Telegraph } from '../combat'
import { THUNDER } from '../combat'
import type { Actors } from './actors'
import { Starfire } from './starfire'
import { blend, clamp } from '../util/math'

type Image = Phaser.GameObjects.Image
type Graphics = Phaser.GameObjects.Graphics
type Update = (img: Image, age: number, ratio: number) => void
type Effect = { img: Image; start: number; lifetime: number; update: Update }
type Ring = {
  x: number
  y: number
  radius: number
  color: number
  start: number
  lifetime: number
  high: boolean
}
type Strike = Extract<GameEvent, { type: 'strike' }>
type Hit = Extract<GameEvent, { type: 'hit' }>
type Trail = { rush: number; spin: number; glint: number }
const ADD = Phaser.BlendModes.ADD
const NORMAL = Phaser.BlendModes.NORMAL
const random = (lo: number, hi: number) => blend(lo, hi, Math.random())
const tau = Math.PI * 2
const flame = [0xffea8b, 0xffb12e, 0xff4e17, 0xffd344]
const ice = [0xc6fcff, 0x71d8ff, 0xf7ffff, 0x42b5ff]
const magic = [0xa07bff, 0xff80ff, 0xb97fff, 0x9f58e4]
const blossom = [0xffdbf4, 0xfd76d9, 0xefa4ff, 0xcf6aff]
const emerald = [0xadff62, 0x55ffca, 0x19c77c]
const storm = [0xffe964, 0xffaf1b, 0xfffadb, 0x66f4ff]

/** Hit feedback is on a separate clock from hit stop. Nothing here drives damage. */
export class Effects {
  private magic: Starfire
  private animation: Effect[] = []
  private free: Image[] = []
  private ground: Graphics
  private above: Graphics
  private rings: Ring[] = []
  private dark: Phaser.GameObjects.Rectangle
  private previousTick = -1
  private shutter = 0
  private shade = 0
  private time = 0
  private recoil = 0
  private trails = new Map<number, Trail>()
  private nextAura = 0
  private particleLimit = 240
  constructor(
    private scene: Phaser.Scene,
    private session: Session,
    private actors: Actors,
  ) {
    this.magic = new Starfire(this, actors)
    this.ground = scene.add.graphics().setDepth(-8)
    this.above = scene.add.graphics().setDepth(880)
    this.dark = scene.add
      .rectangle(0, 0, 2200, 850, 0x170521)
      .setScrollFactor(0)
      .setOrigin(0)
      .setDepth(-100)
      .setVisible(false)
  }
  reset() {
    for (const e of this.animation) this.free.push(e.img.setVisible(false))
    // Pooled afterimages must release their references before an atlas retires.
    for (const image of this.free) image.setTexture('__WHITE')
    this.animation = []
    this.rings = []
    this.previousTick = -1
    this.time = this.recoil = this.shade = this.shutter = 0
    this.nextAura = 0
    this.trails.clear()
    this.above.clear()
    this.ground.clear()
    this.dark.setVisible(false)
  }
  private fighter(id: number) {
    return this.session.combat.heroes.find((h) => h.id === id)
  }
  /** Decorative spray yields to gameplay silhouettes, warnings and projectile art. */
  private count(request: number) {
    const room = Math.max(0, this.particleLimit - this.animation.length)
    return Math.min(room, Math.ceil(request * clamp(room / 120)))
  }
  show(texture: string, x: number, y: number, depth: number, lifetime: number, update: Update, delay = 0) {
    const img = this.free.pop() ?? this.scene.add.image(x, y, texture)
    img
      .setTexture(texture)
      .setPosition(x, y)
      .setDepth(depth)
      .setVisible(!delay)
      .setRotation(0)
      .setScale(1)
      .setAlpha(1)
      .setOrigin(0.5)
      .setFlip(false, false)
      .setBlendMode(NORMAL)
      .clearTint()
    this.animation.push({ img, start: this.time + delay, lifetime, update })
    return img
  }
  light(x: number, y: number, size: number, color: number, life = 11, strength = 0.9, depth = 889) {
    return this.show('corona', x, y, depth, life, (img, _age, p) => {
      img.setAlpha((1 - p) * (1 - p) * strength).setDisplaySize(size * (1 + 0.36 * p), size * (1 + 0.36 * p))
    })
      .setTint(color)
      .setBlendMode(ADD)
  }
  ring(x: number, y: number, radius: number, color: number, lifetime = 22, high = false) {
    this.rings.push({ x, y, radius, color, lifetime, start: this.time, high })
  }
  shake(intensity: number) {
    if (!this.session.profile.settings.shake) return
    this.recoil = Math.max(this.recoil, intensity)
  }
  flash(amount: number) {
    if (this.session.profile.settings.flashes) this.shutter = Math.max(this.shutter, amount)
  }
  sparks(x: number, y: number, n: number, dir: number, colors: number[], power = 1) {
    for (let i = 0, end = this.count(n); i < end; i++) {
      const a = random(-1.46, 1.17) + (i % 4 === 0 ? Math.PI : 0)
      const speed = random(3.7, 14.5) * power,
        vx = Math.cos(a) * speed * dir,
        vy = Math.sin(a) * speed - 1.75
      const duration = random(9, 21),
        length = random(13, 35) * power
      const dye = colors[i % colors.length],
        thickness = random(1.4, 4.7)
      this.show(i % 4 ? '__WHITE' : 'spark', x, y, 920, duration, (img, t, p) => {
        const k = t * (1 - 0.35 * p)
        img
          .setPosition(x + vx * k, y + vy * k + 0.16 * t * t)
          .setRotation(Math.atan2(vy + 0.32 * t, vx))
          .setDisplaySize(length * (1 - p) + 2, thickness * (1 - 0.65 * p))
          .setAlpha(clamp((1 - p) * 2))
      })
        .setTint(dye)
        .setBlendMode(i % 3 === 0 ? ADD : NORMAL)
    }
  }
  footfall(x: number, y: number, effort: number) {
    if (effort > 0.38) this.dust(x, y, 2, 0.63 * effort)
  }
  private dust(x: number, y: number, n = 6, power = 1) {
    for (let i = 0, end = this.count(n); i < end; i++) {
      const vx = random(-6, 6) * power,
        vy = random(-2.4, -0.8) * power
      const size = random(17, 40) * power
      this.show('hot', x, y, 713, random(14, 27), (img, t, p) => {
        img
          .setAlpha(0.34 * (1 - p))
          .setPosition(x + vx * t * (1 - 0.4 * p), y + vy * t)
          .setDisplaySize(size * (1 + p), size * (0.37 + 0.64 * p))
      }).setTint(i % 2 === 0 ? 0xffdfb6 : 0xbba190)
    }
  }
  rising(x: number, y: number, n: number, color: number, range = 85) {
    for (let i = 0, end = this.count(n); i < end; i++) {
      const vx = random(-range, range),
        vy = random(-9, -4)
      const h = random(5, 19)
      this.show(
        i % 3 ? 'spark' : 'hot',
        x,
        y,
        899,
        random(20, 45),
        (img, t, p) => {
          img
            .setPosition(x + vx + 7 * Math.sin(p * 9), y + vy * t)
            .setAlpha(0.95 * Math.sin(Math.PI * p))
            .setDisplaySize(h * 0.84, h * 1.45)
        },
        i % 10,
      )
        .setBlendMode(ADD)
        .setTint(color)
    }
  }
  private loot(x: number, y: number, n: number) {
    for (let j = 0; j < n; j++) {
      const vx = random(-5.3, 5.3),
        speed = random(7, 11)
      const start = y - 42,
        apex = speed / 0.5
      const spin = random(-4, 4)
      this.show(
        'gold',
        x,
        start,
        890,
        49,
        (img, t, p) => {
          const h = this.session.player
          const jump = Math.min(t, apex * 1.98)
          const glide = clamp((p - 0.54) / 0.46) ** 2
          const px = blend(x + vx * jump, h.x, glide),
            py = blend(start - jump * speed + jump * jump * 0.25, h.y - 100, glide)
          img
            .setPosition(px, py)
            .setDisplaySize(23, 23)
            .setRotation(spin * t * 0.03)
            .setAlpha(clamp((1 - p) * 10))
        },
        j * 1.5,
      )
    }
  }
  /** Shards leave the hit point on independent ballistic arcs. The icy flash stays
   * at the contact position even when a boss resists the freezing part of the hit. */
  private shards(x: number, y: number, n: number, speed = 1) {
    for (let i = 0, end = this.count(n); i < end; i++) {
      const a = (tau * (i + random(-0.35, 0.35))) / end
      const velocity = random(4, 10) * speed,
        vx = velocity * Math.cos(a),
        vy = velocity * Math.sin(a) - 4
      const size = random(18, 42) * Math.sqrt(speed),
        spin = random(-0.18, 0.18)
      this.show('shard', x, y, 911, random(13, 27), (img, t, p) => {
        img
          .setPosition(x + vx * t, y + vy * t + 0.24 * t * t)
          .setRotation(a - Math.PI * 0.5 + t * spin)
          .setAlpha(clamp((1 - p) * 2))
          .setDisplaySize(size * 0.36, size)
      })
    }
  }
  private shatter(x: number, y: number, d: number, boss: boolean) {
    const radius = boss ? 117 : 83
    this.ring(x, y, radius, 0x7eeaff, 14, true)
    this.light(x, y, radius * 2.5, 0x25bfff, 13, 0.57)
    this.show('flake', x, y, 897, 15, (img, _t, p) => {
      const size = radius * (0.5 + 1.1 * (1 - (1 - p) ** 3))
      img
        .setDisplaySize(size, size)
        .setRotation(d * p * 0.9)
        .setAlpha(0.88 * (1 - p))
    })
    this.shards(x, y, boss ? 16 : 10, boss ? 1.5 : 1)
    this.shake(5)
  }
  private frostCharge(h: Hero) {
    for (let i = 0; i < 7; i++) {
      const start = (i * tau) / 7
      this.show('flake', h.x, h.y, 801, 19, (img, _t, p) => {
        const a = start + 2.1 * p,
          r = 207 * (1 - p)
        const size = 13 + 16 * (1 - p)
        img
          .setPosition(h.x + Math.cos(a) * r, h.y - h.z - 116 + Math.sin(a) * r * 0.77)
          .setAlpha(0.87 * Math.sin(Math.PI * p))
          .setRotation(a)
          .setDisplaySize(size, size)
      })
    }
  }
  private charged(h: Hero) {
    const { x, y } = this.actors.glove(h),
      g = this.above
    const aspect = this.actors.bodyRatio
    for (let i = 0; i < THUNDER.threshold; i++) {
      const angle = this.time * 0.095 + h.id + (i * tau) / THUNDER.threshold
      const sine = Math.sin(angle),
        cosine = Math.cos(angle)
      const px = x + h.dir * aspect * (36 * cosine + 9 * sine)
      const py = y + (23 * sine - 12 * cosine) / aspect
      const r = 5 + sine * 1.35,
        rx = r * aspect,
        ry = r / aspect
      g.fillStyle(0xffb000, 0.28)
        .fillEllipse(px, py, 4.2 * rx, 4.2 * ry, 14)
        .fillStyle(0xff9821, 0.9)
        .fillEllipse(px, py, 2.52 * rx, 2.52 * ry, 14)
        .fillStyle(0xffdf4e, 1)
        .fillEllipse(px, py, 2 * rx, 2 * ry, 14)
        .fillStyle(0xfffee5, 1)
        .fillEllipse(px, py, 1.28 * rx, 1.28 * ry, 14)
        .lineStyle(1.7, 0xfff8bc, 0.9)
        .beginPath()
        .moveTo(px, py - 2 * ry)
        .lineTo(px, py + 2 * ry)
        .moveTo(px - 1.65 * rx, py)
        .lineTo(px + 1.65 * rx, py)
        .strokePath()
    }
  }
  private gainCharge(h: Hero, charge: number) {
    const full = charge === THUNDER.threshold
    const count = full ? 6 : 2
    for (let i = 0; i < count; i++) {
      const a = (tau * i) / count + charge
      this.show('spark', h.x, h.y, 902, full ? 19 : 13, (img, _t, p) => {
        const { x, y } = this.actors.glove(h),
          radius = (full ? 106 : 68) * (1 - p) ** 2
        const angle = a + p * 1.4,
          size = (full ? 24 : 15) * Math.sin(Math.PI * p)
        img
          .setPosition(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius)
          .setDisplaySize(size * 0.72, size * 1.66)
          .setRotation(angle)
          .setAlpha(h.hp > 0 ? 1 : 0)
      }).setTint(i % 2 ? 0xffa815 : 0xffec8d)
    }
    if (full) {
      this.show('corona', h.x, h.y, 796, 21, (img, _t, p) => {
        const { x, y } = this.actors.glove(h)
        img
          .setPosition(x, y)
          .setAlpha(0.78 * Math.sin(p * Math.PI))
          .setDisplaySize(179, 179)
      })
        .setTint(0xffb02a)
        .setBlendMode(ADD)
    }
  }
  /** Combat resolves all hops on one tick. Reveal their paths in order, using
   * the stored world-space contact points even if a target has since died. */
  private discharge(e: Hit) {
    if (!e.arc || !e.arcFrom) return
    const from = e.arcFrom,
      x = from.x,
      y = from.y - from.z
    const dx = e.x - x,
      dy = e.y - e.z - y
    const length = Math.hypot(dx, dy),
      angle = Math.atan2(dy, dx)
    const delay = 2 * (e.arc - 1),
      primary = e.arc === 1
    const thickness = clamp(length * 0.39, 65, 165) * (primary ? 1 : 0.83)
    this.show(
      'tbolt',
      x,
      y,
      899,
      16,
      (img, t, p) => {
        const u = clamp(0.44 + t * 0.34)
        img
          .setPosition(x + dx * u * 0.5, y + dy * u * 0.5)
          .setRotation(angle)
          .setDisplaySize(Math.max(length, 36) * 1.09 * u, thickness * (1 - 0.52 * p))
          .setFlipY(this.session.profile.settings.flashes && Math.floor(t / 2) % 2 === 1)
          .setAlpha(1 - p * p)
      },
      delay,
    )
    this.show(
      'tpunch',
      e.x,
      e.y - e.z,
      906,
      13,
      (img, _t, p) => {
        const size = (primary ? 179 : 126) * (0.6 + 0.7 * Math.sqrt(p))
        img.setDisplaySize(size, size * 0.89).setAlpha(1 - p * p)
      },
      delay + 1,
    )
      .setOrigin(0.62, 0.5)
      .setRotation(angle)
    if (primary) {
      this.ring(e.x, e.y - e.z, 91, 0xffdf61, 15, true)
      this.shake(5)
    }
  }
  private aura(foe: Foe, tick: number, sea: boolean) {
    this.rising(foe.x, foe.y - foe.z, 2, sea ? 0x81e4ff : 0xff641c, 139)
    if (tick < this.nextAura || !this.count(1)) return
    this.nextAura = tick + 8
    const offset = tick * 0.38
    this.show(sea ? 'flake' : 'spark', foe.x, foe.y, foe.y - 0.2, 51, (img, t, p) => {
      const angle = offset + p * 3.4
      const size = (sea ? 26 : 29) * Math.sin(Math.PI * p) ** 0.5
      img
        .setPosition(foe.x + 152 * Math.cos(angle), foe.y - foe.z - 18 - 235 * p + 28 * Math.sin(angle))
        .setDisplaySize(size, size * (sea ? 1 : 1.62))
        .setAngle(t * 3)
        .setAlpha(foe.hp > 0 ? 0.92 * Math.sin(Math.PI * p) : 0)
    })
      .setTint(sea ? 0xffffff : 0xff972d)
      .setBlendMode(sea ? NORMAL : ADD)
  }
  private blade(
    x: number,
    y: number,
    w: number,
    h: number,
    dir: number,
    angle: number,
    arc: number,
    dy: number,
    color: number,
    life: number,
    opacity = 0.94,
    frost = false,
  ) {
    this.show(frost ? 'frostslash' : 'slash', x, y, 836, life, (img, _t, p) => {
      img
        .setPosition(x + dir * 9 * p, y + dy * p)
        .setRotation((angle + arc * (1 - (1 - p) ** 2)) * dir)
        .setAlpha(opacity * clamp((1 - p) * 1.45))
    })
      .setOrigin(0.24, 0.5)
      .setScale((w / 512) * dir * (frost ? 1.1 : 1), h / 512)
      .setTint(color)
  }
  blast(x: number, y: number, w: number, h: number, enemy = false, frost = false, echo = false) {
    const color = frost ? 0x65dbff : enemy ? 0xff4d27 : 0xffbc3f
    this.show(frost ? 'fslam' : 'eruption', x, y, 851, echo ? 16 : enemy ? 22 : 20, (img, _t, p) => {
      img.setY(y - (frost ? 0 : 15 * p)).setAlpha(clamp((1 - p) * 1.3))
    })
      .setOrigin(0.5, 0.89)
      .setDisplaySize(w, h)
      .setTint(!enemy ? 0xffffff : frost ? 0x9be9ff : 0xff9560)
    this.ring(x, y, w * 0.54, enemy ? 0xff4d27 : color, 23)
    this.light(x, y - 30, w * 0.68, color)
    if (frost) this.shards(x, y - 31, echo ? 5 : 12, 1.5)
    else this.dust(x, y, echo ? 4 : 11, 1.75)
    this.rising(x, y, echo ? 5 : 14, color, w * 0.42)
    this.shake(echo ? 3 : 8)
  }
  private callLion(h: Hero) {
    this.ring(h.x, h.y, 407, 0xffd65a, 25)
    this.rising(h.x, h.y - h.z, 33, 0xffbd30, 162)
    this.light(h.x, h.y - h.z - 110, 603, 0xffa601, 25, 0.77, 400)
    for (let i = 0; i < 7; i++) {
      const a = (tau * i) / 7,
        dx = Math.cos(a),
        dy = Math.sin(a)
      this.show(
        'tbolt',
        h.x,
        h.y,
        404,
        15,
        (img, t, p) => {
          const r = 235 * (1 - p) ** 2 + 61
          img
            .setPosition(h.x + dx * r, h.y - h.z - 122 + dy * r)
            .setDisplaySize(1.68 * r, 84 * (1 - p) + 25)
            .setFlipY(this.session.profile.settings.flashes && Math.floor(t * 0.5) % 2 === 0)
            .setAlpha(0.86 * Math.sin(p * Math.PI))
        },
        i % 3,
      ).setRotation(a)
    }
  }
  private windup(h: Hero, move: 'wave' | 'slam') {
    const palm = move === 'wave',
      d = h.dir
    this.show(
      palm ? 'twave' : 'tbolt',
      h.x,
      h.y,
      819,
      palm ? 10 : 12,
      (img, t, p) => {
        if (h.motion !== move) {
          img.setVisible(false)
          return
        }
        const { x, y } = this.actors.glove(h),
          aspect = this.actors.bodyRatio
        if (palm) {
          // Condense the same energy that becomes the moving beam on tick nine.
          if (h.progress >= 0.31) {
            img.setVisible(false)
            return
          }
          const size = 34 + 55 * p
          img
            .setPosition(x + d * (12 + 23 * p) * aspect, y)
            .setDisplaySize(size * aspect, size / aspect)
            .setAlpha(0.35 + 0.65 * p)
        } else {
          const length = 55 + 153 * p * p
          img
            .setPosition(x + d * length * 0.1, y - length * 0.48)
            .setDisplaySize(length, length * 0.46)
            .setAlpha(0.94 * Math.sqrt(p))
            .setFlipY(this.session.profile.settings.flashes && Math.floor(t / 2) % 2 === 0)
        }
      },
      palm ? 0 : 12,
    )
      .setOrigin(palm ? (d < 0 ? 0.2 : 0.8) : 0.5, 0.5)
      .setFlipX(d < 0)
      .setRotation(palm ? 0 : d * 1.78)
      .setTint(palm ? 0xffffff : 0xff9465)
  }
  private lionStrike(e: Strike) {
    const y = e.y - e.z - 126
    if (!e.final) {
      const x = e.x + e.dir * 64
      const d = e.dir * (e.index % 2 ? -1 : 1)
      const angle = ((e.index % 4) - 1.5) * 0.45
      const dx = Math.cos(angle) * d,
        dy = Math.sin(angle)
      this.show(e.index % 2 ? 'tbolt' : 'trush', x, y, 843, 10, (img, _t, p) => {
        img.setPosition(x + dx * (p - 0.46) * 412, y + dy * (p - 0.46) * 412).setAlpha(0.93 * (1 - p * p))
      })
        .setDisplaySize(466, 165)
        .setFlipX(d < 0)
        .setRotation(d * angle)
      this.show(
        'tpunch',
        x + dx * 73,
        y + dy * 73,
        849,
        10,
        (img, _t, p) => {
          img.setAlpha(0.89 * (1 - p))
        },
        1,
      )
        .setDisplaySize(245, 224)
        .setFlipX(d < 0)
        .setRotation(d * angle)
      this.shake(3.3)
      return
    }
    // Enemies converge in front of the fighter. Put the lion behind his
    // shoulder so a stack of health bars doesn't cover its eyes or mouth.
    const aspect = this.actors.bodyRatio,
      cam = this.scene.cameras.main
    const left = cam.scrollX,
      right = left + cam.width,
      margin = 155 * aspect
    const shoulder = e.x - e.dir * 63 * aspect,
      center = y - 116
    // Keep its face visible at the stage edge, without dragging a distant
    // partner's summon onto the local player's screen.
    const x = e.x >= left && e.x <= right ? clamp(shoulder, left + margin, right - margin) : shoulder
    this.show('tultimate', x, center, 446, 29, (img, _t, p) => {
      const size = 313 + 237 * (1 - (1 - p) ** 5)
      img
        .setDisplaySize(size * aspect, (size * 0.95) / aspect)
        .setY(center - 32 * p)
        .setAlpha(0.97 * clamp((1 - p) * 2.1))
    })
    this.show('tpunch', e.x, e.y - e.z - 114 / aspect, 828, 14, (img, _t, p) => {
      const size = 213 + 95 * Math.sqrt(p)
      img
        .setX(e.x + e.dir * (169 * aspect + 87 * p))
        .setDisplaySize(size * aspect, (size * 0.79) / aspect)
        .setAlpha(0.93 * (1 - p * p))
    })
      .setOrigin(e.dir < 0 ? 0.38 : 0.62, 0.5)
      .setFlipX(e.dir < 0)
    for (let i = 0; i < 8; i++) {
      const a = (tau * (i + 0.25)) / 8,
        dx = Math.cos(a),
        dy = Math.sin(a)
      this.show(
        'tbolt',
        x,
        center,
        445,
        18,
        (img, t, p) => {
          const r = 160 + 246 * (1 - (1 - p) ** 2)
          img
            .setPosition(x + dx * r, center + dy * r * 0.82)
            .setDisplaySize(450, 154 - 76 * p)
            .setFlipY(this.session.profile.settings.flashes && Math.floor(t * 0.5) % 2 === 1)
            .setAlpha(1 - p * p)
        },
        i % 3,
      ).setRotation(a)
    }
    this.ring(e.x, e.y, 476, 0xffc339, 31)
    this.ring(x, center, 330, 0xfff394, 25, true)
    this.sparks(e.x + e.dir * 64, y, 38, e.dir, storm, 2.02)
    this.light(x, center, 662, 0xffb123, 26, 0.87, 441)
    this.shake(12)
    this.flash(0.29)
    this.shade = this.session.profile.settings.flashes ? 0.51 : 0.21
  }
  private thunderStrike(e: Strike, h: Hero) {
    const x = e.x,
      y = e.y - e.z,
      d = e.dir
    const aspect = this.actors.bodyRatio
    switch (e.motion) {
      case 'slash1':
      case 'slash2': {
        const cross = e.motion === 'slash2'
        const px = x + d * (cross ? 148 : 141) * aspect,
          py = y - (cross ? 132 : 126) / aspect
        this.show('tpunch', px, py, 831, 10, (img, _t, p) => {
          const size = (cross ? 169 : 151) * (0.81 + 0.38 * Math.sqrt(p))
          img
            .setPosition(px + 19 * d * p, py + (cross ? 20 : 8) * p)
            .setDisplaySize(size * aspect, (size * 0.88) / aspect)
            .setAlpha(0.88 * (1 - p * p))
        })
          .setOrigin(d < 0 ? 0.38 : 0.62, 0.5)
          .setFlipX(d < 0)
          .setRotation(d * (cross ? -0.17 : 0.06))
        break
      }
      case 'slash3':
      case 'aerial': {
        const air = e.motion === 'aerial'
        this.show('tkick', x, y, 834, 13, (img, _t, p) => {
          const swing = 1 - (1 - p) ** 2
          const base = air ? h.y - h.z : y
          img
            .setPosition(x + d * 21, base - (air ? 67 + 8 * swing : 125 + 35 * swing) / aspect)
            .setRotation(d * (air ? 0.43 + 0.28 * swing : -0.08 - 0.68 * swing))
            .setAlpha(0.96 * (1 - p * p))
        })
          .setScale(d * 0.49 * aspect, 0.46 / aspect)
          .setOrigin(0.23, 0.5)
        this.sparks(x + d * 116, y - (air ? 43 : 123), 8, d, storm)
        this.shake(2.5)
        break
      }
      case 'rise': {
        this.show('trise', x, y, 834, 18, (img, _t, p) => {
          const lift = 1 - (1 - p) ** 2
          img
            .setPosition(x + d * (99 + 7 * lift) * aspect, y - 130 / aspect - 150 * lift)
            .setDisplaySize((146 + 72 * lift) * aspect, (215 + 90 * lift) / aspect)
            .setAlpha(0.96 * clamp((1 - p) * 1.7))
        })
          .setFlipX(d < 0)
          .setRotation(d * 0.08)
        this.ring(x, y, 153, 0xffbd33)
        this.light(x + d * 98, y - 139, 218, 0xffb318, 14, 0.64)
        this.rising(x + d * 89, y - 10, 17, 0xffd057)
        this.sparks(x + d * 115, y - 145, 11, d, storm)
        this.shake(4)
        break
      }
      case 'rush': {
        const high = e.index === 1
        this.show('trush', x, y, h.y - 0.2, 10, (img, _t, p) => {
          img
            .setPosition(
              x + d * (138 * aspect + 177 * p),
              y - (high ? 118 : 90) / aspect + (high ? -15 : 9) * p,
            )
            .setAlpha(0.96 * (1 - p * p))
        })
          .setOrigin(d < 0 ? 0.22 : 0.78, 0.5)
          .setFlipX(d < 0)
          .setDisplaySize(297 * aspect, 137 / aspect)
          .setRotation(d * (high ? -0.12 : 0.06))
        this.sparks(x + d * 105, y - 110, 8, -d, ice, 1.22)
        this.light(x, y - 82, 230, 0x3be9ff, 12, 0.59, 414)
        break
      }
      case 'spin': {
        const side = e.index % 2 ? -d : d
        if (e.index === 0 || e.index === 3)
          this.show('tspin', x, y, 807, 24, (img, t, p) => {
            const size = 318 + 101 * Math.sin(Math.PI * p)
            img
              .setPosition(h.x, h.y - h.z - 115)
              .setRotation(t * d * 0.23)
              .setDisplaySize(size, size)
              .setAlpha(0.83 * clamp((1 - p) * 3))
          })
        this.sparks(x + side * 138, y - 119, 7, side, emerald)
        if (e.final) this.ring(x, y, 238, 0x98ff41, 20)
        break
      }
      case 'slam': {
        const px = x + d * 72 * aspect
        this.show('tslam', px, y, h.y - 0.2, 22, (img, _t, p) => {
          const r = 0.82 + 0.21 * (1 - (1 - p) ** 6)
          img.setDisplaySize(551 * r * aspect, (353 * r) / aspect).setAlpha(clamp((1 - p) * 1.57))
        }).setOrigin(0.5, 0.85)
        this.show('tpunch', x + d * 92 * aspect, y - 18 / aspect, 853, 13, (img, _t, p) => {
          img.setDisplaySize(197 + 63 * p, 106 - 33 * p).setAlpha(1 - p * p)
        })
          .setOrigin(d < 0 ? 0.38 : 0.62, 0.5)
          .setFlipX(d < 0)
          .setTint(0xff8859)
        this.ring(px, y, 284, 0xff6931, 23)
        this.sparks(px, y - 26, 19, d, flame, 1.5)
        this.dust(px, y, 12, 1.7)
        this.rising(px, y, 17, 0xff5f26, 181)
        this.light(px, y - 46, 315, 0xff4616)
        this.shake(8)
        this.flash(0.19)
        break
      }
      case 'wave':
        this.light(x + d * 107 * aspect, y - 120 / aspect, 206, 0xac3dff, 16, 0.64)
        this.sparks(x + d * 118 * aspect, y - 120 / aspect, 17, d, magic, 1.31)
        break
      case 'ultimate':
        this.lionStrike(e)
        break
    }
  }
  private heroStrike(e: Strike, hero: Hero) {
    if (hero.style === 'astral') return this.magic.strike(e, hero)
    if (hero.style === 'thunder') return this.thunderStrike(e, hero)
    const x = e.x,
      y = e.y - e.z,
      d = e.dir
    const frost = hero.style === 'frost'
    switch (e.motion) {
      case 'slash1':
        this.blade(x + d * 29, y - 133, 243, 232, d, -0.59, 1.04, 39, 0xe3faff, 10, 0.94, frost)
        break
      case 'slash2':
        this.blade(x + d * 24, y - 114, 273, 176, d, 0.26, -0.48, -13, 0xffffff, 10, 0.94, frost)
        break
      case 'aerial':
        this.blade(x + d * 22, y - 95, 261, 232, d, -0.18, 0.98, 62, 0x9fdfff, 12, 0.94, frost)
        break
      case 'slash3':
      case 'rise': {
        const rise = e.motion === 'rise',
          size = rise ? 342 : 275
        this.blade(
          x + d * 33,
          y - 110,
          size,
          size * 1.04,
          d,
          0.54,
          -1.37,
          -(rise ? 122 : 86),
          0xffffff,
          rise ? 16 : 12,
          0.94,
          frost,
        )
        this.light(x + d * 104, y - 127, rise ? 251 : 141, 0x27baff, 14, 0.75)
        this.rising(x + d * 105, y - 34, rise ? 17 : 7, 0x58beff)
        this.shake(rise ? 4 : 2)
        if (rise) {
          this.ring(x, y, 160, 0x74ecff)
          this.sparks(x + d * 101, y - 128, 14, d, ice)
          if (frost) this.shards(x + d * 127, y - 147, 6)
        }
        break
      }
      case 'rush':
        this.show(frost ? 'frush' : 'flame', x + d * 53, y - 83, 827, 10, (img, _t, p) => {
          img.setX(x + d * (53 + 132 * p)).setAlpha(0.95 * (1 - p ** 2))
        }).setScale((frost ? 0.78 : 0.71) * d, frost ? 0.76 : 0.62)
        this.sparks(x + d * 132, y - 77, 8, -d, frost ? ice : flame, 1.22)
        this.light(x, y - 60, 245, frost ? 0x42ffe0 : 0xff6625, 13, 0.58, 450)
        break
      case 'spin': {
        const odd = e.index % 2 === 1
        this.blade(
          x,
          y - 93,
          308,
          145,
          odd ? -1 : 1,
          odd ? 0.18 : -0.25,
          odd ? -0.52 : 0.52,
          0,
          frost ? 0xff6dea : 0x7aff96,
          8,
          0.76,
        )
        this.sparks(
          x + (odd ? -140 : 140),
          y - (frost ? 144 : 87),
          6,
          odd ? -1 : 1,
          frost ? blossom : emerald,
        )
        if (e.index === 0 || e.index === 3) {
          this.show(frost ? 'fspin' : 'tornado', x, y, 805, 23, (img, _t, p) => {
            img
              .setPosition(hero.x, hero.y - hero.z - 109 - 40 * p)
              .setAlpha(0.68 * Math.sin(Math.PI * p) ** 0.56)
          }).setScale(e.index === 0 ? 0.89 : -0.89, frost ? 0.61 : 0.71)
        }
        if (e.final) this.ring(x, y, 255, frost ? 0xff9ce0 : 0x54fdd3, 19)
        break
      }
      case 'slam':
        this.blast(x + d * 38, y, frost ? 582 : 525, frost ? 318 : 282, false, frost)
        this.flash(0.19)
        break
      case 'wave':
        this.light(x + d * 135, y - 117, 323, frost ? 0x52deff : 0xc858ff, 18, 0.9)
        this.sparks(x + d * 139, y - 106, 22, d, frost ? ice : magic, 1.23)
        break
      case 'ultimate': {
        const odd = e.index % 2 !== 0
        const skew = (odd ? -1 : 1) * (0.53 + 0.16 * (e.index % 3))
        const xx = x + d * (odd ? 80 : 14)
        if (e.final) {
          this.show(
            frost ? 'fcross' : 'cross',
            xx,
            y - (frost ? 178 : 138),
            877,
            frost ? 24 : 19,
            (img, _a, p) => {
              img.setAlpha(clamp((1 - p) * 1.66))
            },
          ).setDisplaySize(frost ? 624 : 705, frost ? 584 : 485)
          this.shake(12)
          this.ring(xx, y, 475, frost ? 0xff9cf5 : 0xff3d36, 32)
          if (frost) {
            this.shards(xx, y - 178, 20, 2.1)
            this.ring(xx, y - 178, 248, 0xffcfec, 23, true)
          }
          this.sparks(xx, y - 120, 37, d, frost ? blossom : flame, 1.75)
          this.flash(0.31)
          this.shade = this.session.profile.settings.flashes ? 0.36 : 0.18
        } else {
          const direction = odd ? -d : d
          this.show(frost ? 'frush' : 'flame', xx, y - 126, 854, 9, (img, _a, p) => {
            img
              .setPosition(xx + direction * (p - 0.5) * 304, y - 126 + skew * 114 * (p - 0.5))
              .setAlpha(0.98 * (1 - p * p))
          })
            .setScale(direction * 1.35, 0.65)
            .setRotation(direction * skew)
            .setTint(frost ? 0xffafff : 0xff8797)
          if (frost) {
            this.blade(xx, y - 142, 354, 342, direction, skew, -skew * 1.35, 0, 0xff9dfe, 11, 0.74, true)
          } else {
            this.show('cross', xx, y - 142, 842, 10, (img, _a, p) => img.setAlpha(0.63 * (1 - p)))
              .setDisplaySize(391, 336)
              .setAngle(15 * e.index)
          }
          this.shake(3.5)
        }
        break
      }
    }
  }
  private enemyStrike(e: Strike) {
    const d = e.dir,
      x = e.x,
      y = e.y - e.z
    const sea = this.session.realm === 'sea'
    if (e.attack === 'slash')
      this.blade(x + d * 14, y - 60, 162, 147, d, -0.59, 0.92, 13, sea ? 0xff727c : 0xffbfad, 10, 0.74)
    if (e.attack === 'cleave') {
      this.blade(x + d * 22, y - 142, 333, 298, d, -0.83, 1.56, 49, sea ? 0x86b7ff : 0xff6876, 16, 0.98, sea)
      this.sparks(x + d * 125, y - 114, 10, d, sea ? ice : flame)
      this.shake(4)
    }
    if (e.attack === 'smash') this.blast(x + d * 108, y - 7, 333, 146, true, sea)
    // Delayed ridges have their own event coordinates and smaller hit areas.
    if (e.attack === 'quake') {
      if (e.index > 0) this.blast(x, y, 258, 144, true, sea, true)
      else this.blast(x, y, 480, 251, true, sea)
    }
    if (e.attack === 'charge') {
      this.light(x + 120 * d, y - 143, 307, sea ? 0x4fcdff : 0xff5416)
      this.sparks(x + 120 * d, y - 114, 26, -d, sea ? ice : flame, 1.4)
    }
    if (e.attack === 'bolt' || e.attack === 'barrage') {
      this.light(x + d * 99, y - 101, 256, sea ? 0x28bbff : 0xc074ff)
      this.sparks(x + d * 82, y - 89, 12, d, sea ? ice : magic)
    }
  }
  event(e: GameEvent) {
    const sea = this.session.realm === 'sea'
    switch (e.type) {
      case 'walk':
        this.ring(e.x, e.y, 41, 0xffea99, 22)
        break
      case 'strike': {
        if (e.kind === 'hero') {
          const h = this.fighter(e.id)
          if (h) this.heroStrike(e, h)
        } else this.enemyStrike(e)
        break
      }
      case 'action': {
        if (e.kind !== 'hero') break
        const h = this.fighter(e.id)
        if (!h) break
        const frost = h.style === 'frost'
        if (h.style === 'astral') {
          if (e.motion === 'ultimate') this.shade = this.session.profile.settings.flashes ? 0.71 : 0.25
          this.magic.action(e, h)
          if (e.motion !== 'dash' && e.motion !== 'jump') break
        }
        if (e.motion === 'dash' || e.motion === 'jump' || e.motion === 'rush') {
          if (e.z < 10) this.dust(e.x, e.y, 8)
          if (e.motion === 'dash')
            this.sparks(e.x, e.y - e.z - 58, 5, -e.dir, h.style === 'thunder' ? storm : ice, 0.74)
        } else if (h.style === 'thunder' && (e.motion === 'wave' || e.motion === 'slam')) {
          this.windup(h, e.motion)
        } else if (e.motion === 'ultimate') {
          this.shade = this.session.profile.settings.flashes ? 0.72 : 0.28
          if (h.style === 'thunder') {
            this.callLion(h)
            break
          }
          if (frost) this.frostCharge(h)
          this.ring(e.x, e.y, 414, frost ? 0xffb5f6 : 0xff6453, 26)
          this.light(e.x, e.y - e.z - 138, 623, frost ? 0xb419fc : 0xe80b32, 31, 0.85, 400)
          this.rising(e.x, e.y - e.z, 38, frost ? 0xef77ff : 0xff2345, 160)
        }
        break
      }
      case 'hit': {
        const x = e.x,
          y = e.y - e.z,
          crit = e.crit,
          hero = e.kind === 'hero'
        const source = hero && !this.session.duel ? undefined : this.fighter(e.sourceId)
        const frost = source?.style === 'frost',
          thunder = source?.style === 'thunder'
        this.actors.impact(e.id, crit || e.shatter, source?.style, !!e.arc)
        if (e.reflux && source) this.magic.reflux(e, source)
        if (e.arc) this.discharge(e)
        if (thunder && e.charge) this.gainCharge(source, e.charge)
        const size = e.arc ? 101 : frost ? (crit ? 179 : 117) : crit ? 224 : hero ? 156 : 133
        const impact = this.show('impact', x, y, 908, crit ? 11 : 8, (img, _a, p) => {
          img.setAlpha((frost ? 0.86 : 1) * (1 - p * p)).setX(x + e.dir * p * 21)
        })
          .setOrigin(0.33, 0.5)
          .setScale((size / 320) * e.dir, size / 320)
          .setRotation(random(-0.9, 0.9))
        if (frost) {
          // The authored impact is gold. Fill its silhouette to avoid a green
          // multiply tint, then add a white glint at the point of contact.
          impact.setTintFill(e.shatter ? 0x31abff : 0x7fdfff)
          if (this.session.profile.settings.flashes)
            this.show('spark', x, y, 909, 8, (img, _t, p) => {
              const reach = 0.76 * size * (1 - p * p)
              img
                .setDisplaySize(reach, reach * 0.8)
                .setRotation(-0.55 + e.dir * p * 0.36)
                .setAlpha(1 - p)
            })
        } else if (hero) impact.setTint(0xff8c71)
        if (e.shatter) this.shatter(x, y, e.dir, e.kind === 'boss')
        this.sparks(
          x,
          y,
          crit ? 15 : 7,
          e.dir,
          hero ? flame : thunder ? storm : frost || e.armor ? ice : flame,
          crit ? 1.2 : 0.91,
        )
        if (!e.shatter)
          this.light(x, y, size * 1.1, hero ? 0xff562d : frost ? 0x47d3ff : 0xffec9d, 10, frost ? 0.56 : 0.84)
        this.shake(crit || hero ? 4.4 : e.launch ? 3.5 : 1.9)
        break
      }
      case 'land':
        this.dust(e.x, e.y, e.kind === 'hero' ? 7 : 4)
        break
      case 'perfect': {
        const h = this.fighter(e.id),
          thunder = h?.style === 'thunder'
        if (thunder) this.gainCharge(h, h.charge)
        this.light(e.x, e.y - e.z - 101, 367, thunder ? 0xffbe20 : 0x18eaff, 29, 0.85)
        this.sparks(e.x, e.y - e.z - 106, 17, -e.dir, thunder ? storm : ice, 1.4)
        this.ring(e.x, e.y - e.z - 106, 179, thunder ? 0xffdb48 : 0x91f7ff, 19, true)
        if (this.session.profile.settings.flashes) this.shade = Math.max(this.shade, 0.27)
        break
      }
      case 'restore':
      case 'revive':
      case 'level': {
        const h = e.type === 'level' ? this.session.player : this.fighter(e.heroId ?? this.session.player.id)
        if (!h) break
        const color = e.type === 'restore' ? (e.potion === 'mp' ? 0x52aaff : 0x46ff92) : 0xffce42
        this.ring(h.x, h.y, 165, color, 29)
        this.rising(h.x, h.y, 22, color)
        this.light(h.x, h.y - h.z - 80, 250, color, 26, 0.79)
        break
      }
      case 'reward':
        this.loot(e.x, e.y, e.gear ? 6 : 3)
        break
      case 'phase':
        this.shake(7)
        this.rising(e.x, e.y, 28, sea ? 0x72dfff : 0xff4621, 163)
        this.ring(e.x, e.y, 340, sea ? 0x96faff : 0xff7942, 28)
        if (sea) this.shards(e.x, e.y - 105, 13, 1.55)
        break
      case 'death':
        if (e.kind === 'boss') {
          this.rising(e.x, e.y, 50, sea ? 0x8bfaff : 0xff771c, 197)
          if (sea) this.shatter(e.x, e.y - e.z - 135, e.dir, true)
          this.flash(0.39)
          this.shake(10)
        }
        break
    }
  }
  private warning(g: Graphics, a: Telegraph) {
    const { x, y, x2, y2, rx, ry, progress } = a
    const ratio = clamp(progress)
    const tint = ratio > 0.82 ? 0xff3922 : 0xdb1929
    const outline = ratio > 0.82 ? 0xffdf70 : 0xff8251
    if (a.shape === 'line') {
      const line = (end: number, fill: number, opacity: number, stroke = 0) => {
        const tx = blend(x, x2, end),
          ty = blend(y, y2, end)
        g.beginPath()
          .moveTo(x, y - ry)
          .lineTo(tx, ty - ry)
          .lineTo(tx, ty + ry)
          .lineTo(x, y + ry)
          .closePath()
        if (stroke) g.lineStyle(stroke, fill, opacity).strokePath()
        else g.fillStyle(fill, opacity).fillPath()
      }
      line(1, 0x811017, 0.22)
      line(ratio, tint, 0.38)
      line(1, 0x6c1210, 0.75, 5)
      line(1, outline, 0.97, 2)
      if (Math.abs(x2 - x) > 32) {
        const dx = Math.sign(x2 - x)
        for (let i = 40; i < Math.abs(x2 - x); i += 72) {
          const cy = blend(y, y2, i / Math.abs(x2 - x)),
            cx = x + i * dx
          g.lineStyle(3, 0xffd69a, 0.78)
            .beginPath()
            .moveTo(cx - dx * 8, cy - 7)
            .lineTo(cx + dx * 6, cy)
            .lineTo(cx - dx * 8, cy + 7)
            .strokePath()
        }
      }
    } else {
      g.fillStyle(0xbd1721, 0.22).fillEllipse(x, y, rx * 2, ry * 2, 48)
      g.fillStyle(tint, 0.31 + ratio * 0.13).fillEllipse(x, y, rx * 2 * ratio, ry * 2 * ratio, 48)
      g.lineStyle(5, 0x731016, 0.75).strokeEllipse(x, y, rx * 2, ry * 2, 48)
      g.lineStyle(2.5, outline, 0.98).strokeEllipse(x, y, rx * 2, ry * 2, 48)
      g.lineStyle(2, 0xffdcc0, 0.92).strokeEllipse(x, y, rx * 2 * ratio, ry * 2 * ratio, 48)
    }
  }
  private shimmer(h: Hero, tier: number) {
    const frost = h.style === 'frost',
      bright = tier > 1
    const tint =
      tier === 3
        ? 0xff863a
        : tier === 4
          ? 0x58caff
          : h.style === 'thunder'
            ? 0xffd34d
            : frost || bright
              ? 0x6bffff
              : 0xfff5bf
    const dir = h.dir
    // The two idle drawings have opposite blade angles. Track the point along
    // the sword in sprite space so it stays attached on portrait screens too.
    this.show('spark', h.x, h.y, 815, 20, (img, _t, p) => {
      if (h.motion !== 'idle' || dir !== h.dir) {
        img.setVisible(false)
        return
      }
      const aspect = this.actors.bodyRatio,
        size = (bright ? 25 : 16) * Math.sin(Math.PI * p)
      const x = frost ? 29 + 57 * p : 4 + 102 * p,
        y = frost ? 113 + 50 * p : 68 - 60 * p
      if (h.style === 'thunder') {
        const hand = this.actors.glove(h)
        img.setPosition(hand.x + dir * (p - 0.5) * 33 * aspect, hand.y - 7 / aspect)
      } else if (h.style === 'astral') {
        img.setPosition(h.x + dir * 32 * aspect, h.y - h.z - (171 + 12 * p) / aspect)
      } else img.setPosition(h.x + x * dir * aspect, h.y - h.z - y / aspect)
      img
        .setDisplaySize(size, size * 1.6)
        .setAlpha(0.96)
        .setRotation(dir * (p - 0.5))
    })
      .setTint(tint)
      .setBlendMode(ADD)
  }
  private staticSpark(h: Hero) {
    this.show('tbolt', h.x, h.y, 818, 12, (img, t, p) => {
      if (h.charge < THUNDER.threshold || !h.hp) {
        img.setVisible(false)
        return
      }
      const { x, y } = this.actors.glove(h)
      img
        .setPosition(x, y)
        .setAlpha(0.81 * Math.sin(p * Math.PI))
        .setDisplaySize(88, 40)
        .setRotation(h.dir * (-0.53 + p))
        .setFlipY(Math.floor(t / 3) % 2 === 0)
    })
  }
  private heroTrail(h: Hero, tick: number) {
    let trail = this.trails.get(h.id)
    if (!trail) {
      trail = { rush: -2, spin: -2, glint: tick + (h.id === 0 ? 32 : 10) }
      this.trails.set(h.id, trail)
    }
    const frost = h.style === 'frost',
      thunder = h.style === 'thunder',
      astral = h.style === 'astral'
    if (h.motion === 'dash' || h.motion === 'rush' || h.motion === 'ultimate') {
      const img = this.actors.get(h.id)
      if (img && tick - trail.rush >= 2) {
        trail.rush = tick
        const color = astral
          ? h.motion === 'rush'
            ? 0x60fff7
            : 0xff84d4
          : thunder
            ? h.motion === 'rush'
              ? 0x31dfff
              : 0xffac19
            : h.motion === 'dash'
              ? 0x76caff
              : !frost
                ? 0xf95039
                : h.motion === 'rush'
                  ? 0x53ffe6
                  : 0xff88ed
        this.show(img.texture.key, img.x, img.y, h.y - 2, 11, (ghost, _t, p) =>
          ghost.setAlpha(0.48 * (1 - p)),
        )
          .setFrame(img.frame.name)
          .setOrigin(img.originX, img.originY)
          .setScale(img.scaleX, img.scaleY)
          .setTintFill(color)
      }
    }
    if (h.motion === 'spin' && tick - trail.spin >= 2) {
      trail.spin = tick
      const base = tick * 0.6,
        radius = random(120, 195)
      this.show(frost ? 'hot' : 'spark', h.x, h.y, 820, 18, (img, t, p) => {
        const angle = base + t * 0.25
        img
          .setPosition(h.x + radius * Math.cos(angle), h.y - h.z - 50 - 178 * p + 53 * Math.sin(angle))
          .setAlpha(1 - p)
          .setDisplaySize(9, frost ? 19 : 14)
          .setRotation(angle)
      })
        .setTint(frost ? 0xff8be5 : astral ? 0xffbc96 : 0x57ff9e)
        .setBlendMode(ADD)
    }
    if (h.motion === 'idle' && tick >= trail.glint && this.actors.get(h.id)?.visible) {
      if (thunder && h.charge === THUNDER.threshold) {
        if (this.session.profile.settings.flashes) this.staticSpark(h)
        trail.glint = tick + 42
      } else {
        const tier = this.session.trial || this.session.duel ? 2 : this.session.profile.active('weapon').tier
        this.shimmer(h, tier)
        trail.glint = tick + (tier > 1 ? 52 : frost ? 80 : 117)
      }
    }
  }
  private trailing() {
    const c = this.session.combat,
      sea = this.session.realm === 'sea'
    const tick = this.session.phase === 'ready' ? this.session.clock : c.tick
    if (this.previousTick === tick) return
    if (tick < this.previousTick) this.trails.clear()
    const pulse = Math.floor(tick / 4) !== Math.floor(this.previousTick / 4)
    this.previousTick = tick
    for (const h of c.heroes) this.heroTrail(h, tick)
    if (pulse) {
      for (const f of c.foes) {
        if (f.frozen > 0) this.rising(f.x, f.y - f.z, 1, 0xa4faff, 53)
        else if (f.kind === 'boss' && f.phase === 2 && f.hp > 0) this.aura(f, tick, sea)
      }
    }
    for (const shot of c.projectiles) {
      const wave = shot.kind === 'wave'
      const image = this.actors.getShot(shot.id)
      if (!image || !this.count(1)) continue
      if (shot.kind === 'comet' || shot.kind === 'star') {
        const large = shot.kind === 'comet'
        const tint = large ? 0x7bffdf : shot.move === 'slash2' ? 0xcd60ff : 0xff9144
        this.light(image.x, image.y, large ? 157 : 78, tint, 7, 0.58, 781)
        if (pulse) this.sparks(image.x, image.y, large ? 3 : 1, -shot.dir, large ? ice : magic, 0.55)
        continue
      }
      const tint = wave
        ? image.texture.key === 'fwave'
          ? 0x53dcff
          : 0xe673ff
        : shot.kind === 'quake'
          ? 0xff7815
          : sea
            ? 0x4eb3ff
            : 0xe673ff
      this.light(image.x, image.y, wave ? 135 : 81, tint, 8, 0.5, 780)
    }
  }
  update(delta: number) {
    const { combat: c } = this.session
    if (delta > 0) this.particleLimit = clamp(this.particleLimit + (delta > 2 ? -30 : 3), 120, 260)
    this.ground.clear()
    this.above.clear()
    for (const tele of c.telegraphs) this.warning(this.ground, tele)
    this.trailing()
    for (const h of c.heroes)
      if (h.style === 'thunder' && h.hp > 0 && h.charge === THUNDER.threshold) this.charged(h)
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i]
      const p = (this.time - r.start) / r.lifetime
      if (p >= 1) {
        this.rings.splice(i, 1)
        continue
      }
      const g = r.high ? this.above : this.ground
      const size = 2 * r.radius * (1 - (1 - p) ** 2),
        h = size * (r.high ? 1 : 0.31)
      g.lineStyle(5 * (1 - p) + 0.5, r.color, 0.86 * (1 - p)).strokeEllipse(r.x, r.y, size, h, 48)
      g.lineStyle(2.5, 0xfff6df, 0.94 * (1 - p)).strokeEllipse(r.x, r.y, size * 0.86, h * 0.86, 48)
    }
    for (let i = this.animation.length - 1; i >= 0; i--) {
      const e = this.animation[i]
      const t = this.time - e.start
      if (t < 0) continue
      if (t >= e.lifetime) {
        e.img.setVisible(false)
        this.free.push(e.img)
        // The tail was already updated in this reverse pass.
        this.animation[i] = this.animation[this.animation.length - 1]
        this.animation.pop()
        continue
      }
      e.img.setVisible(true)
      e.update(e.img, t, t / e.lifetime)
    }
    if (!c.heroes.some((h) => h.motion === 'ultimate' && h.progress <= 0.74)) this.shade *= 0.9 ** delta
    if (this.shade > 0.025) this.dark.setVisible(true).setAlpha(this.shade)
    else this.dark.setVisible(false)
    if (!this.session.profile.settings.flashes) this.shutter = 0
    if (this.shutter > 0.02) {
      this.above.fillStyle(0xffefd3, this.shutter).fillRect(-30, -30, 2120, 900)
      this.shutter *= 0.59 ** delta
    }
    if (this.recoil >= 0.4 && this.session.profile.settings.shake && delta > 0) {
      const camera = this.scene.cameras.main
      camera.setScroll(
        camera.scrollX + Math.round(random(-0.74, 0.74) * this.recoil),
        Math.round(random(-1, 1) * this.recoil),
      )
      this.recoil *= 0.8 ** delta
    } else this.recoil = 0
    this.time += delta
  }
}
