import { execFileSync } from 'node:child_process'
import sharp from 'sharp'
import fs from 'node:fs'
import { createHash } from 'node:crypto'
import { cases, n, fps, fileName, crop } from './plan.mjs'
import { check, segment, replayFirst, slowFactor } from './joints.mjs'
sharp.concurrency(1)
const tag = process.argv[2] ?? 'new',
  file = 'Emberfall-Running-' + tag + '.mp4'
if (!/^[a-zA-Z0-9_-]+$/.test(tag)) throw Error('Invalid tag')
const snap = check(tag),
  styles = Object.keys(cases)
const run = (tool, args, options = {}) => execFileSync(tool, args, { maxBuffer: 2e7, ...options })
const info = JSON.parse(
  run('ffprobe', [
    '-loglevel',
    'error',
    '-select_streams',
    'v:0',
    '-show_entries',
    'stream=width,height,codec_name,pix_fmt,avg_frame_rate,nb_frames,duration:frame=pts_time:chapter=start_time,end_time:chapter_tags=title',
    '-of',
    'json',
    file,
  ]),
)
const { width, height, codec_name, pix_fmt, avg_frame_rate, nb_frames, duration } = info.streams[0]
const count = styles.length * segment
if (
  width !== 1920 ||
  height !== 1080 ||
  codec_name !== 'h264' ||
  pix_fmt !== 'yuv420p' ||
  avg_frame_rate !== '60/1' ||
  Number(nb_frames) !== count ||
  Number(duration) !== count / fps ||
  info.frames.length !== count ||
  info.chapters.length !== 8
)
  throw Error('Format or timing error')
for (const [i, f] of info.frames.entries())
  if (Math.abs(Number(f.pts_time) - i / fps) > 1e-6) throw Error('Bad timestamp ' + i)
const out = [],
  tests = []
for (const [c, style] of styles.entries()) {
  for (const slow of [false, true]) {
    const f = slow ? 84 : 40,
      cf = c * segment + (slow ? n : 0),
      g = cf + (slow ? (f - replayFirst) * slowFactor : f)
    const chapter = info.chapters[2 * c + (slow ? 1 : 0)]
    if (
      Math.abs(Number(chapter.start_time) - cf / fps) > 1e-6 ||
      !chapter.tags.title.includes(cases[style].char)
    )
      throw Error('Bad chapter ' + c)
    const png = run('ffmpeg', [
      '-v',
      'error',
      '-threads',
      '2',
      '-ss',
      String(g / fps),
      '-i',
      file,
      '-map',
      '0:v:0',
      '-frames:v',
      '1',
      '-f',
      'image2pipe',
      '-c:v',
      'png',
      '-',
    ])
    const decoded = sharp(png)
    const pane = async (right) =>
      decoded
        .clone()
        .extract({ left: (right ? 960 : 0) + 270, top: 352, width: 420, height: 440 })
        .removeAlpha()
        .raw()
        .toBuffer()
    const src = async (id) =>
      sharp('frames/' + id + '/' + style + '/' + fileName(f))
        .extract(
          slow
            ? { left: 462 - crop.left, top: 304 - crop.top, width: 456, height: 361 }
            : { left: 0, top: 3, width: 912, height: 722 },
        )
        .resize(960, 760, { fit: 'fill', kernel: 'lanczos3' })
        .extract({ left: 270, top: 192, width: 420, height: 440 })
        .removeAlpha()
        .raw()
        .toBuffer()
    const [L, R, A, B] = await Promise.all([pane(false), pane(true), src('old'), src(tag)])
    const mse = (x, y) => {
      let d = 0
      for (let i = 0; i < x.length; i += 3) {
        let delta =
          (x[i] - y[i]) * 0.213 + (x[i + 1] - y[i + 1]) * 0.715 + (x[i + 2] - y[i + 2]) * 0.072
        d += delta * delta
      }
      return (d * 3) / x.length
    }
    const match = [mse(L, A), mse(R, B), mse(L, B), mse(R, A)]
    if (match[0] > match[2] || match[1] > match[3] || Math.max(match[0], match[1]) > 85)
      throw Error('Pane mismatch ' + style + ' ' + g + ' ' + match)
    tests.push({ style, f, frame: g, slow, lumaMSE: match.map((x) => Math.round(100 * x) / 100) })
    out.push({
      input: await decoded.clone().resize(576, 324).png().toBuffer(),
      left: slow ? 580 : 0,
      top: 328 * c,
    })
  }
}
await sharp({ create: { width: 1156, height: 1308, channels: 3, background: '#0a101b' } })
  .composite(out)
  .jpeg({ quality: 95 })
  .toFile(tag + '-contact.jpg')
const sha256 = createHash('sha256').update(fs.readFileSync(file)).digest('hex')
const report = {
  file,
  sha256,
  bytes: fs.statSync(file).size,
  metadata: info.streams[0],
  chapters: info.chapters,
  snap,
  tests,
}
fs.writeFileSync(tag + '-verified.json', JSON.stringify(report, null, 2))
console.log(
  sha256,
  file,
  report.bytes,
  info.frames.length,
  'timestamps',
  info.chapters.length,
  'chapters.',
  tests.length,
  'paired decode checks passed',
)
