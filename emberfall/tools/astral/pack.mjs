/**
 * Run from repository root with the transparent original pose sheets.
 *   node tools/astral/pack.mjs <source directory> [--preview]
 * All anchors are measured in unscaled sheet pixels. Null excludes an
 * alternate take. With no Y, the lowest planted foot touches the floor.
 */
import sharp from 'sharp'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { readSheet } from '../hero/sprites.mjs'

const source = process.argv[2]
if (!source) throw Error('Supply the original sprite sheet directory.')
const target = 'public/art/astral'
const density = 1.2
const gap = 3
const sheets = {
  idle: { scale: 0.417, x: [285, 800, 1315, 285, 800, 1315] },
  spark: { scale: 0.421, x: [273, 787, 1300, 269, 772, 1302] },
  arc: { scale: 0.448, x: [295, 854, 1413, 286, 831, 1404] },
  burst: { scale: 0.447, x: [298, 870, 1420, 282, null, 1415] },
  jump: { scale: 0.448, x: [266, 778, 1305, 276, 776, 1269], y: [, , 458, 969, 988] },
  dive: { scale: 0.445, x: [275, 829, 1370, 290, 828, 1383], y: [423, 432, 463, 936, 939, 937] },
  beam: { scale: 0.43, x: [304, 861, 1419, 300, 852, 1401] },
  run: { scale: 0.431, x: [304, 900, 1476, 306, 895, 1482], y: [436, , , , 893, 894] },
  dash: { scale: 0.405, x: [260, 868, 1503, 307, 921, 1508], y: [, , 451] },
  step: { scale: 0.429, x: [304, 900, null, 322, 895, 1482], y: [436, , , , 893, 889] },
  breathe: { scale: 0.417, x: [285, 800, 1315, 285, 800, 1315] },
  blink: { scale: 0.435, x: [234, 791, 1454, 324, 907, 1488], y: [, 410, 414, 869] },
  rise: { scale: 0.417, x: [244, 740, 1268, 237, 748, 1295] },
  vortex: { scale: 0.439, x: [316, 853, 1434, 304, null, null], scales: [0.414, , 0.449, 0.4] },
  meteor: {
    scale: 0.443,
    x: [276, 770, 1287, 247, 771, 1294],
    y: [, , 451, 991],
    scales: [, 0.432, , , 0.418, 0.425],
  },
  prayer: { scale: 0.422, x: [269, 762, 1281, 252, 762, 1286] },
  chant: { scale: 0.421, x: [258, 771, 1284, 253, 769, 1284] },
  phoenix: { scale: 0.421, x: [254, 769, null, 268, 757, 1296] },
  pass: { scale: 0.423, x: [311, 914, 1506, null, 930, 1471] },
  fall: { scale: 0.443, x: [324, 873, 1422, 275, 871, 1460], y: [, , 462] },
  recover: { scale: 0.425, x: [281, 818, 1394, 255, 807, 1383] },
  pulse: { scale: 0.435, x: [314, 860, 1416, 314, 860, 1416] },
  recoil: { scale: 0.431, x: [308, 855, 1400, 335, 865, 1398] },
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
    // The mage glides parallel to the floor during her teleport. The
    // shadow can sit nearly a full sprite-height below her trailing boots.
    if (!(ox > 0.15 && ox < 0.85 && oy > 0.7 && oy < 2))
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
  meta: { image: 'astral.png', format: 'RGBA8888', size: { w: width, h: height }, scale: '1' },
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
await writeFile(join(target, 'astral.png'), data)
await writeFile(join(target, 'astral.json'), JSON.stringify(atlas))
await writeFile(
  'tools/astral/pivots.json',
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
