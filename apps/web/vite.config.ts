import tailwindcss from '@tailwindcss/vite'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [vue(), tailwindcss()],
  server: {
    // Same origin as production, so cookies behave the same way.
    proxy: { '/api': 'http://127.0.0.1:3000' },
  },
  // Never inline fonts or images: the content security policy allows only our own files.
  build: { assetsInlineLimit: 0 },
  test: { environment: 'jsdom' },
})
