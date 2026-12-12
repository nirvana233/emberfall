// Contact sheet from the original game canvases. Draw the same vertical
// marker on the bridge in each image, compensating for horizontal scroll.
import sharp from 'sharp'
import { read } from './joints.mjs'
import { fileName, crop } from './plan.mjs'
const tag = process.argv[2] || 'final'
const W = 1280,
  H = 1504,
  width = 272,
  height = 108,
  ref = 920,
  floor = 592
const left = [66, 670],
  column = width * 2,
  start = 220,
  advance = 230
const gold = '#ffde9f',
  white = '#f6f4ee',
  silver = '#bccada',
  aqua = '#57f1df'
const text = (
  str,
  x,
  y,
  size,
  fill = white,
  weight = 400,
  anchor = 'middle',
  family = 'Noto Sans CJK SC',
) =>
  '<text font-family="' +
  family +
  '" x="' +
  x +
  '" y="' +
  y +
  '" text-anchor="' +
  anchor +
  '" font-size="' +
  size +
  '" font-weight="' +
  weight +
  '" fill="' +
  fill +
  '">' +
  str +
  '</text>'
const svg = (w, h, body) =>
  Buffer.from(
    '<svg width="' + w + '" height="' + h + '" xmlns="http://www.w3.org/2000/svg">' + body + '</svg>',
  )
const style = `<defs><linearGradient id="ink" x1=".13" y1="0" x2=".7" y2=".75"><stop stop-color="#1a2939"/><stop offset=".56" stop-color="#101825"/><stop offset="1" stop-color="#0e141d"/></linearGradient><linearGradient id="edge"><stop stop-color="#7f6547"/><stop offset=".45" stop-color="#e5c496"/><stop offset="1" stop-color="#755f47"/></linearGradient></defs>
 <rect width="${W}" height="${H}" fill="url(#ink)"/>
 <path d="M66 132H1214" stroke="url(#edge)" stroke-width="2"/>
 <path d="M640 166V1356" stroke="#3a4956" stroke-width="1.5"/>
 <path d="M640 121l11 11 -11 11 -11 -11Z" fill="#101a25" stroke="#e7c48f" stroke-width="2"/>
 <path d="M640 127l5 5 -5 5 -5 -5Z" fill="#ffe0a4"/>
 ${text('苍岚的落脚动作', 66, 86, 53, white, 700, 'start', 'Noto Serif CJK SC')}
 ${text('落枫长桥  ·  实机逐帧对比', 1214, 81, 30, gold, 400, 'end')}
 ${text('修改前', 338, 193, 38, silver, 700)}
 ${text('修改后', 942, 193, 38, gold, 700)}
 <path d="M66 1383H1214" stroke="#405061" stroke-width="1"/>
 <path d="M72 1414V1441" stroke="${aqua}" stroke-width="4"/>
 ${text('青线固定在桥面同一位置，刻度间隔为游戏画布上的 20 像素。', 94, 1437, 27, white, 400, 'start')}
 ${text('每秒 60 帧，隔一帧取样。约 0.13 秒内，角色向右移动 58 像素。', 94, 1478, 25, silver, 400, 'start')}`
const layers = []
for (const [j, dir] of ['old', tag].entries()) {
  const { frames } = read(dir, 'wind')
  for (let i = 0; i < 5; i++) {
    const f = 67 + i * 2
    const pixels = {
      left: ref - crop.left - frames[f].scroll - width / 2,
      top: floor - crop.top - 76,
      width,
      height,
    }
    const panel = await sharp('frames/' + dir + '/wind/' + fileName(f))
      .extract(pixels)
      .resize(column, height * 2, { fit: 'fill' })
      .png()
      .toBuffer()
    const axis = Array.from(
      { length: 13 },
      (_, k) => 'M' + (32 + 40 * k) + ' 176v' + (k === 6 ? 17 : 10),
    ).join('')
    const overlay = svg(
      column,
      height * 2,
      `
     <rect x="10" y="10" width="112" height="39" rx="6" fill="#081120" opacity=".84"/>
     ${text('第 ' + f + ' 帧', 66, 38, 22, white, 700)}
     <path d="M272 0V216" stroke="#092126" opacity=".48" stroke-width="5"/>
     <path d="M272 0V216" stroke="${aqua}" stroke-width="2"/>
     <path d="${axis}" stroke="#102126" stroke-width="4" opacity=".66"/>
     <path d="${axis}" stroke="#fdf6df" stroke-width="2"/>
     <rect width="543" height="215" x=".5" y=".5" fill="none" stroke="#c8a36f" opacity=".50"/>`,
    )
    const pos = { left: left[j], top: start + advance * i }
    layers.push({ ...pos, input: panel }, { ...pos, input: overlay })
  }
}
await sharp(svg(W, H, style))
  .composite(layers)
  .jpeg({ quality: 95, chromaSubsampling: '4:4:4' })
  .toFile('Emberfall-Footwork.jpg')
