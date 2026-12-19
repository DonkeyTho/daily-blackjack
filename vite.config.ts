/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// GitHub Pages serves the site from /<repo-name>/.
export default defineConfig({
  base: '/daily-blackjack/',
  plugins: [react()],
  test: {
    include: ['src/**/*.test.ts'],
    coverage: {
      include: ['src/engine/**/*.ts'],
      exclude: ['src/engine/**/*.test.ts', 'src/engine/test-helpers.ts'],
    },
  },
});
