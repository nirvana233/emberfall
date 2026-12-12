// Usage: node tools/icons/thunder-vfx.mjs path/to/thundericons
import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const source = process.argv[2]
if (!source) throw new Error('Expected the directory containing kinetic.png, elemental.png and lion.png')
const target = fileURLToPath(new URL('../../public/art/vfx/', import.meta.url))
await mkdir(target, { recursive: true })

const frames = [
  // output, source, x, y, width, height, target width, target height
  ['tpunch', 'kinetic', 4, 0, 616, 564, 384, 352],
  ['tkick', 'kinetic', 656, 0, 576, 568, 448, 448],
  ['trise', 'kinetic', 54, 563, 516, 688, 384, 512],
  ['tspin', 'kinetic', 603, 569, 650, 650, 512, 512],
  ['trush', 'elemental', 0, 53, 748, 374, 448, 224],
  ['twave', 'elemental', 768, 48, 768, 384, 576, 288],
  ['tslam', 'elemental', 4, 473, 760, 494, 640, 416],
  ['tbolt', 'elemental', 768, 592, 768, 288, 384, 144],
  ['tultimate', 'lion', 0, 0, 1312, 1199, 640, 608],
]

for (const [name, sheet, left, top, width, height, outW, outH] of frames) {
  const pixels = await sharp(join(source, sheet + '.png'))
    .extract({ left, top, width, height })
    .ensureAlpha()
    .raw()
    .toBuffer()
  // The lion has genuine alpha, including opaque darks that keep the face legible.
  // For the other FX retain the RGB intensity after premultiplication by Phaser.
  if (sheet !== 'lion') {
    for (let i = 0; i < pixels.length; i += 4) {
      const peak = Math.max(pixels[i], pixels[i + 1], pixels[i + 2])
      if (peak < 8) {
        pixels.fill(0, i, i + 4)
        continue
      }
      for (let c = 0; c < 3; c++) pixels[i + c] = Math.round((255 * pixels[i + c]) / peak)
      pixels[i + 3] = peak
    }
  }
  await sharp(pixels, { raw: { width, height, channels: 4 } })
    .resize(outW, outH, { fit: 'contain', background: '#00000000', kernel: 'lanczos3' })
    .webp({ quality: 92, alphaQuality: 94, effort: 6, smartSubsample: true })
    .toFile(join(target, name + '.webp'))
}
