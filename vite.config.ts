import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { viteSingleFile } from 'vite-plugin-singlefile'

// Fixed port: progress lives in localStorage, which is per origin (port included).
export default defineConfig(({ command, isPreview, mode }) => mode === 'offline' ? {
  // offline: the whole app in one index.html (code, data, typefaces), opened from a folder with a double click; no server,
  // no service worker. The course recordings, where there are any, sit beside it in audio/.
  base: './',
  plugins: [react(), viteSingleFile()],
  resolve: { alias: { 'virtual:pwa-register': '/src/no-sw.ts' } },
  build: { outDir: 'offline', assetsInlineLimit: 100_000_000, chunkSizeWarningLimit: 100_000 },
} : ({
  base: command === 'build' || isPreview ? '/kanly/' : '/',  // preview serves the build as the site does
  plugins: [react(), VitePWA({
    // installable on a phone, and working offline: everything, the data too, is kept by a service worker.
    // A new version is fetched in the background and applied between cards (src/update.ts), not mid-question.
    registerType: 'autoUpdate',
    injectRegister: false,
    includeAssets: ['apple-touch-icon.png'],  // the manifest's own icons are added by the plugin
    manifest: {
      name: 'Assimil-Kanly: kanji and hanzi from their parts',
      short_name: 'Kanly',
      description: 'Japanese kanji and traditional Chinese hanzi from their parts, with spaced repetition.',
      lang: 'en',
      display: 'standalone',
      background_color: '#faf8f4',
      theme_color: '#faf8f4',
      icons: [
        { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
        { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
        { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
    },
    workbox: {
      globPatterns: ['**/*.{js,css,html,woff2}'],  // the typefaces of a card too (Faces.tsx), 4 MB
      navigateFallbackDenylist: [/\/api\//],  // the API's files are themselves, not the app: opened in a browser, 幕.json is JSON
      maximumFileSizeToCacheInBytes: 16 * 1024 * 1024,  // the kanji data is one ~5 MB chunk
      cleanupOutdatedCaches: true,
      skipWaiting: true,  // a new version takes over at once (set by hand: the plugin does it only with its own register script)
      clientsClaim: true,
    },
  })],
  server: { port: 5201, strictPort: true },
  // whole-data tests (every kanji quizzed, placements simulated) take seconds, more on CI runners
  test: { testTimeout: 60_000 },
}))
