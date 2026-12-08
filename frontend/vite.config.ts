import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', 'VITE_SUPABASE_')
  let url = ''
  try {
    const parsed = new URL(env.VITE_SUPABASE_URL)
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname)
    if ((parsed.protocol === 'https:' || (local && parsed.protocol === 'http:')) &&
        !parsed.username && !parsed.password && parsed.pathname === '/' && !parsed.search && !parsed.hash) {
      url = parsed.origin
    }
  } catch { /* Guest mode without a project URL. */ }
  const key = env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim() ?? ''
  const configured = !!url && /^sb_publishable_[A-Za-z0-9_-]+$/.test(key)
  return {
    plugins: [react(), VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src/services/pwa',
      filename: 'sw.js',
      injectRegister: false,
      registerType: 'prompt',
      includeManifestIcons: false,
      injectManifest: { globPatterns: ['index.html', 'icons/*.png', 'assets/**/*.{js,css,png,svg,ico,woff,woff2}'] },
      manifest: {
        id: '/',
        name: 'ReGrip',
        short_name: 'ReGrip',
        description: 'Team 05’s simulated soft robotic glove exercise companion.',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        theme_color: '#f5f8f7',
        background_color: '#f5f8f7',
        icons: [
          { src: '/icons/regrip-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icons/regrip-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/icons/regrip-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    })],
    envPrefix: [],
    build: {
      rolldownOptions: {
        output: { codeSplitting: { groups: [{ name: 'supabase', test: /[\\/]node_modules[\\/]@supabase[\\/]/ }] } },
      },
    },
    define: {
      'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(configured ? url : ''),
      'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': JSON.stringify(configured ? key : ''),
    },
  }
})
