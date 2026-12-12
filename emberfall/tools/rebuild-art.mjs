/**
 * Build the image assets from the optional source art archive.
 * Each job runs separately, so large source sheets can be reclaimed early.
 * Pass another directory if artwork/ isn't a sibling of emberfall/.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const dir = resolve(process.argv[2] || join(root, '../artwork'))
const artists = ['hero', 'frost', 'thunder', 'astral']
const groups = [...artists, 'foes', 'tide']
const jobs = []
const add = (task, ...args) => jobs.push([join('tools', task + '.mjs'), ...args])
const source = (...parts) => join(dir, ...parts)
for (const group of groups) add(group + '/pack', source(group))
for (const group of artists) add(group + '/panels', source(group))
for (const name of ['skills', 'support', 'worn', 'relics', 'utility'])
  add('icons/pack', name, source('icons', name + '.png'))
add('icons/vfx', ...['crescents', 'elements', 'portal'].map((name) => source('icons', name + '.png')))
for (const group of ['frost', 'thunder', 'astral']) {
  for (const type of ['icons', 'vfx']) add('icons/' + group + '-' + type, source(group + 'icons'))
}
add('blessings/pack', source('blessings', 'sheet.png'))
add('arena-icons/pack', source('arenaicons', 'sheet.png'))
add('places/pack', source('places'))

for (const input of new Set(jobs.flat().filter((item) => item.startsWith(dir)))) {
  if (!existsSync(input))
    throw Error('Missing original artwork at ' + input + '\nUsage: npm run art -- ../artwork')
}
for (const [i, job] of jobs.entries()) {
  console.log('[' + (i + 1) + '/' + jobs.length + '] ' + job[0])
  execFileSync(process.execPath, job, { cwd: root, stdio: 'inherit' })
}
console.log(
  'Completed ' +
    readdirSync(join(root, 'public/art'), { recursive: true, withFileTypes: true }).filter((e) => e.isFile())
      .length +
    ' art files.',
)
