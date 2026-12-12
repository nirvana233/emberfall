// Split an original 3×2 or 3×3 sheet into the game's 256 px action, equipment or utility sprites.
// Usage: node tools/icons/pack.mjs group file.png
import { fileURLToPath } from 'node:url'
import { mkdir } from 'node:fs/promises'
import sharp from 'sharp'

const groups = {
  skills: ['rise', 'rush', 'spin', 'slam', 'wave', 'ultimate'],
  support: ['hp', 'mp', 'coin', 'attack', 'dash', 'jump'],
  worn: ['armor1', 'armor2', 'armor3', 'boots1', 'boots2', 'boots3'],
  relics: ['weapon1', 'weapon2', 'weapon3', 'charm1', 'charm2', 'charm3'],
  utility: ['bag', 'skills', 'map', 'quest', 'shop', 'forge', 'gold', 'chest', 'trophy'],
}

const [, , group, sheet] = process.argv
if (!Object.hasOwn(groups, group) || !sheet) {
  throw new Error('Usage: node tools/icons/pack.mjs <skills|support|worn|relics|utility> <sheet.png>')
}
const output = fileURLToPath(new URL('../../public/art/icons/', import.meta.url))
await mkdir(output, { recursive: true })
const { width, height, hasAlpha } = await sharp(sheet).metadata()
const transparent = group === 'utility'
if (transparent) {
  if (!hasAlpha || width !== height) throw new Error('Requires a square nine-cell sheet with transparency.')
} else if (width !== 1536 || height !== 1024) {
  throw new Error('Requires a 1536 × 1024, six-cell source sheet.')
}

// Transparent icons are not always centered in their cells. Compute the visible content bounds
// independently so that all icons have a similar visual weight at tiny HUD sizes.
const alpha = transparent && (await sharp(sheet).extractChannel('alpha').raw().toBuffer())
function spriteBounds(index) {
  const size = width / 3
  const x = Math.round((index % 3) * size)
  const y = Math.round(Math.floor(index / 3) * size)
  if (!alpha) return { left: x + 2, top: y + 2, width: size - 4, height: size - 4 }
  // This cutout sheet has vertically offset rows. Use the center of each clear inter-row gap,
  // otherwise the trophy's sparkle and the bottom of the stall appear on adjacent sprites.
  const rows = [0, Math.round(height * 0.32), Math.round(height * 0.64), height]
  const band = Math.floor(index / 3)
  let left = width,
    right = 0,
    top = height,
    bottom = 0
  for (let row = rows[band]; row < rows[band + 1]; row++) {
    for (let col = x; col < Math.min(Math.round(x + size), width); col++) {
      if (alpha[row * width + col] < 12) continue
      left = Math.min(left, col)
      right = Math.max(right, col)
      top = Math.min(top, row)
      bottom = Math.max(bottom, row)
    }
  }
  if (right <= left || bottom <= top) throw new Error('Empty utility icon at index ' + index)
  return { left: left - 2, top: top - 2, width: right - left + 5, height: bottom - top + 5 }
}
const inset = transparent ? 6 : 0
const tile = 256 - 2 * inset
const clear = '#00000000'
await Promise.all(
  groups[group].map(async (name, index) => {
    const source = sharp(sheet)
      .extract(spriteBounds(index))
      .resize(tile, tile, { fit: 'contain', background: clear, kernel: 'lanczos3' })
    if (inset) {
      source.extend({ top: inset, bottom: inset, left: inset, right: inset, background: clear })
    }
    await source.webp({ quality: 96, effort: 6, smartSubsample: true }).toFile(output + name + '.webp')
  }),
)
