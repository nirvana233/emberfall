import Phaser from 'phaser'

function canvas(
  scene: Phaser.Scene,
  name: string,
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
) {
  if (scene.textures.exists(name)) return
  const image = scene.textures.createCanvas(name, w, h)!
  draw(image.context)
  image.refresh()
}

/** Tiny reusable textures for trails, particles and projected shadows. */
export function atmosphereTextures(scene: Phaser.Scene) {
  for (const [key, center, mid] of [
    ['corona', 1, 0.28],
    ['shade', 0.83, 0.68],
    ['hot', 0.94, 0.63],
  ] as const) {
    canvas(scene, key, 128, 128, (ctx) => {
      const shade = key === 'shade',
        rgb = shade ? '16,10,26' : '255,255,255'
      const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
      g.addColorStop(0, 'rgba(' + rgb + ',' + center + ')')
      g.addColorStop(0.5, 'rgba(' + rgb + ',' + mid + ')')
      g.addColorStop(1, 'rgba(' + rgb + ',0)')
      ctx.fillStyle = g
      ctx.fillRect(0, 0, 128, 128)
    })
  }
  canvas(scene, 'spark', 32, 32, (ctx) => {
    ctx.fillStyle = 'white'
    ctx.beginPath()
    ctx.moveTo(16, 0)
    for (const [x, y] of [
      [18, 13],
      [32, 16],
      [18, 19],
      [16, 32],
      [14, 19],
      [0, 16],
      [14, 13],
    ])
      ctx.lineTo(x, y)
    ctx.fill()
  })
  // The magician carries a different focus for each equipment tier.
  const stones = [
    ['#5fbfff', '#2442bd'],
    ['#ef90ff', '#841bca'],
    ['#ffc74a', '#dc2817'],
    ['#7cffff', '#1b70cd'],
  ]
  stones.forEach(([light, dark], i) =>
    canvas(scene, 'focus-' + (i + 1), 96, 96, (ctx) => {
      ctx.translate(48, 48)
      const glow = ctx.createRadialGradient(0, 0, 11, 0, 0, 46)
      glow.addColorStop(0, '#fff6bc')
      glow.addColorStop(0.52, light + '77')
      glow.addColorStop(1, light + '00')
      ctx.fillStyle = glow
      ctx.fillRect(-48, -48, 96, 96)
      const stone = ctx.createRadialGradient(-4, -4, 0, 0, 0, 21)
      stone.addColorStop(0, '#ffffff')
      stone.addColorStop(0.33, light)
      stone.addColorStop(1, dark)
      ctx.beginPath()
      ctx.arc(0, 0, 20, 0, Math.PI * 2)
      ctx.strokeStyle = '#3d193a'
      ctx.lineWidth = 6
      ctx.stroke()
      ctx.fillStyle = stone
      ctx.fill()
      for (let j = 0; j < 1 + (i > 0 ? 1 : 0); j++) {
        ctx.beginPath()
        ctx.ellipse(0, 0, 33, 13, j ? 1.12 : -0.55, 0, Math.PI * 2)
        ctx.strokeStyle = '#692c46'
        ctx.lineWidth = 5
        ctx.stroke()
        ctx.strokeStyle = i === 3 ? '#acffff' : '#ffda69'
        ctx.lineWidth = 3
        ctx.stroke()
      }
      ctx.beginPath()
      for (let j = 0; j < 8; j++) {
        const a = (j * Math.PI) / 4,
          radius = j % 2 ? 5 : 16
        ctx.lineTo(Math.cos(a) * radius, Math.sin(a) * radius)
      }
      ctx.closePath()
      ctx.fillStyle = '#fffde2'
      ctx.fill()
      if (i >= 2)
        for (const d of [-1, 1]) {
          ctx.fillStyle = '#ffdd83'
          ctx.beginPath()
          ctx.moveTo(0, 23 * d)
          ctx.lineTo(5, 30 * d)
          ctx.lineTo(0, 43 * d)
          ctx.lineTo(-5, 30 * d)
          ctx.closePath()
          ctx.fill()
        }
    }),
  )
  const leaf = [
    '     1       ',
    '    21       ',
    '    112 1    ',
    ' 1 121112 3  ',
    ' 1112111233  ',
    ' 211211223 3 ',
    '  2112122333 ',
    '32112122233  ',
    '  33221223   ',
    '    3323333  ',
    '    33 43    ',
    '       4     ',
    '        4    ',
  ]
  const palettes = [
    ['', '#ff8e22', '#eb4310', '#a52512', '#8e2713'],
    ['', '#ffc53e', '#fa8315', '#d74b0c', '#692c13'],
    ['', '#ff645a', '#d6211c', '#8e1020', '#521111'],
    ['', '#e1fa38', '#8ecc29', '#438f12', '#336017'],
  ]
  palettes.forEach((palette, i) => {
    canvas(scene, 'leaf' + i, 13, 13, (ctx) => {
      leaf.forEach((row, y) =>
        [...row].forEach((pixel, x) => {
          if (pixel !== ' ') {
            ctx.fillStyle = palette[Number(pixel)]
            ctx.fillRect(x, y, 1, 1)
          }
        }),
      )
    })
    scene.textures.get('leaf' + i).setFilter(Phaser.Textures.FilterMode.NEAREST)
  })
  canvas(scene, 'pointer', 32, 20, (ctx) => {
    ctx.fillStyle = '#29170d'
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.lineTo(32, 0)
    ctx.lineTo(16, 20)
    ctx.fill()
    ctx.fillStyle = '#ffc13e'
    ctx.beginPath()
    ctx.moveTo(5, 2)
    ctx.lineTo(27, 2)
    ctx.lineTo(16, 16)
    ctx.fill()
    ctx.fillStyle = '#fff1ae'
    ctx.beginPath()
    ctx.moveTo(5, 2)
    ctx.lineTo(27, 2)
    ctx.lineTo(19, 6)
    ctx.lineTo(9, 6)
    ctx.fill()
  })
}
