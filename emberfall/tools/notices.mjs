/** Regenerate runtime notices after updating a dependency or a font. */
import { readFile, writeFile } from 'node:fs/promises'

const blocks = ['烬刃 · 苍穹遗迹\nEmberfall — Third-party notices']
const read = async (file) => (await readFile(file, 'utf8')).replaceAll('\r\n', '\n').trim()
function add(title, text) {
  blocks.push(title + '\n' + '='.repeat(title.length) + '\n\n' + text)
}
for (const [name, file] of [
  ['phaser', 'LICENSE.md'],
  ['eventemitter3', 'LICENSE'],
  ['ws', 'LICENSE'],
]) {
  const base = 'node_modules/' + name + '/'
  const { version } = JSON.parse(await read(base + 'package.json'))
  add(name + ' ' + version, await read(base + file))
}
for (const [label, path, marker] of [
  ['Matter.js', 'physics/matter-js/lib/license.js', 'Liam Brummitt'],
  ['Earcut', 'geom/polygon/Earcut.js', '2016, Mapbox'],
  ['Simplify.js', 'geom/polygon/Simplify.js', '2017, Vladimir Agafonkin'],
]) {
  const source = await read('node_modules/phaser/src/' + path)
  const comment = source.match(/\/\*[\s\S]*?\*\//g)?.find((value) => value.includes(marker))
  if (!comment) throw Error('Review embedded licence of ' + label)
  add(
    label + ' (part of Phaser)',
    comment
      .replace(/^\/\*+|\*\/$/g, '')
      .replace(/^\s*?\* ?/gm, '')
      .trim(),
  )
}
for (const [name, file] of [
  ['Ma Shan Zheng (subset)', 'brush'],
  ['Ember Numerals (subset derived from Russo One)', 'russo'],
  ['Noto Sans CJK SC (subset, Debian distribution notices)', 'noto'],
])
  add(name, await read('public/fonts/' + file + '.LICENSE'))
await writeFile('public/THIRD_PARTY_NOTICES.txt', blocks.join('\n\n\n') + '\n')
console.log('Included ' + (blocks.length - 1) + ' third-party notices.')
