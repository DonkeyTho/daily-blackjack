/// <reference types="vitest/config" />
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The engine lives with the Edge Functions so the server can deploy it; the app imports it as @engine.
const engine = fileURLToPath(new URL('./supabase/functions/_shared/engine/index.ts', import.meta.url));

// GitHub Pages serves the site from /<repo-name>/.
export default defineConfig({
  base: '/daily-blackjack/',
  plugins: [react()],
  resolve: {
    alias: { '@engine': engine },
  },
  test: {
    include: ['src/**/*.test.ts', 'supabase/**/*.test.ts'],
    coverage: {
      include: ['supabase/functions/**/*.ts'],
      exclude: ['**/*.test.ts', '**/test-helpers.ts', 'supabase/functions/game/index.ts', 'supabase/functions/game/supabase-store.ts'],
    },
  },
});
