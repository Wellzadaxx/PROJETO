import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { execSync } from 'node:child_process'

// O app é publicado em https://wellzadaxx.github.io/PROJETO/
const base = '/PROJETO/'

// Versão do site: momento da publicação + commit (mostrado no fim do Personagem)
function commitAtual() {
  if (process.env.GITHUB_SHA) return process.env.GITHUB_SHA.slice(0, 7)
  try {
    return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim()
  } catch {
    return 'local'
  }
}
const VERSAO_SITE = { publicado: new Date().toISOString(), commit: commitAtual() }

export default defineConfig({
  base,
  define: { __VERSAO_SITE__: JSON.stringify(VERSAO_SITE) },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg'],
      manifest: {
        name: 'Diário de Missões',
        short_name: 'Missões',
        description: 'Assistente de tarefas pessoal com tema RPG.',
        lang: 'pt-BR',
        theme_color: '#0f0e0c',
        background_color: '#0f0e0c',
        display: 'standalone',
        start_url: base,
        scope: base,
        // Aparece no menu Compartilhar do celular: um site compartilhado vira referência em Contratos
        share_target: { action: base, method: 'GET', params: { title: 'titulo', text: 'texto', url: 'link' } },
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      },
      workbox: {
        navigateFallback: base + 'index.html',
        // Notificações push (public/sw-push.js)
        importScripts: ['sw-push.js'],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/fonts\.(googleapis|gstatic)\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'fontes',
              expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 365 }
            }
          },
          {
            // Imagens do Mural (links assinados): guardadas para abrir sem internet.
            // O token muda, então a busca no cache ignora a parte depois do "?"
            urlPattern: /\/storage\/v1\/object\/sign\/mural\//,
            handler: 'CacheFirst',
            options: {
              cacheName: 'mural-imagens',
              matchOptions: { ignoreSearch: true },
              cacheableResponse: { statuses: [200] },
              expiration: { maxEntries: 400, maxAgeSeconds: 60 * 60 * 24 * 60 }
            }
          }
        ]
      }
    })
  ]
})
