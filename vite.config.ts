import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

// Link previews need full addresses. After moving to another domain, change it here.
const SITE = 'https://education-anatomy.predo-vuckovic.workers.dev'

export default defineConfig({
  plugins: [
    { name: 'site-address', transformIndexHtml: (html) => html.replaceAll('%SITE%', SITE) },
    react(),
    tailwindcss(),
    // After the first visit the app also works offline.
    VitePWA({
      registerType: 'autoUpdate',
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png,webp,woff2,glb}'], maximumFileSizeToCacheInBytes: 5_000_000,
        globIgnores: ['voice/**', '404.html'],
        // The recordings are too large to download at once, so only those already played are cached.
        runtimeCaching: [
          { urlPattern: /\/voice\/.*\.mp3$/, handler: 'CacheFirst', options: { cacheName: 'voice', expiration: { maxEntries: 600 } } },
          { urlPattern: /\/voice\/index\.json$/, handler: 'NetworkFirst', options: { cacheName: 'voice-index' } },
        ] },
      manifest: {
        name: 'Telopis: 3D atlas ljudskog tela', short_name: 'Telopis', lang: 'sr-Latn', display: 'standalone',
        description: 'Interaktivni 3D atlas ljudskog tela na srpskom',
        background_color: '#1d5445', theme_color: '#1d5445',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
    }),
  ],
  build: {
    chunkSizeWarningLimit: 1200,
    // Library licences must ship with the app.
    license: { fileName: 'third-party-licenses.md' },
  },
})
