// From the project root: node tools/blessings/pack.mjs ../artwork/blessings/sheet.png --proof
// The optional contact sheets are written beside the original transparent 4 × 3 artwork.
import sharp from 'sharp'
import { mkdir } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const source = process.argv[2]
if (!source) throw Error('Supply the original blessing sheet.')
const target = fileURLToPath(new URL('../../public/art/icons/', import.meta.url))
await mkdir(target, { recursive: true })
const items = [
  'sun',
  'aegis',
  'lens',
  'bell',
  'comet',
  'moon',
  'spring',
  'flame',
  'vial',
  'crown',
  'tower',
  'medal',
]
const {
  data,
  info: { width, height },
} = await sharp(source).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
if (width !== 1448 || height !== 1086) throw Error('Expected the 1448 × 1086 blessing sheet.')

// The rows sit a little above the nominal grid. Split across the actual clear gaps.
const rows = [0, 337, 701, height]
const columns = [0, 362, 724, 1086, width]
const background = '#00000000'
const size = 256
const file = (name) => join(target, 'bless-' + name + '.webp')

for (const [index, name] of items.entries()) {
  const row = Math.floor(index / 4),
    col = index % 4
  const x0 = columns[col],
    x1 = columns[col + 1],
    y0 = rows[row],
    y1 = rows[row + 1]
  let left = x1,
    top = y1,
    right = x0,
    bottom = y0
  // Include detached sparkles and individual flame tips, but discard faint matte noise.
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const p = (y * width + x) * 4
      const alpha = Math.max(0, Math.min(255, Math.round(((data[p + 3] - 20) * 255) / 212)))
      data[p + 3] = alpha
      if (!alpha) {
        data[p] = data[p + 1] = data[p + 2] = 0
        continue
      }
      left = Math.min(left, x)
      right = Math.max(right, x)
      top = Math.min(top, y)
      bottom = Math.max(bottom, y)
    }
  }
  if (left >= right || top >= bottom || left <= x0 || right >= x1 - 1 || top <= y0 || bottom >= y1 - 1) {
    throw Error('Empty or clipped icon: ' + name)
  }
  // Dense forms need slightly more breathing room beside the open tiara and narrow spire.
  const pad = { vial: 15, medal: 11, aegis: 9, moon: 9, flame: 8, tower: 4, crown: 4 }[name] ?? 6
  const side = size - pad * 2
  await sharp(data, { raw: { width, height, channels: 4 } })
    .extract({ left, top, width: right - left + 1, height: bottom - top + 1 })
    .resize(side, side, { fit: 'contain', background, kernel: 'lanczos3' })
    .extend({ top: pad, bottom: pad, left: pad, right: pad, background })
    .webp({ quality: 96, alphaQuality: 100, effort: 6, smartSubsample: true })
    .toFile(file(name))
}

if (process.argv.includes('--proof')) {
  for (const side of [90, 36]) {
    const tile = side + 26
    const layers = await Promise.all(
      items.map(async (name, i) => ({
        left: (i % 4) * tile + 13,
        top: Math.floor(i / 4) * tile + 13,
        input: await sharp(file(name)).resize(side, side).png().toBuffer(),
      })),
    )
    await sharp({ create: { width: 4 * tile, height: 3 * tile, channels: 3, background: '#141827' } })
      .composite(layers)
      .png()
      .toFile(join(dirname(source), 'contact-' + side + '.png'))
  }
}
