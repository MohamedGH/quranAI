import { readFileSync } from 'node:fs';
import { env } from 'node:process';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const packageJson = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));
const buildInfo = {
  version: packageJson.version,
  commit: (env.VITE_BUILD_COMMIT || 'local').slice(0, 7),
  run: env.VITE_BUILD_NUMBER || 'dev',
  builtAt: env.VITE_BUILD_DATE || new Date().toISOString(),
};

export default defineConfig({
  define: {
    __APP_BUILD_INFO__: JSON.stringify(buildInfo),
  },
  plugins: [react()],
  build: {
    manifest: true,
  },
  optimizeDeps: {
    entries: ['index.html'],
    include: ["three", "three/examples/jsm/environments/RoomEnvironment.js"],
  },
  server: {
    host: '0.0.0.0',
    port: 3000,
    strictPort: true,
    hmr: false,
    allowedHosts: true,
    watch: {
      ignored: ['**/android/**', '**/tests/**', '**/dist/**', '**/scripts/**'],
    },
    proxy: {
      '/audio-proxy': {
        target: 'https://cdn.islamic.network/quran/audio/128/ar.alafasy',
        changeOrigin: true,
        rewrite: path => path.replace(/^\/audio-proxy/, ''),
      },
    },
  },
});