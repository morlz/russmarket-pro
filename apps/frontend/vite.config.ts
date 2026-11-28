import { resolve } from 'node:path'
import vue from '@vitejs/plugin-vue'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ mode }) => {
  const root = resolve(import.meta.dirname, '../..')
  const env = loadEnv(mode, root, ['FRONTEND_PORT', 'BACKEND_PORT'])
  const backend = `http://127.0.0.1:${env['BACKEND_PORT'] ?? '3000'}`

  return {
    plugins: [vue()],
    server: {
      host: '127.0.0.1',
      port: Number(env['FRONTEND_PORT'] ?? 5173),
      strictPort: true,
      proxy: { '/graphql': { target: backend, ws: true }, '/healthz': backend }
    }
  }
})
