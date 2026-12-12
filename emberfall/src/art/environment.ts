import Phaser from 'phaser'
import { EXIT_X, EXIT_Y, STAGE_H, WIDTH, type Place } from '../game/content'
import type { Session } from '../game/session'
import { clamp, rng } from '../util/math'

type Image = Phaser.GameObjects.Image
const ADD = Phaser.BlendModes.ADD
const floorY = 471
const floorIn: Record<Place, number> = {
  vale: 552,
  grove: 551,
  dusk: 558,
  moon: 551,
  altar: 558,
  haven: 551,
  beach: 568,
  coral: 551,
  ruins: 562,
  harbor: 564,
  palace: 565,
  terrace: 554,
  orrery: 567,
  zenith: 549,
  arena: 554,
}
export const residents = [
  { key: 'smith', x: 474, y: 528, scale: 0.525, frames: [78, 91, 112, 119], label: '铁匠 · 奥林' },
  { key: 'merchant', x: 1586, y: 538, scale: 0.5625, frames: [66, 80, 100, 115], label: '药剂师 · 芙娜' },
]

/** The foreground follows world coordinates. The far bank scrolls slowly behind it. */
export class Scenery {
  private far: Image
  private ground: Image
  private light: Image
  private accents: Phaser.GameObjects.Graphics
  private gate: Image
  private gateLight: Image
  private leaves: { img: Image; speed: number; offset: number; amount: number; swirl: number }[] = []
  private dust: { img: Image; speed: number; offset: number; amount: number; x: number; y: number }[] = []
  private citizens: { npc: Image; shade: Image }[] = []
  private backdropWidth = 0
  private area: Place = 'vale'
  private alt = false
  constructor(
    private scene: Phaser.Scene,
    private session: Session,
  ) {
    this.far = scene.add.image(0, 0, session.place.id).setOrigin(0).setScrollFactor(0).setDepth(-400)
    this.ground = scene.add.image(0, 0, session.place.id).setOrigin(0).setDepth(-390)
    this.accents = scene.add.graphics().setScrollFactor(0).setDepth(-380)
    this.light = scene.add.image(0, 0, 'corona').setScrollFactor(0).setDepth(-370).setBlendMode(ADD)
    const random = rng(1728)
    for (let i = 0; i < 25; i++) {
      const img = scene.add.image(0, 0, 'leaf0')
      img.setDepth(i > 18 ? 1250 : -240).setScrollFactor(i > 18 ? 1.15 : 0.6)
      this.leaves.push({
        img,
        speed: 0.55 + random() * 0.95,
        offset: random() * 1200,
        amount: random(),
        swirl: random() * Math.PI * 2,
      })
    }
    for (let i = 0; i < 58; i++) {
      const img = scene.add
        .image(0, 0, i % 5 === 0 ? 'spark' : 'hot')
        .setDepth(i > 40 ? 1150 : -260)
        .setBlendMode(ADD)
      this.dust.push({
        img,
        speed: 0.47 + random() * 0.95,
        offset: random() * 800,
        amount: random(),
        x: random() * 2110,
        y: random() * 810,
      })
    }
    this.gateLight = scene.add
      .image(EXIT_X, EXIT_Y - 108, 'corona')
      .setDepth(2)
      .setBlendMode(ADD)
      .setTint(0x68e9ff)
    this.gate = scene.add.image(EXIT_X, EXIT_Y - 113, 'portal').setDepth(3)
    this.citizens = residents.map((r) => ({
      npc: scene.add.image(r.x, r.y, r.key, 0).setDepth(r.y).setOrigin(0.5, 0.9375).setScale(r.scale),
      shade: scene.add
        .image(r.x + (r.key === 'smith' ? 16 : 0), r.y, 'shade')
        .setDepth(1)
        .setDisplaySize(r.key === 'smith' ? 152 : 99, 24)
        .setAlpha(0.72),
    }))
    this.enter()
  }
  enter() {
    this.area = this.session.place.id
    this.alt = [
      'moon',
      'altar',
      'beach',
      'coral',
      'ruins',
      'harbor',
      'palace',
      'terrace',
      'orrery',
      'zenith',
    ].includes(this.area)
    const texture = this.scene.textures.get(this.area)
    const src = texture.getSourceImage() as HTMLImageElement
    const y = Math.round((floorIn[this.area] * src.height) / 887)
    if (!texture.has('back')) {
      texture.add('back', 0, 0, 0, src.width, y + 2)
      texture.add('path', 0, 0, y, src.width, src.height - y)
    }
    this.far.setTexture(this.area, 'back')
    this.ground
      .setTexture(this.area, 'path')
      .setPosition(-12, floorY)
      .setDisplaySize(WIDTH + 24, STAGE_H - floorY + 15)
    this.resize()
    this.leaves.forEach(({ img }, i) => {
      const green = this.area === 'grove' || this.area === 'haven'
      img.setVisible(!this.alt).setTexture('leaf' + (green && i % 4 !== 0 ? 3 : i % 3))
    })
    this.dust.forEach(({ img }, i) =>
      img.setTint(
        this.area === 'altar'
          ? i % 2 === 0
            ? 0xff390b
            : 0xff9737
          : ['harbor', 'palace', 'coral'].includes(this.area)
            ? 0xbaf8ff
            : this.area === 'moon'
              ? 0x88cfff
              : 0xffeb97,
      ),
    )
    this.citizens.forEach((c) => {
      c.npc.setVisible(this.session.town)
      c.shade.setVisible(this.session.town)
    })
  }
  resize() {
    const vw = this.scene.scale.width
    this.backdropWidth = vw + (WIDTH - vw) * (this.session.town ? 1 : 0.25)
    this.far.setDisplaySize(this.backdropWidth + 28, floorY + 12)
  }
  update(scrollX: number, t: number) {
    const w = this.scene.scale.width
    const left = -14 - (scrollX * (this.backdropWidth - w)) / (WIDTH - w)
    this.far.setPosition(Math.round(left), -11)
    const g = this.accents.clear(),
      mulX = (this.backdropWidth + 28) / 1774,
      mulY = (floorY + 12) / (floorIn[this.area] + 2)
    const X = (x: number) => left + x * mulX,
      Y = (y: number) => -11 + y * mulY
    this.light.setVisible(true)
    const l = this.light
    switch (this.area) {
      case 'vale': {
        // Water glints and a fine spray behind the low curb.
        l.setTint(0xc2f3ff)
          .setDisplaySize(720, 176)
          .setAlpha(0.18 + 0.035 * Math.cos(t * 0.027))
          .setPosition(X(833), 411)
        const falls = [
          [568, 383, 79, 112],
          [805, 286, 94, 49],
          [1190, 392, 66, 94],
          [1340, 362, 113, 103],
          [760, 447, 68, 56],
        ]
        g.fillStyle(0xf4ffff, 0.34)
        for (const [a, b, ww, hh] of falls) {
          for (let j = 0; j < 15; j++) {
            const f = (j * 0.298 + (t * 1.15 * (1 + (j % 4) * 0.25)) / hh) % 1
            g.fillRect(
              X(a + ((j * 0.419) % 1) * ww - ww * 0.29 * f * f),
              Y(b + f * hh),
              1 + (j % 2),
              1 + 7 * f,
            )
          }
        }
        break
      }
      case 'beach':
      case 'ruins': {
        const sunny = this.area === 'beach'
        l.setDisplaySize(460, 350)
          .setPosition(sunny ? X(917) : X(1365), sunny ? Y(435) : Y(196))
          .setTint(sunny ? 0x7dcdff : 0xff9742)
          .setAlpha(0.19 + 0.04 * Math.sin(t * 0.025))
        for (let j = 0; j < 39; j++) {
          const phase = (t * 0.025 + j * 0.543) % 1
          const x = X(sunny ? 446 + ((j * 79) % 899) : 990 + ((j * 83) % 622))
          const y = Y((sunny ? 417 : 475) + ((j * 37) % (sunny ? 119 : 51)) - phase * 7)
          g.fillStyle(0xfff7d5, 0.84 * Math.sin(phase * Math.PI)).fillRect(x, y, 4 + (j % 4) * 2, 2)
        }
        break
      }
      case 'coral': {
        l.setDisplaySize(440, 380)
          .setPosition(X(1376), Y(207))
          .setTint(0xffdea4)
          .setAlpha(0.25 + 0.07 * Math.sin(t * 0.03))
        for (let j = 0; j < 22; j++) {
          const f = (t * 0.0019 + j * 0.543) % 1
          const x = X(((j * 311) % 1700) + Math.sin(f * 34) * 11)
          const y = Y(532 - 550 * f)
          g.lineStyle(1.5, 0xc7fcff, 0.62 * Math.sin(f * Math.PI)).strokeCircle(x, y, 2 + (j % 4))
        }
        break
      }
      case 'harbor':
      case 'palace': {
        const port = this.area === 'harbor'
        l.setDisplaySize(633, 335)
          .setPosition(X(port ? 881 : 887), Y(port ? 134 : 151))
          .setTint(port ? 0x5bffb9 : 0x52b7ff)
          .setAlpha(0.12 + 0.05 * Math.sin(t * 0.023))
        for (let j = 0; j < 55; j++) {
          const f = (t * 0.0023 * (0.8 + (j % 3) * 0.29) + j * 0.643) % 1
          g.fillStyle(0xe6fdff, 0.8 * Math.sin(Math.PI * f)).fillRect(
            X((j * 281 + 157 * f) % 1774),
            f * 680,
            1 + (j % 3),
            2 + (j % 3),
          )
        }
        break
      }
      case 'terrace': {
        l.setDisplaySize(290, 290)
          .setPosition(X(451), Y(131))
          .setTint(0xffe399)
          .setAlpha(0.43 + 0.14 * Math.sin(t * 0.021))
        for (const [x, y] of [
          [1374, 55],
          [1112, 450],
          [1293, 386],
          [1454, 370],
        ]) {
          if (y === 55) {
            const a = 4 + 3 * Math.sin(t * 0.072)
            g.fillStyle(0xffffdf, 0.94)
              .fillRect(X(x) - a, Y(y) - 1, 2 * a, 2)
              .fillRect(X(x) - 1, Y(y) - a, 2, 2 * a)
          } else
            for (let j = 0; j < 12; j++) {
              const w = (t * 1.46 + j * 8.29) % 88
              g.fillStyle(0xe9ffff, 0.45 * Math.sin((w / 88) * Math.PI)).fillRect(
                X(x + j * 1.13),
                Y(y + w),
                1,
                (j % 3) + 6,
              )
            }
        }
        break
      }
      case 'orrery': {
        const x = X(892),
          y = Y(231)
        l.setDisplaySize(294, 278)
          .setPosition(x, y)
          .setTint(0xffb943)
          .setAlpha(0.37 + 0.11 * Math.sin(t * 0.036))
        for (let j = 0; j < 12; j++) {
          const a = t * 0.009 + (j * Math.PI) / 6
          g.fillStyle(0xffdf75, 0.7).fillCircle(
            x + Math.cos(a) * 91 * mulX,
            y + Math.sin(a) * 91 * mulY,
            j % 3 === 0 ? 3 : 1.5,
          )
        }
        break
      }
      case 'arena': {
        l.setDisplaySize(510, 408)
          .setPosition(X(887), Y(181))
          .setTint(0xffd27e)
          .setAlpha(0.17 + 0.045 * Math.cos(t * 0.024))
        for (const origin of [141, 1632])
          for (let j = 0; j < 16; j++) {
            const f = (t * 0.009 * (0.55 + (j % 4) * 0.16) + j * 0.1945) % 1
            const x = X(origin + ((j * 49) % 65) - 32 + f * 18 * Math.sin(f * 7 + j)),
              y = Y(421 - f * 95)
            g.fillStyle(j % 2 ? 0xffed84 : 0xff8b46, 0.85 * Math.sin(f * Math.PI)).fillEllipse(
              x,
              y,
              2 + (j % 3),
              2 + (j % 4),
            )
          }
        break
      }
      case 'zenith': {
        l.setDisplaySize(552, 451)
          .setPosition(X(901), Y(241))
          .setTint(0xd082ff)
          .setAlpha(0.18 + 0.065 * Math.sin(t * 0.033))
        for (let j = 0; j < 7; j++) {
          const a = (t * 0.0036 * (0.8 + 0.145 * (j % 3)) + j * 0.423) % 1
          const x = X(164 + j * 253 - a * 315),
            y = Y(-20 + 407 * a)
          g.lineStyle(1.3 + (j % 2), 0xffe8fa, Math.sin(a * Math.PI) * 0.66).lineBetween(x, y, x + 67, y - 74)
          g.fillStyle(0xffefff, Math.sin(a * Math.PI) * 0.78).fillCircle(x, y, 2.4)
        }
        break
      }
      case 'grove':
        l.setDisplaySize(630, 490)
          .setPosition(X(960), Y(160))
          .setTint(0xffdb74)
          .setAlpha(0.13 + 0.04 * Math.sin(t * 0.012))
        break
      case 'dusk':
        l.setDisplaySize(640, 460)
          .setPosition(X(1113), Y(250))
          .setTint(0xffad62)
          .setAlpha(0.28 + 0.04 * Math.sin(t * 0.029))
        break
      case 'moon':
        l.setDisplaySize(440, 450)
          .setPosition(X(736), Y(125))
          .setTint(0x93ccff)
          .setAlpha(0.22 + 0.05 * Math.sin(t * 0.019))
        break
      case 'altar':
        l.setDisplaySize(530, 430)
          .setPosition(X(887), Y(260))
          .setTint(0xff3a16)
          .setAlpha(0.13 + 0.07 * Math.sin(t * 0.026))
        break
      case 'haven':
        l.setDisplaySize(140, 150)
          .setPosition(X(247), Y(417))
          .setTint(0xff9835)
          .setAlpha(0.41 + 0.15 * Math.sin(t * 0.14) + 0.07 * Math.cos(t * 0.43))
        this.citizens.forEach((c, i) => {
          const cut = residents[i].frames,
            time = t % cut[3]
          c.npc.setFrame(cut.findIndex((threshold) => time < threshold))
        })
    }
    if (!this.alt)
      this.leaves.forEach(({ img, speed, offset, amount, swirl }, i) => {
        const u = offset + t * speed,
          a = u * 0.04 + swirl,
          size = (i > 18 ? 1.05 : 0.45) + amount * 0.61
        const yy = ((u * 0.78 + swirl * 44) % 886) - 40
        img
          .setPosition(
            ((u * 1.22 + swirl * 467 + 28 * Math.sin(a * 0.34)) % 2340) - 80,
            yy + 14 * Math.sin(a * 0.44),
          )
          .setScale(size * (0.24 + Math.abs(Math.cos(a)) * 0.76), size)
          .setRotation(Math.sin(a * 0.38) * 2 + swirl)
          .setAlpha((i > 18 ? 0.91 : 0.78) * clamp((760 - yy) / 134))
      })
    this.dust.forEach(({ img, offset, speed, amount, x, y }, i) => {
      const u = offset + t * speed,
        ember = this.area === 'altar'
      const h = (y + u * (ember ? 1.56 : 0.46)) % 795
      const size = (i % 5 === 0 ? 6 : 2) + amount * 4
      img
        .setPosition(x + 24 * Math.sin(u * 0.017), 784 - h)
        .setDisplaySize(size, ember ? size * 1.65 : size)
        .setAlpha((0.45 + 0.42 * Math.sin(u * 0.06)) * clamp(h / 95) * clamp((795 - h) / 90))
    })
    const opened = this.session.phase === 'clear'
    this.gate.setVisible(opened)
    this.gateLight.setVisible(opened)
    if (opened) {
      const pulse = Math.sin(t * 0.052)
      this.gate.setDisplaySize(227, 257).setY(EXIT_Y - 112 + 5 * pulse)
      this.gateLight.setDisplaySize(330, 353).setAlpha(0.75 + 0.23 * pulse)
    }
  }
}
