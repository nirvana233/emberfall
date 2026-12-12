// Usage: node tools/icons/frost-icons.mjs path/to/frosticons
// Input artwork: skills.png (3×2), gear.png (2×2), utility.png (3×2 transparent).
import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const source = process.argv[2]
if (!source) throw new Error('Expected a directory containing the three source sheets')
const target = fileURLToPath(new URL('../../public/art/', import.meta.url))
await Promise.all(['icons', 'vfx'].map((dir) => mkdir(join(target, dir), { recursive: true })))

const sheets = {
  skills: ['irise', 'irush', 'ispin', 'islam', 'iwave', 'iultimate'],
  gear: ['weapon4', 'armor4', 'boots4', 'charm4'],
  utility: ['party', 'frostgem', 'star', 'helm', 'crystal', 'flake'],
}

for (const [sheet, entries] of Object.entries(sheets)) {
  const file = join(source, sheet + '.png')
  const { width, height, hasAlpha } = await sharp(file).metadata()
  const side = height / 2
  const cols = entries.length / 2
  const cutout = sheet === 'utility'
  if (width !== cols * side || side % 1 !== 0 || (cutout && !hasAlpha)) {
    throw new Error('Invalid dimensions or alpha for ' + file)
  }
  const matte = cutout && (await sharp(file).extractChannel('alpha').raw().toBuffer())
  await Promise.all(
    entries.map(async (name, index) => {
      const x = (index % cols) * side
      const y = Math.floor(index / cols) * side
      // Inset the full-bleed square illustrations slightly to exclude neighboring cells.
      let rect = { left: x + 2, top: y + 2, width: side - 4, height: side - 4 }
      if (matte) {
        // Normalize the transparent cutouts' visual weight and keep a small safe gutter.
        let left = width,
          top = height,
          right = 0,
          bottom = 0
        for (let row = y; row < y + side; row++) {
          for (let col = x; col < x + side; col++) {
            if (matte[row * width + col] < 32) continue
            left = Math.min(col, left)
            right = Math.max(col, right)
            top = Math.min(row, top)
            bottom = Math.max(row, bottom)
          }
        }
        if (left < x + 2 || right >= x + side - 2 || top < y + 2 || bottom >= y + side - 2) {
          throw new Error('Check for cropped alpha in ' + name)
        }
        rect = { left: left - 2, top: top - 2, width: right - left + 5, height: bottom - top + 5 }
      }
      const size = cutout ? 244 : 256
      const background = '#00000000'
      const frame = sharp(file)
        .extract(rect)
        .resize(size, size, { fit: 'contain', background, kernel: 'lanczos3' })
      if (cutout) frame.extend({ left: 6, top: 6, right: 6, bottom: 6, background })
      await frame
        .webp({ quality: 96, effort: 6, smartSubsample: true })
        .toFile(join(target, name === 'flake' ? 'vfx' : 'icons', name + '.webp'))
    }),
  )
}
