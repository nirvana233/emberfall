import Phaser from 'phaser'
import { ASTRAL, ASTRAL_MUZZLES, HERO_MOTIONS, type CombatEvent, type Hero } from '../combat'
import { blend, clamp } from '../util/math'
import type { Effects } from './effects'
import type { Actors } from './actors'

type Action = Extract<CombatEvent, { type: 'action' }>
type Strike = Extract<CombatEvent, { type: 'strike' }>
type Hit = Extract<CombatEvent, { type: 'hit' }>
const ADD = Phaser.BlendModes.ADD
const GOLD = 0xffbd5c,
  ROSE = 0xff626a,
  VIOLET = 0xce60ff,
  CYAN = 0x5df9ff
const embers = [0xfff9b1, GOLD, ROSE, 0xff65ce]
const nebula = [0xf7caff, VIOLET, 0x7f83ff, GOLD]
const comet = [0x96ffdb, CYAN, 0xffffef, GOLD]
const wing = ['multimate', 'multimate2', 'multimate3', 'multimate2']
const circle = Math.PI * 2
const out = (p: number) => 1 - (1 - p) ** 3

/** Magic effects follow the caster's motion and the authoritative impact points.
 * Floating particles are cosmetic. They never choose a target or cause damage. */
export class Starfire {
  constructor(
    private fx: Effects,
    private actors: Actors,
  ) {}
  private seal(x: number, y: number, size: number, life: number, color: number, depthRatio = 0.34) {
    this.fx.show('mcircle', x, y, -6, life, (img, _t, p) => {
      const r = size * (0.3 + 0.7 * out(clamp(3 * p)))
      img.setDisplaySize(r, depthRatio * r).setAlpha(0.94 * clamp((1 - p) * 3))
    })
    this.fx.ring(x, y, size * 0.51, color, life)
  }
  private gate(x: number, y: number, width: number, height: number, life: number, depth: number) {
    this.fx.show('mcircle', x, y, depth, life, (img, _t, p) => {
      const size = out(clamp(p * 3))
      img.setDisplaySize(width * size, height * size).setAlpha(clamp(3 * (1 - p)) * 0.91)
    })
    this.fx.light(x, y, height * 1.13, VIOLET, life, 0.7, depth - 1)
  }
  action(e: Action, h: Hero) {
    const fx = this.fx,
      d = e.dir,
      x = e.x,
      y = e.y - e.z
    const move = e.motion
    switch (move) {
      case 'rise':
      case 'slam': {
        const target = e.focus
        if (!target) return
        const slam = move === 'slam'
        const radius = slam ? ASTRAL.slamRadius : ASTRAL.riseRadius
        const reach = slam ? ASTRAL.slamDepth : ASTRAL.riseDepth
        this.seal(target.x, target.y, radius * 2.12, slam ? 39 : 25, slam ? ROSE : GOLD, reach / radius)
        fx.rising(x, y - 48, 7, GOLD, 84)
        if (!slam) break
        // The leading corner of this diagonal meteor reaches the ground on
        // the actual impact tick, even if another fighter causes hit stop.
        fx.show('mslam', target.x, target.y, 838, 60, (img) => {
          if (h.motion !== 'slam') {
            img.setVisible(false)
            return
          }
          const t = h.progress * (HERO_MOTIONS.slam - 1)
          if (t < 6 || t > 24) {
            img.setVisible(false)
            return
          }
          const p = clamp((t - 6) / 18)
          const remaining = 1 - p * p
          const size = 238 + 165 * p
          img
            .setPosition(target.x - d * 505 * remaining, target.y - 15 - 510 * remaining)
            .setDisplaySize(size, size)
            .setAlpha(clamp(p * 4))
        })
          .setOrigin(d === 1 ? 0.93 : 0.07, 0.86)
          .setFlipX(d < 0)
        break
      }
      case 'rush':
        this.gate(x, y - 103, 132, 252, 19, 430)
        fx.light(x, y - 106, 331, CYAN, 12, 0.9)
        fx.sparks(x, y - 95, 15, -d, comet, 1.13)
        break
      case 'spin':
        this.seal(x, y, ASTRAL.spinRadius * 2, 43, VIOLET, ASTRAL.spinDepth / ASTRAL.spinRadius)
        // Keep a clear opening in the vortex for the caster's silhouette.
        fx.show('mspin', x, y - 103, 423, 59, (img, t, p) => {
          if (h.motion !== 'spin' && p < 0.58) {
            img.setVisible(false)
            return
          }
          const size = 486 * (0.32 + 0.68 * out(clamp(p * 4))) * (1 - 0.44 * clamp((p - 0.75) * 4))
          img
            .setPosition(h.x, h.y - h.z - 103)
            .setDisplaySize(size, size)
            .setRotation(t * 0.075 * d)
            .setAlpha(0.93 * clamp((1 - p) * 4))
        })
        break
      case 'ultimate':
        this.seal(x, e.y, 693, 75, GOLD)
        this.gate(x, y - 133, 428, 428, 43, 403)
        fx.light(x, y - 109, 698, ROSE, 37, 0.84, 400)
        fx.rising(x, y, 29, GOLD, 165)
        for (let i = 0; i < 12; i++) {
          const angle = (circle * i) / 12
          fx.show(
            'spark',
            x,
            y,
            821,
            20,
            (img, t, p) => {
              const a = angle + 0.047 * t * d,
                r = 212 * (1 - p) ** 2 + 23
              img
                .setPosition(x + r * Math.cos(a), y - 196 + r * Math.sin(a))
                .setDisplaySize(17 * (1 - p) + 6, 39)
                .setRotation(a)
                .setAlpha(Math.sin(p * Math.PI))
            },
            i % 4,
          )
            .setTint(i % 2 ? GOLD : VIOLET)
            .setBlendMode(ADD)
        }
        break
      case 'aerial':
      case 'wave':
      case 'slash1':
      case 'slash2':
      case 'slash3': {
        const palm = ASTRAL_MUZZLES[move]
        const great = move === 'wave' || move === 'slash3'
        const color = move === 'wave' ? CYAN : move === 'slash2' ? VIOLET : GOLD
        fx.show('spark', x, y, 863, great ? 14 : 9, (img, t, p) => {
          if (h.motion !== move) {
            img.setVisible(false)
            return
          }
          const size = (great ? 81 : 51) * Math.sin(p * Math.PI)
          const ratio = this.actors.bodyRatio
          img
            .setPosition(h.x + d * palm.x * ratio, h.y - h.z - palm.z / ratio)
            .setDisplaySize(size, size)
            .setAlpha(0.88)
            .setRotation(t * 0.15)
        })
          .setBlendMode(ADD)
          .setTint(color)
        if (move === 'wave') this.gate(x + d * palm.x, y - palm.z, 100, 195, 21, 752)
        break
      }
    }
  }

