import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig, type Plugin } from 'vite'
import { es } from './src/i18n/es'

/**
 * CSP estricta, aplicada solo al build de producción (dev usa inline
 * scripts para HMR). Sin CDN, sin eval: la app es 100 % self-hosted.
 */
function strictCsp(): Plugin {
  return {
    name: 'strict-csp-build',
    apply: 'build',
    transformIndexHtml(html: string) {
      const policy = [
        "default-src 'self'",
        "script-src 'self'",
        "style-src 'self'",
        "img-src 'self' data:",
        "media-src 'self'",
        "font-src 'self'",
        "connect-src 'self'",
      ].join('; ')
      return html.replace(
        '<head>',
        `<head>\n    <meta http-equiv="Content-Security-Policy" content="${policy}">`,
      )
    },
  }
}

/**
 * GitHub Pages sirve bajo `/rutimer/`: el build de Pages necesita esa base
 * (env `GITHUB_PAGES=true` en el workflow); local/E2E siguen en `/`.
 */
const BASE = process.env.GITHUB_PAGES === 'true' ? '/rutimer/' : '/'

export default defineConfig({
  base: BASE,
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'script',
      manifest: {
        name: es.appName,
        short_name: es.appName,
        description: es.manifestDescription,
        lang: 'es',
        dir: 'ltr',
        display: 'standalone',
        orientation: 'any',
        start_url: BASE,
        scope: BASE,
        background_color: '#FFF6E9',
        theme_color: '#7C5CFF',
        categories: ['education', 'kids', 'utilities'],
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'icons/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        // Precache total del shell: offline desde la primera carga.
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,wav}'],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
      },
    }),
    strictCsp(),
  ],
})
