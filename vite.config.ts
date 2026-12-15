import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import materialInstallPlugin from './src/dev/materialInstallPlugin.js'
import { createReadStream, existsSync } from 'node:fs'
import { resolve, sep } from 'node:path'
import type { Plugin } from 'vite'

function localMaterialLibrary(): Plugin {
  const root = resolve(process.cwd(), 'material-library/assets')
  const serve = (middlewares: { use: (fn: (req: any, res: any, next: () => void) => void) => void }) => {
    middlewares.use((req, res, next) => {
      const pathname = (req.url || '').split('?')[0]
      const match = /^\/(?:techuvo-architect\/)?material-library\/assets\/([a-zA-Z0-9_-]+)\/(color|normal|roughness)\.jpg$/.exec(pathname)
      if (!match) return next()
      const file = resolve(root, match[1], match[2] + '.jpg')
      if (!file.startsWith(root + sep) || !existsSync(file)) { res.statusCode = 404; res.end('Material unavailable'); return }
      res.setHeader('Content-Type', 'image/jpeg')
      res.setHeader('Cache-Control', 'public, max-age=3600')
      createReadStream(file).pipe(res)
    })
  }
  return { name: 'techuvo-local-material-library', configureServer(server) { serve(server.middlewares) }, configurePreviewServer(server) { serve(server.middlewares) } }
}


function localObjectLibrary(): Plugin {
  const root = resolve(process.cwd(), 'asset-library/models')
  const serve = (middlewares: { use: (fn: (req: any, res: any, next: () => void) => void) => void }) => {
    middlewares.use((req, res, next) => {
      const pathname = (req.url || '').split('?')[0]
      const match = /^\/(?:techuvo-architect\/)?asset-library\/models\/([a-zA-Z0-9_-]+)\/([a-zA-Z0-9_.-]+)$/.exec(pathname)
      if (!match) return next()
      const file = resolve(root, match[1], match[2])
      if (!file.startsWith(root + sep) || !existsSync(file)) { res.statusCode = 404; res.end('Model file unavailable'); return }
      const ext = file.split('.').pop()?.toLowerCase()
      const mime: Record<string, string> = { gltf: 'model/gltf+json', bin: 'application/octet-stream', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', ktx2: 'image/ktx2' }
      if (!ext || !mime[ext]) { res.statusCode = 403; res.end('Unsupported model file'); return }
      res.setHeader('Content-Type', mime[ext]); res.setHeader('Cache-Control', 'public, max-age=3600')
      createReadStream(file).pipe(res)
    })
  }
  return { name: 'techuvo-local-objects', configureServer(server) { serve(server.middlewares) }, configurePreviewServer(server) { serve(server.middlewares) } }
}

export default defineConfig({
  server: { port: 5173, strictPort: true },
  base: '/techuvo-architect/',
  plugins: [react(), localMaterialLibrary(), localObjectLibrary(), materialInstallPlugin()],
})
