/**
 * From the project root, node tools/astral/panels.mjs <original art directory>
 * produces the three panels used in the HUD, roster and ultimate attack.
 */
import sharp from 'sharp'
import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'

const source = process.argv[2]
if (!source) throw Error('Pass the path to the original portrait, cut-in and victory PNGs.')
const target = 'public/art/astral'
await mkdir(target, { recursive: true })

for (const [key, width, height, quality] of [
  ['portrait', 384, 384, 93],
  ['cutin', 1800, 600, 87],
  ['victory', 800, 1200, 92],
]) {
  let img = sharp(join(source, key + '.png'))
  if (key === 'victory') {
    // Remove residual alpha in the fully transparent area of the illustration.
    const { data, info: raw } = await img.ensureAlpha().raw().toBuffer({ resolveWithObject: true })
    for (let i = 3; i < data.length; i += 4) {
      data[i] = Math.min(255, Math.max(0, Math.round((data[i] - 32) * 1.28)))
      if (data[i] === 0) data.fill(0, i - 3, i)
    }
    const background = '#00000000'
    img = sharp(data, { raw })
      .resize(width - 6, height - 6, { fit: 'contain', background })
      .extend({ left: 3, right: 3, top: 3, bottom: 3, background })
  } else {
    img = img.removeAlpha().resize(width, height)
  }
  const info = await img
    .webp({ quality, alphaQuality: 100, smartSubsample: true, effort: 6 })
    .toFile(join(target, key + '.webp'))
  console.log(key + ' ' + info.width + '×' + info.height + ', ' + info.size + ' bytes')
}
