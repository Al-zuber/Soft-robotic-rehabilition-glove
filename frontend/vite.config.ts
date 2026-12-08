import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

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
    plugins: [react()],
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
