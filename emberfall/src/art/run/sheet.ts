import type { Joint } from './rig'

// The binding files only use absolute M/L/Q/C/H/V/Z. Each curve lies inside
// the box of its endpoints and controls. Cropping to that box avoids drawing
// a whole transparent character-sized quad for every finger, boot and sash.
function bounds(path: string) {
  const xs: number[] = [],
    ys: number[] = []
  for (const [, cmd, values] of path.matchAll(/([A-Z])([^A-Z]*)/g)) {
    const points = values.match(/-?\d*\.?\d+/g)?.map(Number) ?? []
    if (cmd === 'H') xs.push(...points)
    else if (cmd === 'V') ys.push(...points)
    else points.forEach((n, i) => (i % 2 ? ys : xs).push(n))
  }
  const left = Math.floor(Math.min(...xs)),
    top = Math.floor(Math.min(...ys))
  const width = Math.ceil(Math.max(...xs)) - left,
    height = Math.ceil(Math.max(...ys)) - top
  return { left, top, width, height }
}

/** One small atlas per class, reused by both players and released with the
 * associated combat sheet. Preserve the original layer number after packing. */
export function pack(joints: Joint[]) {
  const cells = joints.map(({ cut, far }, index) => ({ cut, far, index, ...bounds(cut.clip), x: 0, y: 0 }))
  cells.sort((a, b) => b.height - a.height)
  const pad = 2,
    width = 512
  let x = pad,
    y = pad,
    bottom = 0
  for (const cell of cells) {
    if (x + cell.width + pad > width) {
      x = pad
      y = bottom + pad
    }
    cell.x = x
    cell.y = y
    x += cell.width + pad * 2
    bottom = Math.max(bottom, y + cell.height + pad)
  }
  return { width, height: bottom, cells }
}
