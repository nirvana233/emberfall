// Usage: node tools/icons/frost-vfx.mjs path/to/frosticons
// The flake particle is packed from the UI sheet by frost-icons.mjs.
import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const source = process.argv[2]
if (!source) throw new Error('Expected the directory containing moon.png, ice.png and shard.png')
const target = fileURLToPath(new URL('../../public/art/vfx/', import.meta.url))
await mkdir(target, { recursive: true })

const frames = [
  // output, source, x, y, width, height, target width, target height.
  ['frostslash', 'moon', 24, 0, 600, 600, 512, 512],
  ['fwave', 'moon', 656, 0, 598, 598, 448, 448],
  ['fspin', 'moon', 0, 608, 608, 608, 512, 512],
  ['fcross', 'moon', 631, 580, 620, 620, 512, 512],
  ['frush', 'ice', 0, 69, 1254, 428, 576, 256],
  ['fslam', 'ice', 0, 438, 1254, 752, 640, 384],
  ['shard', 'shard', 114, 0, 480, 2172, 96, 384],
]

for (const [name, sheet, left, top, width, height, outW, outH] of frames) {
  const pixels = await sharp(join(source, sheet + '.png'))
    .extract({ left, top, width, height })
    .ensureAlpha()
    .raw()
    .toBuffer()
  // The falling icicle is a true alpha sprite. Convert the black-backed emissive art
  // to straight RGBA so that ADD mode preserves the artist's intended RGB intensity.
  if (name !== 'shard') {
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
