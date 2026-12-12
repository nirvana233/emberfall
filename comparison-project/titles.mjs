import sharp from 'sharp'
import fs from 'node:fs'
import { cases } from './plan.mjs'
sharp.concurrency(1)
const W = 1920,
  H = 160
fs.mkdirSync('plates', { recursive: true })
const color = { old: '#dde6f4', new: '#ffdb98', trim: '#ac8354' }
const defs = `
<defs>
 <linearGradient id="ink" x1=".15" y1="0" x2=".72" y2="1"><stop stop-color="#111923"/><stop offset=".5" stop-color="#121724"/><stop offset="1" stop-color="#0a101b"/></linearGradient>
 <linearGradient id="sun" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#fff8e5"/><stop offset=".55" stop-color="#ffe0a4"/><stop offset="1" stop-color="#e3a95c"/></linearGradient>
 <linearGradient id="edge"><stop stop-color="#644c39"/><stop offset=".25" stop-color="#bea47a"/><stop offset=".5" stop-color="#f9da9a"/><stop offset=".75" stop-color="#b79564"/><stop offset="1" stop-color="#674e35"/></linearGradient>
 <radialGradient id="blue"><stop stop-color="#2e526b" stop-opacity=".42"/><stop offset="1" stop-color="#122a43" stop-opacity="0"/></radialGradient>
 <radialGradient id="warm"><stop stop-color="#926438" stop-opacity=".24"/><stop offset="1" stop-color="#55331f" stop-opacity="0"/></radialGradient>
 <pattern id="lines" width="8" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(38)"><line x1="0" y1="0" x2="0" y2="12" stroke="#fff" opacity=".022" stroke-width="1"/></pattern>
 <linearGradient id="btn" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#263242"/><stop offset="1" stop-color="#111825"/></linearGradient>
 <linearGradient id="btnHot" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#ffedb7"/><stop offset="1" stop-color="#e3ad60"/></linearGradient>
</defs>`
const bg = `<rect width="1920" height="160" fill="url(#ink)"/><ellipse cx="310" cy="140" rx="720" ry="290" fill="url(#blue)"/><ellipse cx="1520" cy="0" rx="660" ry="240" fill="url(#warm)"/><rect width="1920" height="160" fill="url(#lines)"/>`
const family = { serif: 'Noto Serif CJK SC', sans: 'Noto Sans CJK SC', mono: 'DejaVu Sans Mono' }
function text(s, x, y, size, fill, face = 'serif', weight = 700, anchor = 'middle', tracking = 0) {
  return `<text x="${x}" y="${y}" font-family="${family[face]}" font-size="${size}" fill="${fill}" text-anchor="${anchor}" font-weight="${weight}" letter-spacing="${tracking}">${s}</text>`
}
const diamond = (x, y, r, c, fill = 'none', sw = 1.5) =>
  `<path d="M${x} ${y - r}l${r} ${r} -${r} ${r} -${r} -${r}z" fill="${fill}" stroke="${c}" stroke-width="${sw}"/>`
const line = (x1, x2, y, c, w = 1) => `<path d="M${x1} ${y}H${x2}" stroke="${c}" stroke-width="${w}"/>`
const svg = (body) =>
  Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${defs}${body}</svg>`)
function streamer(x, y, width, col) {
  return [-1, 1]
    .map(
      (s) =>
        `<g transform="translate(${x} ${y})scale(${s} 1)">${diamond(width, 0, 4, col, col)}<path fill="${col}" d="M${width + 7} -1.5l118 1.5-118 1.5Z"/></g>`,
    )
    .join('')
}
function key(x, d, active) {
  const ink = active ? '#352315' : '#8292a7'
  return `<g transform="translate(${x} 79)scale(${d} 1)">
  <rect x="-40" y="-30" width="80" height="64" fill="#050a11" rx="10"/>
  <rect x="-40" y="-34" width="80" height="64" rx="10" fill="url(#${active ? 'btnHot' : 'btn'})" stroke="${active ? '#ffe5ad' : '#667386'}" stroke-width="2"/>
  <path d="M-17 -2h34M4 -15L17 -2 4 11" fill="none" stroke="${ink}" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>
 </g>`
}
for (const [i, style] of Object.keys(cases).entries()) {
  const o = cases[style],
    folder = style === 'wind' ? 'ui' : style
  const size = 108,
    r = size / 2
  const mask = Buffer.from(
    `<svg width="${size}" height="${size}"><circle cx="${r}" cy="${r}" r="${r}" fill="white"/></svg>`,
  )
  const portrait = await sharp((process.env.BEFORE_DIR || 'old') + '/art/' + folder + '/portrait.webp')
    .resize(size, size)
    .composite([{ input: mask, blend: 'dest-in' }])
    .png()
    .toBuffer()
  for (const slow of [false, true]) {
    const heading = `${bg}
   <circle cx="112" cy="78" r="60" fill="#090f18" stroke="#876d51" stroke-width="1.5"/>
   <circle cx="112" cy="78" r="56" fill="#101a27" stroke="url(#sun)" stroke-width="3"/>
   ${text(o.char, 201, 74, 48, '#fff7e9', 'serif', 700, 'start', 3)}
   ${text(o.job + '  ·  ' + o.loc, 203, 118, 26, '#bfcbdc', 'sans', 400, 'start', 1)}
   ${text('烬刃', 793, 96, 52, 'url(#sun)', 'serif', 700, 'middle', 3)}
   ${diamond(887, 78, 11, '#a58153')}${diamond(887, 78, 5, '#ebc088', '#ebc088')}
   ${text('跑步动作对比', 1073, 95, 46, '#fff8eb', 'serif', 700, 'middle', 4)}
   ${text(slow ? '0.25×' : '1×', 1550, 92, 37, slow ? '#ffdc97' : '#fcf1da', 'sans', 700, 'end')}
   ${text(slow ? '慢放特写' : '原速', 1570, 91, 34, slow ? '#ffdc97' : '#fcf1da', 'sans', 700, 'start')}
   <path d="M1745 53V104" stroke="#786954" stroke-width="1.6"/>
   ${text('0' + (i + 1), 1807, 90, 34, '#ffe8bd', 'mono', 700, 'end')}${text('/ 04', 1815, 89, 23, '#b0b5c0', 'mono', 400, 'start')}
   ${line(0, 1920, 158.5, 'url(#edge)', 3)}`
    await sharp(svg(heading))
      .composite([{ input: portrait, left: 112 - r, top: 78 - r }])
      .removeAlpha()
      .png()
      .toFile('plates/' + style + (slow ? '-slow' : '-full') + '.png')
  }
}
for (const dir of [-1, 0, 1]) {
  const footer = `${bg}
  ${line(0, 1920, 1.5, 'url(#edge)', 3)}
  ${streamer(480, 78, 113, '#788799')}
  ${text('修改前', 480, 94, 45, color.old, 'sans', 700, 'middle', 6)}
  ${key(911, -1, dir === -1)}${key(1009, 1, dir === 1)}
  ${streamer(1440, 78, 113, '#b3976a')}
  ${text('修改后', 1440, 94, 45, color.new, 'sans', 700, 'middle', 6)}
  ${line(0, 1920, 1076 - 920, '#27313d', 8)}`
  await sharp(svg(footer))
    .removeAlpha()
    .png()
    .toFile('plates/foot-' + dir + '.png')
}
