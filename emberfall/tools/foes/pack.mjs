/**
 * Rebuild with "node tools/foes/pack.mjs <sheet directory> [--preview]".
 * Only the final atlas is served. All poses were drawn facing screen left.
 * x/y are measured at the projected center of support, in source sheet pixels.
 * y can be below the visible frame for a stride, jump or levitating enemy.
 */
import { promises as fs } from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'
import { readSheet } from '../hero/sprites.mjs'

const sheets = {
  grunt: {
    name: 'grunt',
    scale: 0.52,
    x: [233, 572, 948, 1353, 213, 574, 993, 1362, 232, 642, 935, 1340],
    skip: [2, 3, 4, 5],
  },
  'grunt-extra': {
    name: 'raider',
    scale: 0.5,
    x: [219, 603, 987, 1371, 218, 590, 968, 1380, 175, 545, 936, 1365],
  },
  'raider-run': {
    name: 'sprint',
    scale: 0.388,
    x: [277, 775, 1283, 270, 772, 1277],
    y: [448, 438, 439, 955, 938, 945],
  },
  caster: {
    name: 'caster',
    scale: 0.49,
    x: [207, 558, 932, 1295, 184, 579, 961, 1305, 242, 610, 935, 1350],
    y: [357, 347, 369, 362, 723, 698, 684, 726, 1043, 1015, 1018, 972],
    skip: [2, 3, 4, 5],
  },
  'caster-extra': {
    name: 'witch',
    scale: 0.5,
    x: [198, 559, 924, 1305, 205, 568, 961, 1345, 179, 548, 945, 1354],
    y: [349, 347, 347, 351, 685, 699, 712, 681, 1012, 1002, 978, 978],
  },
  'caster-run': {
    name: 'glide',
    scale: 0.38,
    x: [253, 748, 1251, 266, 750, 1249],
    y: [495, 495, 503, 1015, 1002, 1001],
  },
  brute: {
    name: 'brute',
    scale: 0.66,
    x: [218, 594, 978, 1372, 211, 571, 960, 1365, 256, 622, 936, 1360],
    skip: [2, 3, 4, 5],
  },
  'brute-extra': {
    name: 'maul',
    scale: 0.68,
    x: [219, 596, 980, 1362, 211, 571, 922, 1301, 190, 561, 968, 1350],
    skip: [4, 5],
  },
  'brute-run': {
    name: 'jog',
    scale: 0.475,
    x: [278, 776, 1277, 271, 762, 1270],
    y: [464, 451, 449, 984, 964, 972],
  },
  'boss-idle': {
    name: 'oni',
    scale: 0.6,
    x: [285, 775, 1261, 270, 700, 1240],
  },
  'boss-move': {
    name: 'run',
    scale: 0.64,
    x: [291, 783, 1288, 289, 786, 1285],
    y: [477, 467, 479, 989, 980, 991],
  },
  'boss-quake': {
    name: 'quake',
    scale: 0.655,
    x: [307, 768, 1214, 267, 829, 1357],
    scales: [0.65, 0.675, 0.68, 0.675, 0.658, 0.656],
  },
  'boss-cleave': {
    name: 'cleave',
    scale: 0.639,
    x: [251, 783, 1285, 247, 785, 1330],
  },
  'boss-special': {
    name: 'special',
    scale: 0.65,
    x: [251, 730, 1216, 251, 710, 1266],
    y: [, , 444, , ,],
  },
  'boss-defeat': {
    name: 'defeat',
    scale: 0.623,
    x: [296, 733, 1291, 282, 744, 1238],
  },
}

const source = process.argv[2]
if (!source) throw new Error('Missing original sprite sheet directory')
const dest = 'public/art/foes'
const density = 1.2
const padding = 3
const frames = []
const pivots = {}
const round = (n) => +n.toFixed(5)

for (const [base, data] of Object.entries(sheets)) {
  const grid = data.x.length === 6 ? { rows: 2, cols: 3 } : { rows: 3, cols: 4 }
  const { ordered, cut, expected } = await readSheet(path.join(source, base + '.png'), grid)
  if (ordered.length !== expected || data.x.length !== expected) throw new Error('Check sheet: ' + base)
  for (const [index, bounds] of ordered.entries()) {
    if (data.skip?.includes(index)) continue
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
  meta: { image: 'foes.png', format: 'RGBA8888', size: { w: width, h: height }, scale: '1' },
}
await fs.mkdir(dest, { recursive: true })
const img = await sharp({ create: { width, height, channels: 4, background: '#00000000' } })
  .composite(layers)
  .png({ palette: true, colours: 256, dither: 0, effort: 7, compressionLevel: 9 })
  .toBuffer()
await fs.writeFile(dest + '/foes.png', img)
await fs.writeFile(dest + '/foes.json', JSON.stringify(atlas))
await fs.writeFile(
  'tools/foes/pivots.json',
  JSON.stringify({ scale: 1 / density, frames: pivots }, null, 2) + '\n',
)
console.log('Packed', frames.length, 'frames in', width + '×' + height, 'pixels,', img.length, 'bytes')

if (process.argv.includes('--preview')) {
  const destination = path.join(source, 'preview')
  await fs.mkdir(destination, { recursive: true })
  for (const { name } of Object.values(sheets)) {
    const cells = frames.filter((p) => p.name.startsWith(name))
    const cols = cells.length <= 6 ? 3 : 4
    const rows = Math.ceil(cells.length / cols)
    const slotW = cols === 4 ? 350 : 455
    const slotH = cols === 4 ? 285 : 378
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
