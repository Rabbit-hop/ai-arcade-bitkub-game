import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // allow importing ../shared (the contract files shared by A, B and C)
  // and proxy /api to local web/dev-server.ts during development
  server: {
    fs: { allow: ['..'] },
    proxy: { '/api': 'http://localhost:3001' },
  },
})
