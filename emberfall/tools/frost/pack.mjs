/**
 * Usage from the project root: node tools/frost/pack.mjs <sheets> [--preview]
 * Source images are transparent 3 × 2 grids of independently drawn poses.
 * X and Y are manually measured support points in original sheet pixels.
 * An omitted Y is the bottom of a planted foot. Airborne poses may have a
 * support point below their bounding box. Null X excludes a drawing.
 */
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'
import { readSheet } from '../hero/sprites.mjs'

const sheets = {
  idle: { scale: 0.401, x: [251, 764, 1279, 251, 764, 1279] },
  breathe: { scale: 0.401, x: [251, 764, 1278, 251, 764, 1279] },
  run: { scale: 0.438, x: [346, 945, 1520, null, 941, null], y: [421] },
  stride: { scale: 0.438, x: [356, 957, 1552, 354, 946, 1557], y: [, , , 871] },
  step: { scale: 0.42, x: [366, 950, 1538, 339, 933, 1550], y: [423, , , , , 876] },
  cut: { scale: 0.486, x: [249, 860, null, 251, 829, 1382] },
  sweep: { scale: 0.458, x: [291, 954, 1540, 250, 882, 1509] },
  lift: { scale: 0.516, x: [285, 711, 1175, 253, null, null] },
  rise: { scale: 0.529, x: [241, 700, 1263, 264, 810, null], y: [, , , , 949] },
  leap: { scale: 0.479, x: [322, 918, 1500, 322, 920, 1504], y: [, 430, 399, 834, 843] },
  evade: { scale: 0.45, x: [282, 898, 1508, 324, 919, 1518], y: [, , 410, 854] },
  dive: { scale: 0.463, x: [319, 919, 1494, 217, 801, 1459], y: [441, 422, 444, 854, 865, 861] },
  plunge: {
    scale: 0.52,
    x: [325, 939, 1482, 292, 875, 1460],
    y: [, , 438, 880],
    scales: [, , , , 0.504, 0.504],
  },
  twirl: { scale: 0.482, x: [296, 845, 1471, null, 899, 1472] },
  wheel: { scale: 0.424, x: [275, 775, 1274, 273, 772, 1288] },
  pierce: {
    scale: 0.52,
    x: [269, 783, 1390, 211, 803, 1415],
    y: [, , , , 843, 845],
    scales: [, , , 0.543, 0.56, 0.56],
  },
  moon: { scale: 0.486, x: [275, 824, 1493, 227, 718, 1350] },
  eclipse: { scale: 0.497, x: [310, 897, 1472, 237, 759, 1475], scales: [, , , , 0.485, 0.52] },
  phantom: {
    scale: 0.451,
    x: [236, 887, 1434, 290, 830, 1480],
    y: [, 460, 449, , 893],
    scales: [, 0.489, 0.479, , 0.482],
  },
  fall: {
    scale: 0.438,
    x: [300, 900, 1497, 256, 824, 1429],
    y: [, , 513],
    scales: [, , 0.455, 0.457, 0.457, 0.44],
  },
  recover: { scale: 0.417, x: [283, 827, 1490, 293, 891, 1452] },
}

const source = process.argv[2]
if (!source) throw Error('Please supply the source sheet directory.')
const dest = 'public/art/frost'
const density = 1.2
const pad = 3
const round = (n) => +n.toFixed(5)
const frames = []
const pivots = {}
for (const [group, sheet] of Object.entries(sheets)) {
  const { ordered, cut, expected } = await readSheet(path.join(source, group + '.png'))
  if (ordered.length !== expected || sheet.x.length !== expected) {
    console.table(ordered)
    throw Error('Check the number of drawings in ' + group)
  }
  for (const [i, bounds] of ordered.entries()) {
    if (sheet.x[i] == null) continue
    const key = group + i
    const { minX, minY, maxX, maxY } = bounds
    const width = maxX - minX + 1,
      height = maxY - minY + 1
    const originX = round((sheet.x[i] - minX) / width)
    const originY = round(((sheet.y?.[i] ?? maxY + 1) - minY) / height)
    if (!(originX > 0 && originX < 1 && originY > 0)) throw Error('Bad anchor on ' + key)
    pivots[key] = [originX, originY]
    const scale = (sheet.scales?.[i] ?? sheet.scale) * density
    const w = Math.round(width * scale),
      h = Math.round(height * scale)
    const input = await cut(bounds)
      .resize(w, h, { fit: 'fill' })
      .sharpen({ sigma: 0.65, m1: 0.5, m2: 1.5 })
      .png()
      .toBuffer()
    frames.push({ key, originX, originY, w, h, input })
  }
}

