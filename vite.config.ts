import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    // Posle prvog otvaranja aplikacija radi i bez interneta.
    VitePWA({
      registerType: 'autoUpdate',
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png,webp,woff2,glb}'], maximumFileSizeToCacheInBytes: 5_000_000,
        globIgnores: ['glas/**', '404.html'],
        // Snimci su preveliki da se svi preuzmu odjednom, pa se pamte oni koji su jednom pušteni.
        runtimeCaching: [
          { urlPattern: /\/glas\/.*\.mp3$/, handler: 'CacheFirst', options: { cacheName: 'glas', expiration: { maxEntries: 600 } } },
          { urlPattern: /\/glas\/spisak\.json$/, handler: 'NetworkFirst', options: { cacheName: 'glas-spisak' } },
        ] },
      manifest: {
        name: 'Telopis: 3D atlas ljudskog tela', short_name: 'Telopis', lang: 'sr-Latn', display: 'standalone',
        description: 'Interaktivni 3D atlas ljudskog tela na srpskom',
        background_color: '#1d5445', theme_color: '#1d5445',
        icons: [
          { src: 'ikona-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'ikona-512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
    }),
  ],
  build: {
    chunkSizeWarningLimit: 1200,
    // Licence biblioteka moraju da idu uz aplikaciju.
    license: { fileName: 'licence-koda.md' },
  },
})