  strike(e: Strike, h: Hero) {
    const x = e.x,
      y = e.y - e.z,
      d = e.dir,
      fx = this.fx
    const target = e.focus
    switch (e.motion) {
      case 'aerial':
      case 'wave':
      case 'slash1':
      case 'slash2':
      case 'slash3': {
        if (!target) break
        const sx = target.x,
          sy = target.y - target.z
        const large = e.motion === 'wave',
          violet = e.motion === 'slash2'
        fx.light(sx, sy, large ? 231 : 102, large ? CYAN : violet ? VIOLET : GOLD, 11, 0.81)
        fx.sparks(sx, sy, large ? 18 : 5, d, large ? comet : violet ? nebula : embers, large ? 1.05 : 0.62)
        break
      }
      case 'rise': {
        if (!target) break
        const tx = target.x,
          ty = target.y
        fx.show('mrise', tx, ty, 834, 22, (img, _t, p) => {
          const k = out(clamp(p * 3.3))
          img.setDisplaySize(265 - 98 * p, 148 + 240 * k).setAlpha(clamp((1 - p) * 1.73))
        }).setOrigin(0.5, 0.92)
        fx.light(tx, ty - 81, 312, GOLD, 17, 0.87)
        fx.rising(tx, ty, 19, GOLD, 112)
        fx.shake(4.5)
        break
      }
      case 'rush':
        fx.show('mrush', x + 91 * d, y - 94, 794, 12, (img, t, p) => {
          img
            .setX(x + (91 + t * 4) * d)
            .setDisplaySize(427 + 84 * p, 152 - 80 * p)
            .setAlpha(clamp((1 - p) * 1.44))
        })
          .setOrigin(d === 1 ? 0.79 : 0.21, 0.5)
          .setFlipX(d < 0)
        fx.sparks(x + d * 110, y - 117, 7, d, comet)
        if (e.final) this.gate(x, y - 100, 111, 226, 17, 404)
        break
      case 'spin': {
        const odd = e.index % 2
        const sign = odd ? -1 : 1
        for (let i = 0; i < 2; i++) {
          // Two stars spiral inwards on opposite sides of the hero.
          fx.show(i ? 'mviolet' : 'mshot', x, y, 820, 16, (img, _t, p) => {
            const a = e.index * 1.2 + sign * p * 2.6 + Math.PI * i
            const r = 245 * (1 - p) + 44
            img
              .setPosition(x + r * Math.cos(a), y - 93 + r * 0.41 * Math.sin(a))
              .setDisplaySize(137 * (1 - p) + 48, 56)
              .setRotation(a + sign * 2.1)
              .setAlpha(1 - p * p)
          })
        }
        if (e.final) {
          fx.ring(x, e.y, ASTRAL.spinRadius, VIOLET, 20)
          fx.light(x, y - 107, 461, VIOLET, 19, 0.79, 407)
        }
        break
      }
      case 'slam':
        if (!target) break
        fx.blast(target.x, target.y, 452, 239)
        fx.sparks(target.x, target.y - 56, 24, d, embers, 1.54)
        fx.light(target.x, target.y - 49, 435, ROSE, 16, 0.89)
        fx.flash(0.087)
        break
      case 'ultimate':
        this.phoenix(e, h)
        break
    }
  }

