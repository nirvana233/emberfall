/**
 * Run from repository root with the transparent original pose sheets.
 *   node tools/thunder/pack.mjs <source directory> [--preview]
 * All anchors are measured in unscaled sheet pixels. Null excludes an
 * alternate take. With no Y, the lowest planted foot touches the floor.
 */
import sharp from 'sharp'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { readSheet } from '../hero/sprites.mjs'

const source = process.argv[2]
if (!source) throw Error('Supply the original sprite sheet directory.')
const target = 'public/art/thunder'
const density = 1.2
const gap = 3
const sheets = {
  idle: { scale: 0.43, x: [246, 768, 1290, 246, 768, 1290] },
  run: { scale: 0.43, x: [278, 885, null, 288, 883, 1465], y: [, , , 879] },
  stride: { scale: 0.43, x: [263, 874, 1452, 271, 881, 1467], y: [, , 444, , 882] },
  jump: { scale: 0.467, x: [264, 774, 1277, 273, 773, 1270], y: [, , 461, 900] },
  dash: { scale: 0.474, x: [283, 873, 1482, 293, 817, 1435], y: [, , 406, , 845] },
  jab: { scale: 0.463, x: [293, 884, 1472, 249, 835, 1473] },
  cross: { scale: 0.449, x: [258, 843, 1433, 239, 830, 1440] },
  kick: { scale: 0.493, x: [281, 850, 1472, 260, 821, 1460] },
  spin: { scale: 0.474, x: [284, 829, 1443, 282, 902, 1464] },
  dive: { scale: 0.449, x: [248, 821, 1374, 276, 788, 1397], y: [437, 454, 428] },
  rise: { scale: 0.459, x: [224, 688, 1129, 225, 710, 1170], y: [, , , , 1086] },
  crash: { scale: 0.459, x: [222, 773, 1305, 237, 691, 1230], y: [, 488, 481, 958, 964, 966] },
  palm: { scale: 0.448, x: [310, 892, 1485, 241, 827, 1455] },
  fall: { scale: 0.432, x: [235, 838, 1428, 276, 854, 1453], y: [, , 455, 848, 854, 874] },
  roar: { scale: 0.445, scales: [, 0.474, , , , 0.478], x: [310, 894, 1477, 242, 805, 1504] },
  breathe: { scale: 0.43, x: [246, 768, 1290, 246, 768, 1290] },
  sweep: { scale: 0.474, x: [291, 883, 1467, 306, 889, 1447] },
  step: { scale: 0.417, x: [284, 879, 1469, 263, 887, 1468], y: [, , , , 881] },
  lunge: { scale: 0.41, x: [240, 826, 1448, 261, 835, 1438] },
}

const frames = []
const pivots = {}
const round = (n) => Number(n.toFixed(5))
for (const [group, sheet] of Object.entries(sheets)) {
  const { ordered, cut } = await readSheet(join(source, group + '.png'))
  if (ordered.length !== sheet.x.length) throw Error('Review ' + group + ': ' + ordered.length + ' drawings')
  for (const [i, bounds] of ordered.entries()) {
    if (sheet.x[i] == null) continue
    const name = group + i
    const { minX, minY, maxX, maxY } = bounds
    const width = maxX - minX + 1,
      height = maxY - minY + 1
    const ox = round((sheet.x[i] - minX) / width)
    const oy = round(((sheet.y?.[i] ?? maxY + 1) - minY) / height)
    if (!(ox > 0.15 && ox < 0.85 && oy > 0.7 && oy < 1.6))
      throw Error('Bad pivot: ' + name + ' ' + ox + ',' + oy)
    const factor = (sheet.scales?.[i] ?? sheet.scale) * density
    const w = Math.round(width * factor),
      h = Math.round(height * factor)
    const input = await cut(bounds)
      .resize(w, h, { fit: 'fill' })
      .sharpen({ sigma: 0.65, m1: 0.5, m2: 1.5 })
      .png()
      .toBuffer()
    frames.push({ name, w, h, ox, oy, input })
    pivots[name] = [ox, oy]
  }
}

