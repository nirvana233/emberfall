/**
 * Convert portrait.png, victory.png and cutin.png to web art.
 * Run from root with node tools/frost/panels.mjs <source directory>.
 */
import sharp from 'sharp'
import { mkdir } from 'node:fs/promises'
import path from 'node:path'

const source = process.argv[2]
if (!source) throw Error('Supply the directory of original transparent panels.')
const out = 'public/art/frost'
await mkdir(out, { recursive: true })
function original(name) {
  return sharp(path.join(source, name + '.png'))
}
async function encode(input, name, quality) {
  const result = await input
    .webp({ quality, alphaQuality: 100, smartSubsample: true, effort: 6 })
    .toFile(path.join(out, name + '.webp'))
  console.log(name, result.width, result.height, result.size)
}
await encode(original('portrait').removeAlpha().resize(384, 384), 'portrait', 93)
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
