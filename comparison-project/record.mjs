// Drive the complete offline pipeline. Optional CLI paths are resolved from
// the caller's directory. Outputs are local to this comparison project.
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join, resolve } from 'node:path'

const root = fileURLToPath(new URL('.', import.meta.url))
const BEFORE_DIR = resolve(process.argv[2] || join(root, 'old'))
const AFTER_DIR = resolve(process.argv[3] || join(root, 'final'))
for (const directory of [BEFORE_DIR, AFTER_DIR]) {
  const path = join(directory, 'index.html')
  if (!existsSync(path)) throw Error('请把对应静态构建放在目录中，或传入构建路径。未找到 ' + path)
  if (!readFileSync(path, 'utf8').includes('./assets/index-'))
    throw Error('请使用打包构建后的完整 dist 目录。' + directory)
}
if (BEFORE_DIR === AFTER_DIR) throw Error('请分别指定旧版和新版的 dist 目录。')
for (const bin of ['ffmpeg', 'ffprobe']) execFileSync(bin, ['-version'], { stdio: 'ignore' })
const env = { ...process.env, BEFORE_DIR, AFTER_DIR, FRAMES: '', STRIDE: '' }
function run(script, ...args) {
  execFileSync(process.execPath, [join(root, script + '.mjs'), ...args], {
    cwd: root,
    stdio: 'inherit',
    env,
  })
}
run('capture', 'old')
run('capture', 'final')
run('titles')
run('render', 'final', 'film')
run('verify', 'final')
run('floor', 'final')