// A ground line and fixed center mark make alignment problems easy to see.
if (process.argv.includes('--preview')) {
  const width = 430,
    height = 375,
    columns = 3,
    anchorX = 184,
    anchorY = 345
  const layers = []
  for (const [i, frame] of frames.entries()) {
    const { key, originX, originY, w, h, input } = frame
    const left = width * (i % columns),
      top = height * Math.floor(i / columns)
    const lines = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
      <path stroke="#82775e" d="M${anchorX} 5V${height - 8}M5 ${anchorY}H${width - 5}" />
      <text font-size="15" x="8" y="${height - 8}" fill="#473b37">${key}</text></svg>`
    layers.push({ left, top, input: Buffer.from(lines) })
    layers.push({
      left: Math.round(left + anchorX - (originX * w) / density),
      top: Math.round(top + anchorY - (originY * h) / density),
      input: await sharp(input)
        .resize(Math.round(w / density), Math.round(h / density), { fit: 'fill' })
        .png()
        .toBuffer(),
    })
  }
  const create = {
    width: width * columns,
    height: height * Math.ceil(frames.length / columns),
    channels: 3,
    background: '#d8bc94',
  }
  await sharp({ create }).composite(layers).png().toFile(path.join(source, 'sheet-preview.png'))
}

// First fit in descending height order. Pick the most compact row width
// in device-friendly increments without sacrificing the transparent gutters.
function layout(width) {
  let height = 0
  const entries = []
  const rows = []
  for (const sprite of frames) {
    const { w, h } = sprite
    let row = rows.find((row) => row.x + w + pad <= width)
    if (!row) {
      row = { x: pad, y: height + pad }
      rows.push(row)
      height += h + 2 * pad
    }
    entries.push({ ...sprite, x: row.x, y: row.y })
    row.x += w + 2 * pad
  }
  return { entries, width, height }
}
frames.sort((a, b) => b.h - a.h || b.w - a.w)
const choices = Array.from({ length: 17 }, (_, i) => layout(2048 + i * 64)).filter((r) => r.height <= 4096)
if (!choices.length) throw Error('Atlas exceeds 4096px')
const { entries, width, height } = choices.sort((a, b) => a.width * a.height - b.width * b.height)[0]
const sprites = {},
  layers = []
for (const { key, originX, originY, input, x, y, w, h } of entries) {
  sprites[key] = {
    frame: { x, y, w, h },
    rotated: false,
    trimmed: false,
    spriteSourceSize: { x: 0, y: 0, w, h },
    sourceSize: { w, h },
    pivot: { x: originX, y: originY },
  }
  layers.push({ input, left: x, top: y })
}
const atlas = {
  frames: sprites,
  meta: { image: 'frost.png', format: 'RGBA8888', size: { w: width, h: height }, scale: '1' },
}
await mkdir(dest, { recursive: true })
const image = await sharp({ create: { width, height, channels: 4, background: '#00000000' } })
  .composite(layers)
  .png({ palette: true, colours: 256, effort: 7, dither: 0, compressionLevel: 9 })
  .toBuffer()
await writeFile(dest + '/frost.png', image)
await writeFile(dest + '/frost.json', JSON.stringify(atlas))
await writeFile(
  'tools/frost/pivots.json',
  JSON.stringify({ scale: 1 / density, frames: pivots }, null, 2) + '\n',
)
console.log(frames.length, 'poses,', width, '×', height, 'px,', image.length, 'bytes.')
