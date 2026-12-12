// Usage: node tools/icons/astral-icons.mjs ../artwork/astralicons
import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const source = process.argv[2]
if (!source) throw new Error('Supply the directory containing skills.png and gear.png')
const target = fileURLToPath(new URL('../../public/art/icons/', import.meta.url))
await mkdir(target, { recursive: true })

const skills = ['mrise', 'mrush', 'mspin', 'mslam', 'mwave', 'multimate']
const skillSheet = join(source, 'skills.png')
const gearSheet = join(source, 'gear.png')
const u = await sharp(skillSheet).metadata(),
  g = await sharp(gearSheet).metadata()
if (u.width !== 1536 || u.height !== 1024 || g.width !== 1254 || g.height !== 1254) {
  throw new Error('Check the original astral sheet dimensions')
}
const save = (img, name) =>
  img
    .resize(256, 256, { kernel: 'lanczos3' })
    .webp({ quality: 96, effort: 6, smartSubsample: true })
    .toFile(join(target, name + '.webp'))

for (const [i, name] of skills.entries()) {
  const left = (i % 3) * 512 + 2,
    top = Math.floor(i / 3) * 512 + 2
  await save(sharp(skillSheet).extract({ left, top, width: 508, height: 508 }), name)
}

// The focus artwork has two rows of unequal height. Pad with edge pixels to
// keep the orbs round, and leave room for the crests in a beveled inventory slot.
for (let i = 0; i < 4; i++) {
  const left = i % 2 === 0 ? 1 : 628
  const top = i < 2 ? 1 : 547
  const width = 625,
    height = i < 2 ? 544 : 706
  const side = Math.max(width, height) + 24
  const padX = Math.floor((side - width) / 2),
    padY = Math.floor((side - height) / 2)
  const padded = await sharp(gearSheet)
    .extract({ left, top, width, height })
    .extend({
      left: padX,
      right: side - width - padX,
      top: padY,
      bottom: side - height - padY,
      extendWith: 'copy',
    })
    .png()
    .toBuffer()
  await save(sharp(padded), 'focus' + (i + 1))
}
