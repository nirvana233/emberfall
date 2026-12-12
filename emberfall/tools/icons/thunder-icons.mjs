// Pack gauntlet and storm ability icons. Input: path to the thundericons directory.
import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const source = process.argv[2]
if (!source) throw new Error('Expected the directory containing skills.png and gear.png')
const target = fileURLToPath(new URL('../../public/art/icons/', import.meta.url))
await mkdir(target, { recursive: true })

const sheets = {
  skills: ['trise', 'trush', 'tspin', 'tslam', 'twave', 'tultimate'],
  gear: ['gauntlet1', 'gauntlet2', 'gauntlet3', 'gauntlet4'],
}
for (const [sheet, keys] of Object.entries(sheets)) {
  const file = join(source, sheet + '.png')
  const { width, height } = await sharp(file).metadata()
  const columns = keys.length / 2
  const side = height / 2
  if (width !== side * columns || !Number.isInteger(side)) throw new Error('Check dimensions of ' + file)
  await Promise.all(
    keys.map(async (name, i) => {
      // Keep the perimeter of each tile a few pixels clear of its neighbors.
      const left = (i % columns) * side + 2
      const top = Math.floor(i / columns) * side + 2
      await sharp(file)
        .extract({ left, top, width: side - 4, height: side - 4 })
        .resize(256, 256, { kernel: 'lanczos3' })
        .webp({ quality: 96, effort: 6, smartSubsample: true })
        .toFile(join(target, name + '.webp'))
    }),
  )
}
