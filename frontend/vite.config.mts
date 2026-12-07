import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],

  build: {
    outDir: 'build',
    sourcemap: false
  },

  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,

    proxy: {
      '/auth': {
        target: 'http://127.0.0.1:3000'
      },

      '/api': {
        target: 'http://127.0.0.1:3000',
        rewrite: path => path.replace(/^\/api/, '')
      }
    }
  },

  test: {
    environment: 'jsdom',
    setupFiles: ['./src/setupTests.ts']
  }
});
