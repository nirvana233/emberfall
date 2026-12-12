// Capture first with npm run record. Read the original canvas frames, never
// the resized or H.264-compressed panels of the presentation.
import fs from 'node:fs'
import sharp from 'sharp'
import { read } from './joints.mjs'
import { crop, fileName } from './plan.mjs'

// Approximate the change in height with normalized template correlation
// after aligning by the ground shadow. Each build gets its own template.
const windows = {
  wind: [179, 58, 45, 35],
  frost: [172, 63, 40, 36],
  thunder: [180, 63, 32, 39],
  astral: [171, 58, 44, 41],
}
const round = (n) => Number(n.toFixed(3))
async function trackHead(tag, style) {
  const [x, y, w, h] = windows[style]
  const { frames } = read(tag, style)
  const radius = 27,
    width = w + 2 * radius,
    height = h + 2 * radius
  const load = async (i) => {
    const left = Math.round(frames[i].x) - crop.left - 155 + x - radius,
      top = 351 - crop.top + y - radius
    const rgb = await sharp('frames/' + tag + '/' + style + '/' + fileName(i))
      .extract({ left, top, width, height })
      .removeAlpha()
      .raw()
      .toBuffer()
    return Uint8Array.from({ length: width * height }, (_, k) =>
      Math.round(0.299 * rgb[k * 3] + 0.587 * rgb[k * 3 + 1] + 0.114 * rgb[k * 3 + 2]),
    )
  }
  const reference = await load(50)
  const patch = Float64Array.from(
    { length: w * h },
    (_, k) => reference[(radius + Math.floor(k / w)) * width + radius + (k % w)],
  )
  const mean = patch.reduce((s, p) => s + p, 0) / patch.length
  const template = patch.map((m) => m - mean)
  const energy = template.reduce((s, p) => s + p * p, 0)
  const points = []
  for (let f = 47; f <= 131; f++) {
    const sample = await load(f)
    let score = -Infinity,
      dy
    for (let j = 0; j <= 2 * radius; j++)
      for (let i = 0; i <= 2 * radius; i++) {
        let dot = 0,
          sum = 0,
          squares = 0,
          k = 0
        for (let row = 0; row < h; row++) {
          const start = (row + j) * width + i
          for (let col = 0; col < w; col++) {
            const a = sample[start + col]
            dot += a * template[k++]
            sum += a
            squares += a * a
          }
        }
        const r = dot / Math.sqrt(energy * Math.max(0.0001, squares - (sum * sum) / template.length))
        if (r > score) {
          score = r
          dy = j - radius
        }
      }
    points.push({ dy, score: round(score) })
  }
  const deltas = points.slice(1).map((p, i) => Math.abs(p.dy - points[i].dy))
  return {
    peak: Math.max(...deltas),
    rms: round(Math.sqrt(deltas.reduce((s, a) => s + a * a, 0) / deltas.length)),
    points,
  }
}
// Intersect source alpha with a narrow strip just above the bridge floor.
// Restrict measurement to the support interval and the final build's flat
// boot. Tracking the other foot as it swings past would corrupt the result.
async function trackSole(tag) {
  const { frames } = read(tag, 'wind')
  const { records } = JSON.parse(fs.readFileSync('frames/' + tag + '/wind/capture.json'))
  const dir = tag + '/art/hero/hero'
  const atlas = JSON.parse(fs.readFileSync(dir + '.json')).frames
  const { data, info } = await sharp(dir + '.png')
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  const samples = []
  for (let f = 67; f <= 75; f++) {
    const flat = tag === 'final'
    const draw = records[f].draws.find((d) =>
      flat
        ? d[4] === 512 && d[8] === 55 && d[9] === 28 && d[1] > 570
        : d[4] === info.width && d[5] === info.height,
    )
    if (!draw) throw Error('Missing support ' + f)
    const [px, py, k, scale, , , left, top, w, h, u, v] = draw
    if (Math.abs(k - 1 / 1.2) > 0.00001) throw Error('Support foot is no longer flat')
    // For the new rig the foot mask is rectangular inside this low strip.
    const x = flat ? atlas.foot0.frame.x + 196 : left
    const y = flat ? atlas.foot0.frame.y + 187 : top
    const columns = []
    for (let j = 0; j < w; j++) {
      let count = 0
      for (let i = 0; i < h; i++)
        if (py + scale * (v + i) > 585 && data[((i + y) * info.width + x + j) * 4 + 3] > 115) count++
      if (count >= 2) columns.push(px + frames[f].scroll + (j + u + 0.5) * k)
    }
    if (!columns.length) throw Error('Missing sole at frame ' + f)
    samples.push({ frame: f, world: frames[f].world, sole: round((columns[0] + columns.at(-1)) / 2) })
  }
  return { displacement: round(samples.at(-1).sole - samples[0].sole), samples }
}
const report = {}
for (const tag of ['old', 'final']) {
  const heads = {}
  for (const style of Object.keys(windows)) {
    heads[style] = await trackHead(tag, style)
    console.log(tag, style, 'peak', heads[style].peak, 'rms', heads[style].rms)
  }
  const wind = await trackSole(tag)
  console.log(tag, 'wind sole delta', wind.displacement)
  report[tag] = { heads, wind }
}
fs.writeFileSync('measurements.json', JSON.stringify(report, null, 2) + '\n')
