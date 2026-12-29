import { defineConfig } from 'vite';
import { resolve } from 'node:path';

export default defineConfig({
  base: '/mir-dronov/',
  build: {
    target: 'es2020',
    sourcemap: false,
    rollupOptions: {
      input: {
        main: resolve(process.cwd(), 'index.html'),
        lab: resolve(process.cwd(), 'lab.html')
      }
    }
  }
});
