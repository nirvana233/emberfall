import { defineConfig } from 'vite'
import { attachRooms } from './server/rooms'
const allowedHosts = process.env.PREVIEW_HOST ? [process.env.PREVIEW_HOST] : []
export default defineConfig({
  base: './',
  plugins: [
    {
      name: 'emberfall-party',
      configureServer({ httpServer }) {
        if (httpServer) attachRooms(httpServer)
      },
      configurePreviewServer({ httpServer }) {
        attachRooms(httpServer)
      },
    },
  ],
  server: { allowedHosts },
  preview: { allowedHosts },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1650,
    rollupOptions: { output: { manualChunks: { phaser: ['phaser'] } } },
  },
})
