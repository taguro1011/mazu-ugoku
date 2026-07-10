import { defineConfig } from 'vite'

export default defineConfig({
  // 相対パスにすることで GitHub Pages のサブパスでも動作します。
  base: './',
  server: {
    host: '127.0.0.1',
  },
})
