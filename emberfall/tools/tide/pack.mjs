/**
 * Regenerate with "node tools/tide/pack.mjs <original sheets folder> [--preview]".
 * Each sheet contains six animation phases. Ground points are in raw PNG
 * coordinates. The jellyfish has a projected point below its tendrils.
 */
import { promises as fs } from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'
import { readSheet } from '../hero/sprites.mjs'

const sheets = {
  crab: {
    name: 'crab',
    scale: 0.376,
    x: [291, 781, 1281, 286, 783, 1300],
  },
  'crab-run': {
    name: 'scurry',
    scale: 0.387,
    x: [279, 781, 1294, 275, 786, 1295],
    y: [456, 445, 447, 961, 951, 949],
  },
  'crab-slash': {
    name: 'cutlass',
    scale: 0.39,
    x: [285, 741, 1269, 280, 820, 1349],
  },
  'crab-pincer': {
    name: 'snap',
    scale: 0.385,
    x: [304, 790, 1290, 230, 716, 1280],
  },
  'crab-hurt': {
    name: 'shell',
    scale: 0.411,
    x: [231, 715, 1264, 242, 757, 1300],
    scales: [0.406, 0.412, 0.419, 0.429, 0.439, 0.432],
  },
  jelly: {
    name: 'jelly',
    scale: 0.33,
    x: [239, 744, 1254, 243, 755, 1273],
    y: [520, 519, 505, 1028, 1036, 1031],
  },
  'jelly-swim': {
    name: 'glide',
    scale: 0.365,
    x: [231, 696, 1196, 192, 722, 1241],
    y: [507, 513, 509, 1028, 1016, 1016],
  },
  'jelly-bolt': {
    name: 'pulse',
    scale: 0.35,
    x: [247, 761, 1274, 312, 831, 1355],
    y: [476, 516, 531, 1003, 973, 992],
    scales: [0.351, 0.35, 0.35, 0.358, 0.36, 0.36],
  },
  'jelly-hurt': {
    name: 'ebb',
    scale: 0.369,
    x: [267, 765, 1287, 253, 745, 1264],
    y: [517, 503, 495, 979, 933, 931],
    scales: [0.36, 0.354, 0.355, 0.358, 0.37, 0.359],
  },
  walrus: {
    name: 'captain',
    scale: 0.454,
    x: [301, 807, 1307, 289, 798, 1310],
  },
  'walrus-run': {
    name: 'jog',
    scale: 0.488,
    x: [276, 769, 1267, 268, 768, 1266],
    y: [484, 475, 480, 991, 983, 983],
  },
  'walrus-anchor': {
    name: 'anchor',
    scale: 0.484,
    x: [328, 765, 1265, 297, 830, 1346],
    y: [499, 500, 500, 969, 971, 971],
    scales: [0.486, 0.481, 0.479, 0.48, 0.495, 0.49],
  },
  'walrus-hurt': {
    name: 'wreck',
    scale: 0.471,
    x: [266, 749, 1265, 250, 760, 1323],
    y: [485, 485, 439, 910, 953, 950],
  },
  wyrm: {
    name: 'wyrm',
    scale: 0.625,
    x: [221, 729, 1236, 214, 726, 1250],
  },
  'wyrm-run': {
    name: 'flight',
    scale: 0.706,
    x: [247, 747, 1250, 241, 745, 1241],
    y: [456, 445, 448, 959, 952, 955],
  },
  'wyrm-cleave': {
    name: 'rake',
    scale: 0.663,
    x: [258, 754, 1273, 248, 778, 1315],
  },
  'wyrm-tail': {
    name: 'tail',
    scale: 0.698,
    x: [264, 761, 1253, 242, 733, 1275],
    scales: [0.693, 0.704, 0.65, 0.716, 0.726, 0.711],
  },
  'wyrm-charge': {
    name: 'rush',
    scale: 0.69,
    x: [287, 728, 1245, 244, 757, 1246],
    y: [470, 460, 433, 953, 934, 938],
    scales: [0.657, 0.693, 0.75, 0.76, 0.68, 0.662],
  },
  'wyrm-quake': {
    name: 'crush',
    scale: 0.7,
    x: [249, 746, 1221, 256, 768, 1289],
    scales: [0.718, 0.719, 0.699, 0.724, 0.69, 0.702],
  },
  'wyrm-breath': {
    name: 'blizzard',
    scale: 0.643,
    x: [232, 740, 1254, 248, 795, 1300],
  },
  'wyrm-hurt': {
    name: 'recoil',
    scale: 0.659,
    x: [231, 715, 1255, 256, 766, 1272],
  },
  'wyrm-death': {
    name: 'ruin',
    scale: 0.66,
    x: [202, 705, 1233, 224, 723, 1267],
    scales: [0.679, 0.652, 0.681, 0.721, 0.778, 0.804],
  },
}

