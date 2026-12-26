import preact from '@preact/preset-vite'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  base: './',
  plugins: [
    preact(),
    VitePWA({
      registerType: 'prompt',
      manifest: {
        name: 'Mozhi',
        short_name: 'Mozhi',
        description: 'Learn to speak a new language',
        display: 'standalone',
        start_url: '.',
        background_color: '#080b1c',
        theme_color: '#080b1c',
        icons: [
          { src: 'icons/mozhi-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/mozhi-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/mozhi-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: { globPatterns: ['**/*.{js,css,html,png,svg,json,woff2,webp,webm,m4a,ogg}'] },
    }),
  ],
  test: { environment: 'jsdom', include: ['tests/**/*.test.{ts,tsx}'], setupFiles: ['tests/setup.ts'] },
})
