import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import mkcert from 'vite-plugin-mkcert'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), mkcert()],
  server: {
    host: '0.0.0.0',
    port: 5177,
    https: {}, // Enable HTTPS with trusted certificate
    proxy: {
      '/api': {
        target: 'http://192.168.1.17:5000',
        changeOrigin: true,
        secure: false
      }
    }
  }
})