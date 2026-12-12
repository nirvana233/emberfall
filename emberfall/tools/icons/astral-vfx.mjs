// Usage: node tools/icons/astral-vfx.mjs ../artwork/astralicons
import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const source = process.argv[2]
if (!source) throw new Error('Supply the astralicons directory containing the five VFX sheets')
const target = fileURLToPath(new URL('../../public/art/vfx/', import.meta.url))
await mkdir(target, { recursive: true })

// [key, left, top, width, height, WebP width, WebP height, first visible row, row limit].
// The phoenix source rows have different silhouettes. Keep a single 4:3 canvas,
// align the eyes within one pixel and fix the shoulder pivot at (.75,.50).
const sheets = {
  bolts: [
    1536,
    1024,
    [
      ['mshot', 0, 108, 768, 288, 288, 108],
      ['mviolet', 768, 108, 768, 288, 288, 108],
      ['mbig', 0, 522, 768, 360, 384, 180],
      ['mwave', 768, 533, 768, 336, 576, 252],
    ],
  ],
  circles: [
    1774,
    887,
    [
      ['mspin', 20, 14, 846, 846, 512, 512],
      ['mcircle', 907, 4, 846, 846, 512, 512],
    ],
  ],
  fire: [
    1536,
    1024,
    [
      ['mrise', 0, 0, 640, 1024, 360, 576],
      ['mslam', 512, 0, 1024, 1024, 512, 512],
    ],
  ],
  streak: [2172, 724, [['mrush', 0, 0, 2172, 724, 672, 224]]],
  phoenix: [
    1024,
    1536,
    [
      ['multimate', 0, -20, 1024, 768, 768, 576, 0, 570],
      ['multimate2', -1, 397, 1024, 768, 768, 576, 570, 960],
      ['multimate3', -1, 789, 1024, 768, 768, 576, 960, 1536],
    ],
  ],
}

for (const [sheet, [w, h, frames]] of Object.entries(sheets)) {
  const { data, info } = await sharp(join(source, sheet + '.png'))
    .raw()
    .toBuffer({ resolveWithObject: true })
  if (info.width !== w || info.height !== h || info.channels !== 3)
    throw new Error('Check source file ' + sheet)
  for (const [key, left, top, width, height, outW, outH, yMin = 0, yMax = h] of frames) {
    const pixels = Buffer.alloc(width * height * 4)
    for (let y = Math.max(top, yMin); y < Math.min(top + height, yMax); y++) {
      for (let x = Math.max(0, left); x < Math.min(left + width, w); x++) {
        // A diagonal gap separates the tip of the falling meteor from the fire column.
        if (sheet === 'fire' && x < 505 + y * 0.18 !== (key === 'mrise')) continue
        const i = (y * w + x) * 3,
          j = ((y - top) * width + x - left) * 4
        const r = data[i],
          g = data[i + 1],
          b = data[i + 2]
        let alpha = Math.max(r, g, b)
        // Retain the shadowed stone between molten fissures in NORMAL mode.
        if (key === 'mslam') {
          const core = Math.min(1, (153 - Math.hypot(x - 1305, y - 736)) / 26)
          alpha = Math.max(alpha, Math.round(255 * core))
        }
        if (alpha < 8) continue
        // Straight RGBA. Phaser premultiplication restores the original emissive RGB.
        pixels[j] = Math.round((r * 255) / alpha)
        pixels[j + 1] = Math.round((g * 255) / alpha)
        pixels[j + 2] = Math.round((b * 255) / alpha)
        pixels[j + 3] = alpha
      }
    }
    await sharp(pixels, { raw: { width, height, channels: 4 } })
      .resize(outW, outH, { kernel: 'lanczos3' })
      .webp({ quality: 92, alphaQuality: 94, effort: 6, smartSubsample: true })
      .toFile(join(target, key + '.webp'))
  }
}
