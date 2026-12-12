// Package the two black-backed VFX sheets and the transparent portal artwork for Phaser.
// node tools/icons/vfx.mjs crescents.png elements.png portal.png
import sharp from 'sharp'
import { fileURLToPath } from 'node:url'
import { mkdir } from 'node:fs/promises'

const [, , crescents, elements, portal] = process.argv
if (!portal) throw new Error('Expected crescents.png, elements.png and portal.png')
const output = fileURLToPath(new URL('../../public/art/vfx/', import.meta.url))
await mkdir(output, { recursive: true })
const encode = (sprite, name) =>
  sprite
    .webp({ quality: 92, alphaQuality: 94, effort: 6, smartSubsample: true })
    .toFile(output + name + '.webp')

// Rectangles are measured in pixels in the original sheets. Leave a fully transparent
// gutter around every frame for Phaser's linear sampling and rotated sprite edges.
const cuts = [
  ['slash', crescents, 0, 0, 608, 608, 512],
  ['arc', crescents, 646, 0, 608, 608, 448],
  ['cross', crescents, 0, 612, 616, 616, 512],
  ['impact', crescents, 638, 612, 616, 616, 320],
  ['flame', elements, 0, 54, 792, 352, 576],
  ['bolt', elements, 800, 59, 704, 336, 352],
  ['tornado', elements, 8, 414, 680, 560, 510],
  ['eruption', elements, 568, 396, 960, 576, 640],
]

for (const [name, sheet, left, top, width, height, size] of cuts) {
  const pixels = await sharp(sheet).extract({ left, top, width, height }).ensureAlpha().raw().toBuffer()

  for (let y = 0; y < height; y++) {
    const sourceY = top + y
    // The two lower sprites in the elements sheet are offset along a diagonal gutter.
    const gutter = sourceY < 600 ? 682 : sourceY < 690 ? 641 : 575
    for (let x = 0; x < width; x++) {
      const index = (y * width + x) * 4
      const outside = (name === 'tornado' && left + x >= gutter) || (name === 'eruption' && left + x < gutter)
      const r = pixels[index],
        g = pixels[index + 1],
        b = pixels[index + 2]
      const peak = Math.max(r, g, b)
      if (outside || peak < 8) {
        pixels.fill(0, index, index + 4)
        continue
      }
      // Convert emissive RGB to straight RGBA. Multiplication by alpha in the renderer
      // recovers the original RGB intensity and avoids black boxes or fringes on bright scenes.
      pixels[index] = Math.round((r * 255) / peak)
      pixels[index + 1] = Math.round((g * 255) / peak)
      pixels[index + 2] = Math.round((b * 255) / peak)
      pixels[index + 3] = peak
    }
  }
  const sprite = sharp(pixels, { raw: { width, height, channels: 4 } }).resize({
    width: size,
    kernel: 'lanczos3',
  })
  await encode(sprite, name)
}
await encode(sharp(portal).resize(512, 512), 'portal')
