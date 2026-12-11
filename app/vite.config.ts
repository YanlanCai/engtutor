import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  // GitHub Pages 的網址在子路徑（/engtutor/），由部署流程帶入；本機開發用 /
  base: process.env.BASE_PATH ?? '/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'icons/apple-touch-icon.png'],
      manifest: {
        name: 'EngTutor 英文學習助理',
        short_name: 'EngTutor',
        description: '英文閱讀、單字記憶（FSRS）、寫作與口說練習',
        lang: 'zh-TW',
        start_url: '.',
        scope: '.',
        display: 'standalone',
        background_color: '#f6f7fb',
        theme_color: '#2f6fed',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        navigateFallback: 'index.html',
        runtimeCaching: [
          {
            // 字典查詢結果快取 30 天，離線也能看查過的字
            urlPattern: /^https:\/\/api\.dictionaryapi\.dev\/.*/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'dictionary',
              expiration: { maxEntries: 3000, maxAgeSeconds: 60 * 60 * 24 * 30 },
              cacheableResponse: { statuses: [200, 404] },
            },
          },
          {
            urlPattern: /^https:\/\/ssl\.gstatic\.com\/dictionary\/.*|\.mp3$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'pronunciation',
              expiration: { maxEntries: 1000, maxAgeSeconds: 60 * 60 * 24 * 90 },
            },
          },
        ],
      },
    }),
  ],
  server: { host: true },
})
