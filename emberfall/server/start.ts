import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { createReadStream, existsSync } from 'node:fs'
import { extname, join, resolve } from 'node:path'
import { gzipSync } from 'node:zlib'
import { attachRooms } from './rooms'

const mime: Record<string, string> = {
  '.mp3': 'audio/mpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.css': 'text/css; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
}
const compressed = new Map<string, Buffer>()
const root = resolve(process.env.WEB_ROOT || 'dist')
if (!existsSync(join(root, 'index.html')))
  throw new Error('Build the game with npm run build before starting it.')
const server = createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Referrer-Policy', 'same-origin')
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' }).end()
    return
  }
  let path: string
  try {
    path = decodeURIComponent(new URL(req.url || '/', 'http://localhost').pathname)
  } catch {
    res.writeHead(400).end()
    return
  }
  if (path === '/') path = '/index.html'
  const ext = extname(path)
  if (!mime[ext] || !/^\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+\.[A-Za-z0-9]+$/.test(path)) {
    res.writeHead(404).end()
    return
  }
  const file = join(root, path)
  try {
    const meta = await stat(file)
    if (!meta.isFile()) throw new Error()
    const id = 'W/"' + meta.size + '-' + Math.trunc(meta.mtimeMs) + '"'
    res.setHeader('Content-Type', mime[ext])
    res.setHeader(
      'Cache-Control',
      path.startsWith('/assets/') ? 'public,max-age=31536000,immutable' : 'no-cache',
    )
    res.setHeader('ETag', id)
    res.setHeader('Vary', 'Accept-Encoding')
    if (req.headers['if-none-match'] === id) {
      res.writeHead(304).end()
      return
    }
    if (
      ['.js', '.css', '.json', '.html'].includes(ext) &&
      /\bgzip\b/.test(req.headers['accept-encoding'] || '')
    ) {
      if (!compressed.has(file + id)) compressed.set(file + id, gzipSync(await readFile(file), { level: 6 }))
      const bytes = compressed.get(file + id)!
      res.setHeader('Content-Encoding', 'gzip')
      res.setHeader('Content-Length', bytes.byteLength)
      res.end(req.method === 'HEAD' ? undefined : bytes)
    } else {
      res.setHeader('Content-Length', meta.size)
      if (req.method === 'HEAD') {
        res.end()
        return
      }
      createReadStream(file)
        .on('error', () => res.destroy())
        .pipe(res)
    }
  } catch {
    res.writeHead(404).end()
  }
})
attachRooms(server)
server.listen(Number(process.env.PORT || 3000), process.env.HOST || '0.0.0.0', () => {
  const addr = server.address()
  if (addr && typeof addr === 'object') console.log('Emberfall | http://localhost:' + addr.port)
})
