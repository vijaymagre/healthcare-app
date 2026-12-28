
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    proxy: {
      '/patients': 'http://localhost:3000',
      '/health': 'http://localhost:3000',
      '/api/auth': 'http://localhost:3000'
    }
  }
})