if (process.argv.includes('--preview')) {
  // Inspect six at a time at gameplay size, before palette optimization.
  const w = 393,
    h = 323,
    cx = 175,
    cy = 290
  for (const group of Object.keys(sheets)) {
    const layers = []
    for (const { name, ox, oy, w: sw, h: sh, input } of frames.filter((f) => f.name.startsWith(group))) {
      const i = Number(name.slice(group.length))
      const left = (i % 3) * w,
        top = Math.floor(i / 3) * h
      const svg =
        '<svg xmlns="http://www.w3.org/2000/svg" width="' +
        w +
        '" height="' +
        h +
        '"><path stroke="#829c99" d="M' +
        cx +
        ' 2V' +
        (h - 5) +
        ' M0 ' +
        cy +
        'H' +
        w +
        '"/><text x="5" y="' +
        (h - 9) +
        '" font-size="16">' +
        name +
        '</text></svg>'
      layers.push({ left, top, input: Buffer.from(svg) })
      const dw = Math.round(sw / density),
        dh = Math.round(sh / density)
      layers.push({
        left: left + cx - Math.round(ox * dw),
        top: top + cy - Math.round(oy * dh),
        input: await sharp(input).resize(dw, dh, { fit: 'fill' }).png().toBuffer(),
      })
    }
    const create = { width: w * 3, height: h * 2, channels: 3, background: '#dfc497' }
    await sharp({ create })
      .composite(layers)
      .png()
      .toFile(join(source, group + '-preview.png'))
  }
}

// Height-sorted shelf packing. Prefer a nearly square page on comparable
// area to reduce the longest texture edge for small WebGL devices.
frames.sort((a, b) => b.h - a.h || b.w - a.w)
function pack(width) {
  let height = 0
  const positions = [],
    rows = []
  for (const sprite of frames) {
    const w = sprite.w + 2 * gap,
      h = sprite.h + 2 * gap
    let row = rows.find((r) => r.right + w <= width)
    if (!row) {
      row = { right: 0, top: height }
      height += h
      rows.push(row)
    }
    positions.push({ ...sprite, x: row.right + gap, y: row.top + gap })
    row.right += w
  }
  return { positions, width, height, cost: width * height + Math.pow(width - height, 2) * 0.08 }
}
const choices = Array.from({ length: 39 }, (_, i) => pack(768 + i * 64)).filter((item) => item.height <= 4096)
if (!choices.length) throw Error('Atlas too large')
const { positions, width, height } = choices.sort((a, b) => a.cost - b.cost)[0]
const atlas = {
  frames: {},
  meta: { image: 'thunder.png', format: 'RGBA8888', size: { w: width, h: height }, scale: '1' },
}
const layers = []
for (const { name, input, x, y, w, h, ox, oy } of positions) {
  atlas.frames[name] = {
    frame: { x, y, w, h },
    rotated: false,
    trimmed: false,
    spriteSourceSize: { x: 0, y: 0, w, h },
    sourceSize: { w, h },
    pivot: { x: ox, y: oy },
  }
  layers.push({ input, left: x, top: y })
}
await mkdir(target, { recursive: true })
const data = await sharp({ create: { width, height, channels: 4, background: '#00000000' } })
  .composite(layers)
  .png({ palette: true, colours: 256, dither: 0, effort: 7, compressionLevel: 9 })
  .toBuffer()
await writeFile(join(target, 'thunder.png'), data)
await writeFile(join(target, 'thunder.json'), JSON.stringify(atlas))
await writeFile(
  'tools/thunder/pivots.json',
  JSON.stringify({ scale: 1 / density, frames: pivots }, null, 2) + '\n',
)
console.log(
  'Packed ' +
    frames.length +
    ' frames into ' +
    width +
    ' × ' +
    height +
    ' pixels, ' +
    data.length +
    ' bytes.',
)
