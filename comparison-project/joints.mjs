import fs from 'node:fs'
import { join } from 'node:path'
import { cases, control, crop, fileName, n, fps } from './plan.mjs'
export const replayFirst = 62,
  replayCount = 48,
  slowFactor = 4,
  segment = n + replayCount * slowFactor
export function check(tag, base = 'old', styles = Object.keys(cases)) {
  const take = []
  for (const style of styles) {
    const old = read(base, style),
      nu = read(tag, style)
    if (old.sha === nu.sha) throw Error('Expected different builds')
    let maxD = 0,
      cam = 0,
      drift = [],
      first = null
    for (let i = 0; i < n; i++) {
      const a = old.frames[i],
        b = nu.frames[i],
        x = Math.abs(a.x - b.x),
        c = Math.abs(a.scroll - b.scroll)
      maxD = Math.max(maxD, x)
      cam = Math.max(cam, c)
      if (x > 0.51 || c > 0.51) {
        drift.push(i)
        first ??= [i, a.x, b.x, a.scroll, b.scroll]
      }
    }
    if (drift.length) throw Error('Position mismatch at ' + style + ' ' + JSON.stringify(first))
    console.log(style, n, 'paired frames, maximum ground drift', maxD, 'camera', cam)
    take.push({ style, old: old.bundle, new: nu.bundle, maxD, cam })
  }
  return take
}
export function read(tag, style) {
  const root = join('frames', tag, style)
  const m = JSON.parse(fs.readFileSync(join(root, 'capture.json')))
  if (
    m.end !== n ||
    m.stride !== 1 ||
    m.errors.length ||
    m.ready.char !== cases[style].char ||
    m.ready.loc !== cases[style].loc ||
    m.records.length !== n ||
    JSON.stringify(m.crop) !== JSON.stringify(crop)
  )
    throw Error('Bad shot data ' + root)
  const speed = style === 'thunder' ? 8.12 : 7.25
  let start
  const frames = m.records.map((r, i) => {
    if (
      !r.snap ||
      r.f !== i ||
      !fs.existsSync(join(root, fileName(i))) ||
      Math.abs(r.clock - m.ready.clock - (i + 1) / fps) > 1e-6 ||
      JSON.stringify(r.keys) !== JSON.stringify(control(i))
    )
      throw Error('Missing sample ' + root + ' frame ' + i)
    const shade = r.draws.find((d) => d[1] === 591 && d[4] === 128 && d[3] === 0.25)
    const path = r.draws.find((d) => Math.abs(d[1] - 471) < 0.001 && d[4] === 1774)
    if (!shade || !path) throw Error('Missing anchors ' + root + ' frame ' + i)
    const x = shade[0],
      scroll = -path[0] - 12,
      world = x + scroll
    if (i === 0) start = world
    const exp =
      start + speed * (Math.max(0, Math.min(i - 11, 132)) - Math.max(0, Math.min(i - 143, 66)))
    if (Math.abs(world - exp) > 1.01)
      throw Error('Frame timing ' + root + ' ' + i + ' ' + world + ' expect ' + exp)
    return { x, scroll, world }
  })
  return { frames, bundle: m.bundle, sha: m.sha, stage: m.stage }
}
