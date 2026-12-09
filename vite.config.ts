import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { VitePWA } from 'vite-plugin-pwa';
import pkg from './package.json' with { type: 'json' };

// Muss dem Repository-Namen entsprechen (GitHub Pages: https://<user>.github.io/<repo>/).
// Für ein <user>.github.io-Repository BASE_PATH=/ setzen.
const rawBase = process.env.BASE_PATH ?? '/geldhelfer/';
const base = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;

export default defineConfig({
  base,
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  build: {
    target: 'es2022',
    sourcemap: false,
    chunkSizeWarningLimit: 1200,
  },
  plugins: [
    svelte(),
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      strategies: 'generateSW',
      includeAssets: ['favicon.ico', 'apple-touch-icon-180x180.png', 'icon.svg'],
      manifest: {
        name: 'Geldhelfer',
        short_name: 'Geldhelfer',
        description: 'Privater, Ende-zu-Ende-verschlüsselter Finanzplaner',
        lang: 'de',
        dir: 'ltr',
        display: 'standalone',
        start_url: base,
        scope: base,
        theme_color: '#111111',
        background_color: '#0E0E0E',
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest}'],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        runtimeCaching: [
          {
            // Nur die eigenen statischen Datendateien; Firebase-Anfragen (fremde Origins) werden nie gecacht.
            urlPattern: ({ url, sameOrigin }) =>
              sameOrigin && /\/data\/(market|config)\.json$/.test(url.pathname),
            handler: 'NetworkFirst',
            options: {
              cacheName: 'geldhelfer-data',
              networkTimeoutSeconds: 5,
              expiration: { maxEntries: 4 },
            },
          },
        ],
      },
      devOptions: { enabled: false },
    }),
  ],
});
