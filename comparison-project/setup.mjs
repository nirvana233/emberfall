// Materialize two independent, byte-matched static builds. The shared assets
// are already in the standalone server folder, so the archive only needs
// the two old entry files. No application source files are changed.
import { fileURLToPath } from 'node:url'
import { cpSync, existsSync, readFileSync, realpathSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createHash } from 'node:crypto'

const root = fileURLToPath(new URL('.', import.meta.url))
const entry = process.argv[2] ? resolve(process.argv[2]) : resolve(root, '../Emberfall-server/dist')
if (!existsSync(entry)) throw Error('找不到独立服务器版的 dist 目录。' + entry)
const dist = realpathSync(entry)
const baseline = join(root, 'baseline')
const before = join(root, 'old'),
  after = join(root, 'final')
const oldScript = join('assets', 'index-CKxk0sHe.js')
const newScript = join('assets', 'index-H0bJPqyF.js')
function check(dir, old) {
  const expected = old
    ? [
        ['index.html', '5e716ab6486c2946c05d853333913d1a0d3477149288ef601283f2242ed787f0'],
        [oldScript, 'f1a1b6fa2e2429e0361805bd5889a92569284cb40239951c10196821aa5daf33'],
      ]
    : [
        ['index.html', 'c41be11bd24fd855cb3fbdb69f84b49297d3c6078212b0a033864f378b7b546a'],
        [newScript, '1b8c585314658e5862225c46bc4e13b884960449c3d896ae41210cae5ab661c9'],
      ]
  for (const [rel, digest] of expected) {
    const path = join(dir, rel)
    if (!existsSync(path)) throw Error('未找到静态构建入口文件 ' + path)
    if (createHash('sha256').update(readFileSync(path)).digest('hex') !== digest)
      throw Error('此文件与交付版不同，若使用自己的两版构建请直接指定两个路径录制。' + path)
  }
}
function complete(dir, old) {
  check(dir, old)
  if (existsSync(join(dir, old ? newScript : oldScript)))
    throw Error('两个版本的主脚本不能混放，检查目录 ' + dir)
  for (const rel of ['art', 'sound', 'assets', 'art/ui/portrait.webp']) {
    if (!existsSync(join(dir, rel))) throw Error('构建缺少游戏资源 ' + join(dir, rel))
  }
}
check(baseline, true)
complete(dist, false)
const options = { recursive: true, force: false, errorOnExist: true }
if (!existsSync(after)) cpSync(dist, after, options)
complete(after, false)
if (!existsSync(before)) {
  const skip = [join(dist, 'index.html'), join(dist, newScript)]
  cpSync(dist, before, { ...options, filter: (path) => !skip.includes(path) })
  for (const rel of ['index.html', oldScript]) cpSync(join(baseline, rel), join(before, rel), options)
}
complete(before, true)
console.log('录制用的两个版本已就绪。', before, after)
