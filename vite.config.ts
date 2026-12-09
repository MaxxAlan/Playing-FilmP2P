/// <reference types="vitest/config" />
import path from 'path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const deviceModes = ['phone', 'tablet', 'desktop', 'ios', 'android', 'ipad', 'android-tablet'];
const mobileModes = deviceModes.filter(mode => mode !== 'desktop');

export default defineConfig(({ mode }) => ({
  build: {
    outDir: deviceModes.includes(mode) ? `dist-${mode}` : 'dist',
    target: mobileModes.includes(mode) || mode === 'production' ? ['es2020', 'safari16.4', 'chrome111'] : 'es2022',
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
