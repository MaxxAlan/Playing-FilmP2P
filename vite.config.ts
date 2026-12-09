/// <reference types="vitest/config" />
import path from 'path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig(({ mode }) => ({
  build: {
    outDir: ['phone', 'tablet', 'desktop'].includes(mode) ? `dist-${mode}` : 'dist',
    target: mode === 'phone' || mode === 'tablet' ? ['es2020', 'safari15'] : 'es2022',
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
