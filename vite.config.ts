import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  define: {
    /*
     * Vercel sets VERCEL=1 in its build environment. Anywhere else — a local
     * preview, a CI runner, anyone's checkout — /_vercel/insights/script.js
     * cannot exist, so mounting the analytics component there buys nothing and
     * logs a 404. Two smoke tests assert the console stays clean, and they are
     * right to.
     */
    __ON_VERCEL__: JSON.stringify(Boolean(process.env['VERCEL'])),
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      // the hand-written manifest and icons in public/ stay the source of truth
      manifest: false,
      workbox: {
        // json covers type-env.json, which the runner worker and Monaco fetch
        // at runtime; without it the first offline Run would fail to grade
        globPatterns: ['**/*.{js,css,html,svg,png,json,webmanifest}'],
        // The zodrace is a hidden easter egg almost nobody opens, and the
        // css/html/json workers are Monaco languages this editor never uses
        // (full-build import emits them; the worker factory never asks for
        // them). None of that belongs in every visitor's precache.
        globIgnores: [
          '**/Race-*.js',
          '**/css.worker-*.js',
          '**/html.worker-*.js',
          '**/json.worker-*.js',
        ],
        // Monaco's chunk is well past workbox's 2 MB default
        maximumFileSizeToCacheInBytes: 15 * 1024 * 1024,
        runtimeCaching: [
          {
            // whoever finds the zodrace keeps it offline from then on;
            // hashed filename, so CacheFirst can never serve a stale one
            urlPattern: /\/assets\/Race-[\w-]+\.js$/,
            handler: 'CacheFirst',
            options: { cacheName: 'zodrace' },
          },
          {
            urlPattern: /^https:\/\/fonts\.googleapis\.com\//,
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'google-fonts-styles' },
          },
          {
            urlPattern: /^https:\/\/fonts\.gstatic\.com\//,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts-webfonts',
              expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 365 },
              // opaque no-cors font responses report status 0
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
    }),
  ],
  worker: {
    // the runner worker uses static ESM imports of `typescript` and `zod`;
    // Vite bundles them into the worker chunk at build time
    format: 'es',
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    // Playwright owns tests/e2e; vitest must not try to run those.
    exclude: ['tests/e2e/**'],
  },
})
