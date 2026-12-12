// node tools/arena-icons/pack.mjs ../artwork/arenaicons/sheet.png [--proof]
// Source: six individually illustrated cutouts arranged in a 3 × 2 grid.
import { mkdir } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const source = process.argv[2]
if (!source) throw Error('Supply a transparent 3 × 2 arena icon sheet.')
const output = fileURLToPath(new URL('../../public/art/icons/', import.meta.url))
await mkdir(output, { recursive: true })

const { width, height, hasAlpha } = await sharp(source).metadata()
const cell = width / 3
if (!hasAlpha || !Number.isInteger(cell) || height !== cell * 2) {
  throw Error('Expected six square cells with transparency.')
}

// Give the main button a large silhouette at 36 px. The three badges gain
// a little visual weight at each rank, alongside their metal and chevron count.
const items = [
  ['arena', 3],
  ['training', 6],
  ['laurel', 8],
  ['bronze', 14],
  ['silver', 8],
  ['gold', 4],
]
const background = '#00000000'
const file = (name) => join(output, 'duel-' + name + '.webp')

await Promise.all(
  items.map(async ([name, pad], index) => {
    const left = (index % 3) * cell,
      top = Math.floor(index / 3) * cell
    const { data, info } = await sharp(source)
      .extract({ left, top, width: cell, height: cell })
      .raw()
      .toBuffer({ resolveWithObject: true })
    // Remove near-transparent matte noise before measuring the full silhouette,
    // including detached sparkles. Keep antialiasing on the stepped outlines.
    for (let i = 3; i < data.length; i += 4) {
      data[i] = Math.min(255, Math.max(0, Math.round(((data[i] - 20) * 255) / 212)))
      if (!data[i]) data[i - 3] = data[i - 2] = data[i - 1] = 0
    }
    const { data: crop, info: rect } = await sharp(data, { raw: info })
      .trim({ background, threshold: 1, lineArt: true })
      .raw()
      .toBuffer({ resolveWithObject: true })
    const x = -rect.trimOffsetLeft,
      y = -rect.trimOffsetTop
    if (x < 1 || y < 1 || x + rect.width >= cell || y + rect.height >= cell) {
      throw Error('Empty or clipped icon: ' + name)
    }
    const side = 256 - 2 * pad
    await sharp(crop, { raw: rect })
      .resize(side, side, { fit: 'contain', background, kernel: 'lanczos3' })
      .extend({ top: pad, bottom: pad, left: pad, right: pad, background })
      .webp({ quality: 96, alphaQuality: 100, effort: 6, smartSubsample: true })
      .toFile(file(name))
  }),
)

if (process.argv.includes('--proof')) {
  for (const side of [90, 50, 36]) {
    const tile = side + 24
    const layers = await Promise.all(
      items.map(async ([name], i) => ({
        left: (i % 3) * tile + 12,
        top: Math.floor(i / 3) * tile + 12,
        input: await sharp(file(name)).resize(side, side).png().toBuffer(),
      })),
    )
    await sharp({ create: { width: 3 * tile, height: 2 * tile, channels: 3, background: '#171827' } })
      .composite(layers)
      .png()
      .toFile(join(dirname(source), 'contact-' + side + '.png'))
  }
}
