// Package the game into a single portable HTML document. No service worker,
// browser extension, local server, network permission, or external CDN needed.
import { build } from 'esbuild'
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { dirname, extname, resolve } from 'node:path'

const target = resolve(process.argv[2] || 'build/Emberfall.html')
const bundle = await build({
  entryPoints: ['src/main.ts'],
  bundle: true,
  format: 'iife',
  minify: true,
  external: ['/art/*', '/fonts/*'],
  platform: 'browser',
  write: false,
  outdir: 'build',
  legalComments: 'inline',
  target: 'es2022',
})
const js = bundle.outputFiles.find((f) => f.path.endsWith('.js')).text
const css = bundle.outputFiles.find((f) => f.path.endsWith('.css')).text
const mime = {
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.json': 'application/json',
  '.mp3': 'audio/mpeg',
  '.woff2': 'font/woff2',
}
const records = {}
for (const file of (await readdir('public', { recursive: true })).sort()) {
  const name = file.replaceAll('\\', '/')
  if (!mime[extname(file)]) continue
  records[name] = [mime[extname(file)], (await readFile('public/' + file)).toString('base64')]
}
// This function is serialized as part of the document. Decode individual
// assets lazily. All users of one asset share one Blob URL for the page.
function portable(data, style) {
  const cache = new Map()
  const file = (globalThis.emberfallFile = (name) => {
    if (!cache.has(name)) {
      if (!data[name]) throw new Error('Unknown bundled asset ' + name)
      const [type, encoded] = data[name]
      let raw
      if (Uint8Array.fromBase64) raw = Uint8Array.fromBase64(encoded)
      else {
        const chars = atob(encoded)
        raw = new Uint8Array(chars.length)
        for (let i = 0; i < chars.length; i++) raw[i] = chars.charCodeAt(i)
      }
      cache.set(name, URL.createObjectURL(new Blob([raw], { type })))
      delete data[name]
    }
    return cache.get(name)
  })
  const sheet = document.createElement('style')
  sheet.textContent = style.replace(/url\(["']?\/(.*?)["']?\)/g, (_, name) => 'url("' + file(name) + '")')
  document.head.appendChild(sheet)
  const icon = document.createElement('link')
  icon.rel = 'icon'
  icon.href = file('art/icons/weapon3.webp')
  document.head.appendChild(icon)
}
const licence = await readFile('public/THIRD_PARTY_NOTICES.txt', 'utf8')
let html = await readFile('index.html', 'utf8')
html = html.replace(/\s*<link[^>]*>/g, '').replace(/\s*<script type="module"[^>]*><\/script>/, '')
const boot =
  '(' + portable.toString() + ')(' + JSON.stringify(records) + ',' + JSON.stringify(css) + ');\n' + js
const executable = '<script>' + boot.replace(/<\/script/gi, '<\\/script') + '</script>'
html = html.replace(
  '</body>',
  () => executable + '\n<!--\n' + licence.replaceAll('-->', '-- >') + '\n-->\n</body>',
)
await mkdir(dirname(target), { recursive: true })
await writeFile(target, html)
console.log(
  'Portable game saved at ' +
    target +
    ' · ' +
    Object.keys(records).length +
    ' resources · ' +
    (Buffer.byteLength(html) / 1048576).toFixed(1) +
    ' MiB',
)
