import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const apiProxy = {
  target: 'http://127.0.0.1:8000',
  changeOrigin: true
}

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/standings': apiProxy,
      '/live_games': apiProxy,
      '/games': apiProxy,
      '/past_games': apiProxy,

      '^/predict(?:/|$)': apiProxy,

      '/api': {
        ...apiProxy,
        rewrite: (path) => path.replace(/^\/api/, '')
      },
    },
  },
})