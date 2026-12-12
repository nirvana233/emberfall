import sharp from 'sharp'

/** Split on connected opaque regions rather than a regular grid.
 * Wide poses can extend past cell boundaries. */
export async function readSheet(path, { rows = 2, cols = 3 } = {}) {
  const {
    data,
    info: { width: w, height: h },
  } = await sharp(path).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const regions = new Uint16Array(w * h)
  const pending = new Uint32Array(w * h)
  const sprites = []
  let index = 0
  for (let start = 0; start < w * h; start++) {
    if (data[start * 4 + 3] < 70 || regions[start]) continue
    const label = ++index
    let minX = w,
      maxX = 0,
      minY = h,
      maxY = 0,
      area = 1
    regions[start] = label
    pending[0] = start
    for (let a = 0; a < area; a++) {
      const i = pending[a]
      const x = i % w,
        y = Math.floor(i / w)
      if (x < minX) minX = x
      if (y < minY) minY = y
      if (x > maxX) maxX = x
      if (y > maxY) maxY = y
      for (let j = y > 0 ? i - w : i; j <= i + w && j < w * h; j += w) {
        for (let k = j - Number(x > 0); k <= j + Number(x < w - 1); k++) {
          if (regions[k] || data[k * 4 + 3] < 70) continue
          regions[k] = label
          pending[area++] = k
        }
      }
    }
    if (area > 3000) sprites.push({ label, minX, minY, maxX, maxY, area })
  }
  // Sort by centre-y, then in rows from left to right
  sprites.sort((a, b) => a.minY + a.maxY - b.minY - b.maxY)
  const ordered = Array.from({ length: Math.ceil(sprites.length / cols) }, (_, r) =>
    sprites.slice(r * cols, r * cols + cols).sort((a, b) => a.minX + a.maxX - b.minX - b.maxX),
  ).flat()
  const cut = ({ label, minX, minY, maxX, maxY }) => {
    const raw = { width: maxX + 1 - minX, height: maxY + 1 - minY, channels: 4 }
    const buffer = Buffer.alloc(raw.width * raw.height * 4)
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const p = y * w + x
        if (regions[p] !== label) continue
        const q = ((y - minY) * raw.width + x - minX) * 4
        buffer[q] = data[4 * p]
        buffer[q + 1] = data[4 * p + 1]
        buffer[q + 2] = data[4 * p + 2]
        // Keep antialiasing at the silhouette and ensure all interior pixels stay opaque.
        buffer[q + 3] = Math.min(255, Math.round((data[p * 4 + 3] - 50) * 1.7))
      }
    }
    return sharp(buffer, { raw })
  }
  const expected = rows * cols
  return { ordered, expected, cut }
}
