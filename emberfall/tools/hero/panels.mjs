/**
 * Convert portrait.png, victory.png and cutin.png to web art.
 * Run from root with node tools/hero/panels.mjs <source directory>.
 */
import sharp from 'sharp'
import { mkdir } from 'node:fs/promises'
import path from 'node:path'

const source = process.argv[2]
if (!source) throw Error('Supply the directory of original transparent panels.')
const out = 'public/art/hero'
const ui = 'public/art/ui'
await mkdir(out, { recursive: true })
await mkdir(ui, { recursive: true })
function original(name) {
  return sharp(path.join(source, name + '.png'))
}
async function encode(input, name, quality) {
  const result = await input
    .webp({ quality, alphaQuality: 100, smartSubsample: true, effort: 6 })
    .toFile(path.join(out, name + '.webp'))
  console.log(name, result.width, result.height, result.size)
}
// Wind uses the common HUD portrait path.
await original('portrait')
  .resize(384, 384)
  .webp({ quality: 95, effort: 4, smartSubsample: false })
  .toFile(path.join(ui, 'portrait.webp'))
await encode(original('cutin').removeAlpha().resize(1800, 600), 'cutin', 87)

// Suppress subvisible pixels around the silhouette before downsampling.
const { data, info } = await original('victory').ensureAlpha().raw().toBuffer({ resolveWithObject: true })
const { width, height, channels } = info
for (let k = 3; k < data.length; k += 4) {
  data[k] = Math.max(0, Math.min(255, Math.round(((data[k] - 16) * 255) / 220)))
  if (!data[k]) data[k - 3] = data[k - 2] = data[k - 1] = 0
}
await encode(
  sharp(data, { raw: { width, height, channels } }).resize(800, 1200, {
    fit: 'contain',
    background: '#00000000',
  }),
  'victory',
  92,
)