const source = process.argv[2]
if (!source) throw new Error('Missing original sprite sheet directory')
const dest = 'public/art/tide'
const density = 1.2
const padding = 3
const frames = []
const pivots = {}
const round = (n) => +n.toFixed(5)

for (const [base, data] of Object.entries(sheets)) {
  const grid = { rows: 2, cols: 3 }
  const { ordered, cut, expected } = await readSheet(path.join(source, base + '.png'), grid)
  if (ordered.length !== expected || data.x.length !== expected) throw new Error('Check sheet: ' + base)
  for (const [index, bounds] of ordered.entries()) {
    const { minX, minY, maxX, maxY } = bounds
    const name = data.name + index
    const width = maxX - minX + 1
    const height = maxY - minY + 1
    const scale = (data.scales?.[index] ?? data.scale) * density
    const w = Math.round(scale * width)
    const h = Math.round(scale * height)
    const originX = round((data.x[index] - minX) / width)
    const originY = round(((data.y?.[index] ?? maxY + 1) - minY) / height)
    const input = await cut(bounds)
      .resize(w, h, { fit: 'fill' })
      .sharpen({ sigma: 0.65, m1: 0.5, m2: 1.5 })
      .png()
      .toBuffer()
    frames.push({ name, originX, originY, w, h, input })
    pivots[name] = [originX, originY]
  }
}

// Fill each row of the atlas by choosing the tallest remaining frame
// that fits its empty space, leaving transparent gutters on all sides.
const width = 3072
const queued = [...frames].sort((a, b) => b.h - a.h || b.w - a.w)
const layers = []
const sprites = {}
let x = padding
let y = padding
let height = 0
while (queued.length) {
  const i = queued.findIndex((p) => x + p.w + padding <= width)
  if (i < 0) {
    if (x === padding) throw new Error('Sprite too wide for atlas')
    x = padding
    y = height + padding
    continue
  }
  const [{ name, w, h, originX, originY, input }] = queued.splice(i, 1)
  layers.push({ input, left: x, top: y })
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
if (height > 4096) throw new Error('Atlas too large')
const atlas = {
  frames: sprites,
  meta: { image: 'tide.png', format: 'RGBA8888', size: { w: width, h: height }, scale: '1' },
}
await fs.mkdir(dest, { recursive: true })
const img = await sharp({ create: { width, height, channels: 4, background: '#00000000' } })
  .composite(layers)
  .png({ palette: true, colours: 256, dither: 0, effort: 7, compressionLevel: 9 })
  .toBuffer()
await fs.writeFile(dest + '/tide.png', img)
await fs.writeFile(dest + '/tide.json', JSON.stringify(atlas))
await fs.writeFile(
  'tools/tide/pivots.json',
  JSON.stringify({ scale: 1 / density, frames: pivots }, null, 2) + '\n',
)
console.log('Packed', frames.length, 'frames in', width + '×' + height, 'pixels,', img.length, 'bytes')

if (process.argv.includes('--preview')) {
  const destination = path.join(source, '..', 'preview')
  await fs.mkdir(destination, { recursive: true })
  for (const { name } of Object.values(sheets)) {
    const cells = frames.filter((p) => p.name.startsWith(name))
    const cols = 3
    const rows = Math.ceil(cells.length / cols)
    const slotW = 475
    const slotH = 394
    const layers = []
    for (const [index, p] of cells.entries()) {
      const l = slotW * (index % cols)
      const t = slotH * Math.floor(index / cols)
      const ax = slotW / 2
      const ay = slotH - 32
      const svg =
        '<svg width="' +
        slotW +
        '" height="' +
        slotH +
        '" xmlns="http://www.w3.org/2000/svg">' +
        '<path stroke="#8c9a87" d="M' +
        ax +
        ' 0V' +
        slotH +
        ' M0 ' +
        ay +
        'H' +
        slotW +
        '"/>' +
        '<text x="5" y="' +
        (slotH - 6) +
        '" fill="#2a3138" font-size="17">' +
        p.name +
        '</text></svg>'
      const { x, y, w, h } = sprites[p.name].frame
      const input = await sharp(img)
        .extract({ left: x, top: y, width: w, height: h })
        .resize(Math.round(w / density), Math.round(h / density), { fit: 'fill' })
        .png()
        .toBuffer()
      const left = l + Math.round(ax - (p.originX * w) / density)
      const top = t + Math.round(ay - (p.originY * h) / density)
      layers.push({ left: l, top: t, input: Buffer.from(svg) }, { input, left, top })
    }
    const create = { width: slotW * cols, height: slotH * rows, channels: 3, background: '#e4d6b8' }
    await sharp({ create })
      .composite(layers)
      .png()
      .toFile(path.join(destination, name + '.png'))
  }
}
