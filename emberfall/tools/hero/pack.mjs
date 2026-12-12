import { promises as fs } from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'
import { readSheet } from './sprites.mjs'

/**
 * Regenerate the hero atlas from original transparent pose sheets.
 * Run from the project root: node tools/hero/pack.mjs <source directory> [--preview].
 * Measurements are in original sheet pixels. X is the support point, measured
 * manually against the hips and planted feet. Extra Y allows airborne frames.
 */
const sheets = {
  idle: { scale: 0.452, x: [240, 752, 1264, 240, 752, 1264] },
  breathe: { scale: 0.452, x: [240, 752, 1264, 240, 752, 1264], skip: [0, 1] },
  run: { scale: 0.465, x: [295, 800, 1301, 295, 796, 1294], y: [477], skip: [3] },
  stride: { scale: 0.465, x: [296, 793, 1296, 294, 794, 1298], skip: [2, 3, 4] },
  foot: { scale: 0.465, x: [294, 794, 1296, 294, 795, 1296], y: [, , , 990], skip: [1, 2] },
  slashdown: { scale: 0.58, x: [297, 775, 1257, 195, 654, 1193] },
  sweep: { scale: 0.52, x: [218, 813, 1300, 215, 763, 1300] },
  upper: { scale: 0.66, x: [286, 748, 1198, 251, 775, 1305], y: [, , , , , 983] },
  leap: { scale: 0.54, x: [281, 798, 1309, 279, 769, 1297], y: [, , , 908] },
  meteor: {
    scale: 0.52,
    x: [314, 864, 1334, 176, 682, 1235],
    y: [487, 465, 497, 922, 970, 963],
    scales: [, , , 0.575, 0.552],
  },
  fall: { scale: 0.45, x: [237, 736, 1248, 243, 767, 1248], y: [, , , 887, 883, 895] },
  dash: { scale: 0.555, x: [346, 1090, 1810, 344, 995, 1728], y: [331, 345, 345, 671] },
  spin: { scale: 0.505, x: [254, 734, 1242, 278, 773, 1274] },
  channel: { scale: 0.535, x: [267, 726, 1237, 206, 643, 1241] },
  finisher: { scale: 0.47, x: [292, 807, 1276, 182, 694, 1309], scales: [, , , , , 0.455] },
}
const density = 1.2
const source = process.argv[2]
const out = 'public/art/hero'
const frames = []
const pivots = {}
const padding = 3
const fixed = (n) => Number(n.toFixed(5))
if (!source) throw Error('Please specify the directory containing the original transparent animation sheets.')

for (const [base, sheet] of Object.entries(sheets)) {
  const { ordered, cut, expected } = await readSheet(path.join(source, base + '.png'), sheet)
  if (ordered.length !== expected || sheet.x.length !== expected) {
    console.table(ordered)
    throw Error(base + ' has ' + ordered.length + ' sprites. Expected ' + expected + '.')
  }
  for (let i = 0; i < ordered.length; i++) {
    if (sheet.skip?.includes(i)) continue
    const bounds = ordered[i]
    const { minX, minY, maxX, maxY } = bounds
    const name = base + i
    const anchorX = sheet.x[i] - minX
    const anchorY = (sheet.y?.[i] ?? maxY + 1) - minY
    const scale = sheet.scales?.[i] ?? sheet.scale
    const width = maxX + 1 - minX,
      height = maxY + 1 - minY
    const originX = fixed(anchorX / width),
      originY = fixed(anchorY / height)
    if (
      !Number.isFinite(originX) ||
      !Number.isFinite(originY) ||
      originX < 0 ||
      originX > 1 ||
      originY <= 0
    ) {
      throw Error('Invalid anchor on frame ' + name)
    }
    pivots[name] = [originX, originY]
    const w = Math.round(width * scale * density)
    const h = Math.round(height * scale * density)
    const image = await cut(bounds)
      .resize(w, h, { fit: 'fill' })
      .sharpen({ sigma: 0.65, m1: 0.5, m2: 1.5 })
      .png()
      .toBuffer()
    frames.push({ name, w, h, image, originX, originY })
  }
}

if (process.argv.includes('--preview')) {
  const width = 480,
    height = 415,
    columns = 3
  const cells = []
  for (let i = 0; i < frames.length; i++) {
    const { name, originX, originY, w, h, image } = frames[i]
    const left = width * (i % columns),
      top = height * Math.floor(i / columns)
    const anchorX = left + 201,
      anchorY = top + height - 38
    cells.push({
      left,
      top,
      input: Buffer.from(
        `<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg"><path stroke="#be9368" d="M201 20V${height - 14}M5 ${height - 38}H${width - 5}" /><text x="5" y="${height - 10}" fill="#403835" font-size="18">${name}</text></svg>`,
      ),
    })
    cells.push({
      left: Math.round(anchorX - (originX * w) / density),
      top: Math.round(anchorY - (originY * h) / density),
      input: await sharp(image)
        .resize(Math.round(w / density), Math.round(h / density), { fit: 'fill' })
        .png()
        .toBuffer(),
    })
  }
  await sharp({
    create: {
      width: width * columns,
      height: height * Math.ceil(frames.length / columns),
      channels: 3,
      background: '#dac397',
    },
  })
    .composite(cells)
    .png()
    .toFile(path.join(source, 'preview.png'))
}

const width = 3072
const sprites = {}
let x = padding,
  y = padding,
  height = 0
const layers = []
for (const sprite of frames.sort((a, b) => b.h - a.h)) {
  const { name, w, h, image, originX, originY } = sprite
  if (w + 2 * padding > width) throw Error('Frame is wider than the atlas: ' + name)
  if (x + w + padding > width) {
    x = padding
    y = height + padding
  }
  layers.push({ input: image, left: x, top: y })
  sprites[name] = {
    frame: { x, y, w, h },
    rotated: false,
    trimmed: false,
    spriteSourceSize: { x: 0, y: 0, w, h },
    sourceSize: { w, h },
    pivot: { x: originX, y: originY },
  }
  x += w + 2 * padding
  height = Math.max(height, y + h + padding)
}
if (height > 4096) throw Error('Atlas too large')
const atlas = {
  frames: sprites,
  meta: { image: 'hero.png', format: 'RGBA8888', size: { w: width, h: height }, scale: '1' },
}
await fs.mkdir(out, { recursive: true })
await sharp({ create: { width, height, channels: 4, background: '#00000000' } })
  .composite(layers)
  .png({ palette: true, colours: 256, dither: 0.25, effort: 7, compressionLevel: 9 })
  .toFile(out + '/hero.png')
await fs.writeFile(out + '/hero.json', JSON.stringify(atlas))
await fs.writeFile(
  'tools/hero/pivots.json',
  JSON.stringify({ scale: 1 / density, frames: pivots }, null, 2) + '\n',
)
console.log(`Packed ${frames.length} frames in ${width}×${height} pixels.`)
