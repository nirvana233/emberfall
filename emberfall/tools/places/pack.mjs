/**
 * Run from the game root:
 *   node tools/places/pack.mjs ../artwork/places
 * Source files are the original PNG paintings and 2×2 NPC animation sheets.
 */
import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import sharp from 'sharp'

const source = process.argv[2]
if (!source) throw new Error('Usage: node tools/places/pack.mjs <original PNG folder>')
const output = 'public/art/places'
await mkdir(output, { recursive: true })

const places = [
  'vale',
  'grove',
  'dusk',
  'moon',
  'altar',
  'haven',
  'atlas',
  'beach',
  'coral',
  'ruins',
  'harbor',
  'palace',
  'ocean',
  'terrace',
  'orrery',
  'zenith',
  'arena',
]
const quality96 = new Set(['terrace', 'orrery', 'zenith', 'arena'])
const residents = {
  smith: { x: 248, y: 601, scale: 0.507 },
  merchant: { x: 285, y: 612, scale: 0.56 },
}

async function save(name, image, encoding) {
  const { width, height, size } = await image.webp(encoding).toFile(join(output, name + '.webp'))
  console.log(name, width + '×' + height, size, 'bytes')
}

for (const name of places) {
  const image = sharp(join(source, name + '.png'))
  // The first valley painting used Sharp's default WebP effort and subsampling.
  await save(
    name,
    image,
    name === 'vale'
      ? { quality: 92, effort: 4, smartSubsample: false }
      : { quality: quality96.has(name) ? 96 : 92, effort: 6, smartSubsample: true },
  )
}

// Each NPC frame fits a 384×384 square, with feet aligned to (192,360).
const cell = 384
for (const [name, spec] of Object.entries(residents)) {
  const { data, info } = await sharp(join(source, name + '.png'))
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  const side = info.width / 2
  if (!Number.isInteger(side) || info.width !== info.height || info.channels !== 4) {
    throw new Error(name + ' requires a square RGBA sheet with four equal frames')
  }
  // Remove faint matte pixels and restore the crisp contour.
  for (let i = 0; i < data.length; i += 4) {
    data[i + 3] = Math.max(0, Math.min(255, Math.round((data[i + 3] - 58) * 1.68)))
    if (!data[i + 3]) data.fill(0, i, i + 3)
  }
  const layers = []
  const size = Math.round(side * spec.scale)
  for (let i = 0; i < 4; i++) {
    const col = i % 2
    const row = Math.floor(i / 2)
    const input = await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } })
      .extract({ left: col * side, top: row * side, width: side, height: side })
      .resize(size, size, { kernel: 'lanczos3' })
      .sharpen({ sigma: 0.65, m1: 0.4, m2: 1.2 })
      .png()
      .toBuffer()
    const left = col * cell + 192 - Math.round((spec.x * size) / side)
    const top = row * cell + 360 - Math.round((spec.y * size) / side)
    layers.push({ input, left, top })
  }
  const atlas = sharp({
    create: { width: cell * 2, height: cell * 2, channels: 4, background: '#00000000' },
  }).composite(layers)
  await save(name, atlas, { quality: 96, alphaQuality: 100, effort: 6, smartSubsample: true })
}