  private phoenix(e: Strike, h: Hero) {
    const fx = this.fx,
      { x, y, dir: d } = e
    // Tie the centre of the phoenix to the attack timeline. The three
    // drawings share a shoulder pivot. The wings sweep independently of
    // forward travel and the final dive lands on the ninth strike.
    if (e.index === 0) {
      fx.show('multimate', x, y, 725, 128, (img) => {
        if (h.motion !== 'ultimate') {
          img.setVisible(false)
          return
        }
        const t = h.progress * (HERO_MOTIONS.ultimate - 1)
        const p = clamp((t - 17) / 48)
        const exit = clamp((t - 65) / 16)
        const high = Math.sin(p * Math.PI)
        const dx = -42 + 448 * out(p) + exit * 523
        const height = 154 + 201 * high + exit * 198 + 11 * Math.sin(t * 0.34)
        const size = 387 + 206 * out(p) + 84 * high + 119 * exit
        const key = wing[Math.floor(Math.max(0, t - 17) / 4) % wing.length]
        if (img.texture.key !== key) img.setTexture(key)
        img
          .setPosition(x + d * dx, y - height)
          .setOrigin(d === 1 ? 0.75 : 0.25, 0.5)
          .setFlipX(d < 0)
          .setDisplaySize(size, size * 0.75)
          .setRotation(d * (0.18 * (p - 0.5) - 0.35 * exit))
          .setAlpha(0.96 * clamp((t - 15) / 6) * (1 - exit))
      })
      fx.light(x + d * 145, y - 202, 494, GOLD, 32, 0.85, 429)
    }
    if (!e.final) {
      const i = e.index
      const tx = x + d * (124 + i * 63),
        ty = y - 90 - (i % 3) * 58
      fx.show(i % 3 ? 'mshot' : 'mbig', tx, ty, 830, 16, (img, _t, p) => {
        img
          .setPosition(tx + d * (221 * p - 92), ty - 141 * (1 - p) ** 2)
          .setDisplaySize(229, 99)
          .setRotation(d * (0.93 - p * 0.91))
          .setAlpha(0.91 * (1 - p * p))
      })
        .setOrigin(d === 1 ? 0.76 : 0.24, 0.5)
        .setFlipX(d < 0)
      fx.sparks(tx, ty, 7, d, embers, 1.15)
      return
    }
    const at = x + 341 * d
    fx.blast(at, y, 733, 284)
    fx.flash(0.18)
    fx.ring(at, y, 467, GOLD, 28)
    for (let i = 0; i < 3; i++) {
      const px = x + d * (103 + i * 225)
      fx.show(
        'mrise',
        px,
        y,
        851,
        22,
        (img, _t, p) => {
          img.setDisplaySize(318 - 120 * p, 195 + 191 * out(p)).setAlpha(0.83 * (1 - p * p))
        },
        i * 2,
      ).setOrigin(0.5, 0.92)
      fx.sparks(px, y - 83, 11, d, embers, 1.6)
    }
    fx.light(at, y - 132, 685, ROSE, 23, 0.88, 456)
    fx.shake(9)
  }

  reflux(e: Hit, h: Hero) {
    const fx = this.fx,
      x = e.x,
      y = e.y - e.z
    for (let i = 0; i < 5; i++) {
      const height = 65 + (i % 3) * 41
      fx.show(
        'spark',
        x,
        y,
        901,
        17,
        (img, _t, p) => {
          if (!h.hp) {
            img.setVisible(false)
            return
          }
          const r = 13 + 12 * Math.sin(p * Math.PI)
          img
            .setPosition(blend(x, h.x, p), blend(y, h.y - h.z - 125, p) - Math.sin(p * Math.PI) * height)
            .setRotation(i + p * 4)
            .setDisplaySize(r, r)
            .setAlpha(clamp(4 * (1 - p)))
        },
        i * 1.5,
      )
        .setTint(i % 2 ? VIOLET : GOLD)
        .setBlendMode(ADD)
    }
    fx.light(h.x, h.y - h.z - 126, 212, GOLD, 19, 0.77)
    fx.ring(h.x, h.y, 104, VIOLET, 18)
  }
}
