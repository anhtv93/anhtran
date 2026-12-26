import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: { assetsDir: 'static' }, // file có mã băm, được trình duyệt lưu lâu dài
  esbuild: { legalComments: 'none' },
  server: { proxy: { '/api': 'http://localhost:8787' } },
})
