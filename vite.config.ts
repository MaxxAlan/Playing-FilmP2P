/// <reference types="vitest/config" />
import path from 'path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const deviceModes = ['phone', 'tablet', 'desktop', 'ios', 'android', 'ipad', 'android-tablet'];
const mobileModes = deviceModes.filter(mode => mode !== 'desktop');
const appleModes = ['ios','ipad'];
const androidModes = ['android','android-tablet'];
export function buildTarget(mode: string) {
  if (appleModes.includes(mode)) return ['es2020','safari16.4'];
  if (androidModes.includes(mode)) return ['es2020','chrome111'];
  return mobileModes.includes(mode) || mode === 'production' ? ['es2020','safari16.4','chrome111'] : 'es2022';
}

export default defineConfig(({ mode }) => ({
  build: {
    outDir: deviceModes.includes(mode) ? `dist-${mode}` : 'dist',
    target: buildTarget(mode),
    cssTarget: ['safari16.4', 'chrome111'],
    manifest: true,
  },
  server: {
    port: 3000,
    host: '0.0.0.0',
  },
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./tests/setup.ts'],
  },
}));
