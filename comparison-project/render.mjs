import fs from 'node:fs'
import { join } from 'node:path'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import sharp from 'sharp'
import { cases, crop, control, n, fileName, fps } from './plan.mjs'
import { read, check, replayFirst, replayCount, slowFactor, segment } from './joints.mjs'
sharp.concurrency(1)
sharp.cache(false)
const args = process.argv.slice(2),
  tag = args.shift() ?? 'new',
  mode = args.shift() ?? 'film'
const styles = args.length ? args : Object.keys(cases)
const sample = mode === 'sample'
if (!/^[a-zA-Z0-9_-]+$/.test(tag) || !styles.every((v) => cases[v]))
  throw Error('Usage: node render.mjs <tag> [film|sample] [wind frost thunder astral]')
if (!sample && tag === 'old') throw Error('Expected the revised build')
if (tag !== 'old') check(tag, 'old', styles)
const W = 1920,
  H = 1080,
  panelHeight = 760,
  hw = W / 2,
  header = 160,
  footer = 160
const shrunk = { width: 456, height: 361, left: 462 - crop.left, top: 304 - crop.top }
const wide = { width: 912, height: 722, left: 0, top: 3 }
const raw = { width: W, height: H, channels: 3 }
const plate = (name) =>
  sharp('plates/' + name + '.png')
    .removeAlpha()
    .raw()
    .toBuffer()
const panel = (id, style, f, slow) =>
  sharp(join('frames', id, style, fileName(f)))
    .extract(slow ? shrunk : wide)
    .resize(hw, panelHeight, { fit: 'fill', kernel: 'lanczos3' })
    .removeAlpha()
    .raw()
    .toBuffer()
const dir = (f) => (control(f)[0] === 'ArrowRight' ? 1 : control(f)[0] === 'ArrowLeft' ? -1 : 0)
const lower = { '-1': await plate('foot--1'), 0: await plate('foot-0'), 1: await plate('foot-1') }
const split = Buffer.from('8165451419230a101b0a101b0a101b0a101b141923977552', 'hex')
function frame(title, bottom, a, b, t, style) {
  const dst = Buffer.allocUnsafe(W * H * 3)
  title.copy(dst)
  lower[bottom].copy(dst, (H - footer) * W * 3)
  let d = header * W * 3
  for (let y = 0; y < panelHeight; y++) {
    a.copy(dst, d, y * hw * 3, (y + 1) * hw * 3)
    b.copy(dst, d + hw * 3, y * hw * 3, (y + 1) * hw * 3)
    split.copy(dst, d + hw * 3 - split.length / 2)
    d += W * 3
  }
  const count = Math.max(1, Math.round(((Object.keys(cases).indexOf(style) + t / segment) * W) / 4))
  const progres = Buffer.from('d0a66a', 'hex')
  for (let y = H - 8; y < H; y++) dst.fill(progres, y * W * 3, (y * W + count) * 3)
  for (let j = 1; j < 4; j++)
    for (let y = H - 8; y < H; y++) dst.fill(0x10, (y * W + j * 480 - 3) * 3, (y * W + j * 480 + 3) * 3)
  return dst
}
const log = (...v) => console.log(new Date().toISOString().slice(11, 19), ...v)
if (sample) fs.mkdirSync('samples', { recursive: true })
const final = 'Emberfall-Running-' + tag + '.mp4'
const meta = [
  ';FFMETADATA1',
  'title=烬刃 · 跑步动作对比',
  'comment=同一关卡、相同按键。原速和四分之一速特写。',
]
for (const [i, style] of styles.entries()) {
  for (const [j, s] of ['原速', '慢放特写'].entries())
    meta.push(
      '[CHAPTER]',
      'TIMEBASE=1/' + fps,
      'START=' + (i * segment + (j ? n : 0)),
      'END=' + (i * segment + (j ? segment : n)),
      'title=' + cases[style].char + ' · ' + s,
    )
}
fs.writeFileSync('chapters.txt', meta.join('\n') + '\n')
const argsFF = [
  '-hide_banner',
  '-loglevel',
  'error',
  '-y',
  '-f',
  'rawvideo',
  '-pixel_format',
  'rgb24',
  '-video_size',
  W + 'x' + H,
  '-framerate',
  String(fps),
  '-i',
  'pipe:0',
  '-i',
  'chapters.txt',
  '-map',
  '0:v:0',
  '-map_metadata',
  '1',
  '-map_chapters',
  '1',
  '-an',
  '-filter_threads',
  '1',
  '-vf',
  'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p',
  '-color_primaries',
  'bt709',
  '-color_trc',
  'bt709',
  '-colorspace',
  'bt709',
  '-color_range',
  'tv',
  '-c:v',
  'libx264',
  '-threads',
  '3',
  '-crf',
  '15.5',
  '-preset',
  'fast',
  '-tune',
  'animation',
  '-g',
  '120',
  '-keyint_min',
  '1',
  '-force_key_frames',
  'chapters',
  '-movflags',
  '+faststart',
  final,
]
const enc = sample ? null : spawn('ffmpeg', argsFF, { stdio: ['pipe', 'inherit', 'inherit'] })
const closed = enc ? once(enc, 'close') : null
let count = 0
try {
  for (const style of styles) {
    read('old', style)
    for (const slow of [false, true]) {
      const title = await plate(style + (slow ? '-slow' : '-full'))
      const first = slow ? replayFirst : 0,
        len = slow ? replayCount : n,
        step = slow ? slowFactor : 1

      for (let i = 0; i < len; i++) {
        const f = first + i,
          base = (slow ? n : 0) + i * step
        if (sample && ![0, 12, 29, 51, 103, 141, 145, 160, 216].includes(i)) continue
        const [a, b] = await Promise.all([panel('old', style, f, slow), panel(tag, style, f, slow)])
        const dst = frame(title, dir(f), a, b, base + (slow ? 4 : 1), style)
        if (sample) {
          await sharp(dst, { raw })
            .jpeg({ quality: 95 })
            .toFile('samples/' + style + (slow ? '-slow-' : '-full-') + f + '.jpg')
          continue
        }
        for (let j = 0; j < step; j++) {
          if (!enc.stdin.write(dst)) await once(enc.stdin, 'drain')
          count++
        }
      }
      log(tag, style, slow ? 'close' : 'normal', count)
    }
  }
} finally {
  enc?.stdin.end()
}
if (closed) {
  const [code] = await closed
  if (code || count !== styles.length * segment) throw Error('Render failed ' + code + ' ' + count)
  log(final, fs.statSync(final).size, 'bytes')
}
