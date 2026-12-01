import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const target = env.VITE_PROXY_TARGET || 'http://127.0.0.1:8080'

  const proxyConfig = {
    target,
    changeOrigin: true,
    secure: true,
  }

  return {
    plugins: [react(), tailwindcss()],
    server: {
      port: 5173,
      proxy: {
        '/api': proxyConfig,
        '/apps': proxyConfig,
        '/run': proxyConfig,
        '/run_sse': proxyConfig,
        '/list-apps': proxyConfig,
        '/health': proxyConfig,
      },
    },
  }
})
