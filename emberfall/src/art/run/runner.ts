import Phaser from 'phaser'
import type { Hero, HeroStyle } from '../../combat'
import { Gait } from './gait'
import { DENSITY, fullStride, skeleton } from './kinematics'
import type { Joint, Rig } from './rig'
import { pack } from './sheet'
import { wind } from './wind'
import { frost } from './frost'
import { thunder } from './thunder'
import { astral } from './astral'

const rigs: Record<HeroStyle, Rig> = { wind, frost, thunder, astral }
type Image = Phaser.GameObjects.Image

// Rasterize each mask just once, on load. During play the pieces are batched
// like ordinary sprites, with no per-frame readback or texture upload.
function prepare(scene: Phaser.Scene, key: string, atlas: string, joints: Joint[]) {
  if (scene.textures.exists(key)) return
  const source = scene.textures.get(atlas)
  const image = source.getSourceImage() as HTMLImageElement
  const sheet = pack(joints)
  const texture = scene.textures.createCanvas(key, sheet.width, sheet.height)!
  const ctx = texture.getContext()
  for (const { cut, far, x, y, left, top, width, height, index } of sheet.cells) {
    const f = source.get(cut.frame)
    ctx.save()
    ctx.translate(x - left, y - top)
    ctx.clip(new Path2D(cut.clip))
    ctx.drawImage(image, f.cutX, f.cutY, f.cutWidth, f.cutHeight, 0, 0, f.cutWidth, f.cutHeight)
    if (far) {
      ctx.globalCompositeOperation = 'source-atop'
      ctx.fillStyle = 'rgba(12,13,27,.25)'
      ctx.fillRect(left, top, width, height)
    }
    ctx.restore()
    const frame = texture.add(String(index), 0, x, y, width, height)!
    frame.customPivot = true
    frame.pivotX = (cut.pivot[0] - left) / width
    frame.pivotY = (cut.pivot[1] - top) / height
  }
  texture.refresh()
}

/** One articulated character, with the same depth and reflection as its
 * combat sprite. All fighters of one class share the same texture. */
export class Runner {
  readonly gait: Gait
  private rig: Rig
  private body: Phaser.GameObjects.Container
  private pieces: Image[]
  private flashes?: Image[]
  hand?: { x: number; y: number }
  constructor(
    private scene: Phaser.Scene,
    h: Hero,
    tick: number,
  ) {
    this.rig = rigs[h.style]
    this.gait = new Gait(h, tick, this.rig)
    const atlas = h.style === 'wind' ? 'hero' : h.style
    const key = 'stride-' + atlas
    const rest = skeleton(this.rig, fullStride(0))
    prepare(scene, key, atlas, rest)
    this.body = scene.add.container().setVisible(false)
    this.pieces = rest.map((_, i) => {
      const img = new Phaser.GameObjects.Image(scene, 0, 0, key, String(i))
      this.body.add(img)
      return img
    })
  }

  hide() {
    this.body.setVisible(false)
    this.hand = undefined
  }

  show(h: Hero, depth: number, ratio: number, flash: Image) {
    this.body
      .setVisible(true)
      .setDepth(depth)
      .setPosition(h.x, h.y)
      .setScale((this.gait.facing * ratio) / DENSITY, 1 / (DENSITY * ratio))
    if (flash.visible && !this.flashes) {
      this.flashes = this.pieces.map((piece) => {
        const img = new Phaser.GameObjects.Image(this.scene, 0, 0, piece.texture, piece.frame.name)
          .setOrigin(piece.originX, piece.originY)
          .setBlendMode(Phaser.BlendModes.ADD)
        this.body.add(img)
        return img
      })
    }
    const pose = skeleton(this.rig, this.gait)
    for (const [i, j] of pose.entries()) {
      const piece = this.pieces[i]
      piece.setPosition(j.x, j.y).setRotation(j.angle).setScale(j.scale)
      const fx = this.flashes?.[i]
      fx?.setVisible(flash.visible)
      if (fx && flash.visible) {
        fx.setPosition(j.x, j.y)
          .setRotation(j.angle)
          .setScale(j.scale)
          .setAlpha(flash.alpha)
          .setTintFill(flash.tintTopLeft)
      }
      if (j.cut.glove && !('behind' in j.cut && j.cut.behind)) {
        const dx = j.cut.glove[0] - j.cut.pivot[0],
          dy = j.cut.glove[1] - j.cut.pivot[1]
        const c = Math.cos(j.angle),
          s = Math.sin(j.angle)
        this.hand = {
          x: h.x + (j.x + c * dx - s * dy) * this.body.scaleX,
          y: h.y + (j.y + s * dx + c * dy) * this.body.scaleY,
        }
      }
    }
    flash.setVisible(false)
  }

  destroy() {
    this.body.destroy()
  }
}
