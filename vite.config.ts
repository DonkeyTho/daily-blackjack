/// <reference types="vitest/config" />
import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

// The engine lives with the Edge Functions so the server can deploy it; the app imports it as @engine.
const engine = fileURLToPath(new URL('./supabase/functions/_shared/engine/index.ts', import.meta.url));

// Identifies this build. CI passes the commit; local builds use the time.
const buildId = process.env.GITHUB_SHA ?? `local-${Date.now().toString(36)}`;

/**
 * Writes version.json next to the app. GitHub Pages lets browsers cache index.html for
 * 10 minutes, so a returning visitor can get an old page right after a deploy. The app
 * fetches this file uncached and reloads when it names a newer build (src/lib/freshness.ts).
 */
function versionFile(): Plugin {
  return {
    name: 'version-file',
    apply: 'build',
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ id: buildId }) });
    },
  };
}

/**
 * A Content Security Policy for the built site: only this site's own scripts run, and the page can
 * only talk to Supabase. If someone ever got a script tag into the page, the browser would refuse to
 * run it, and couldn't send a player's session anywhere else. GitHub Pages can't send headers, so it
 * goes in a <meta> tag. Build only: the dev server injects inline scripts for hot reload.
 */
function contentSecurityPolicy(supabaseUrl: string | undefined): Plugin {
  const supabase = supabaseUrl ? new URL(supabaseUrl).origin : '';
  const policy = [
    "default-src 'self'",
    "script-src 'self'",
    // React sets a few style properties at runtime (chip colours).
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    'font-src https://fonts.gstatic.com',
    "img-src 'self' data:",
    `connect-src 'self' ${supabase}`.trim(),
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ');
  return {
    name: 'content-security-policy',
    apply: 'build',
    transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: policy }, injectTo: 'head-prepend' }],
  };
}

// GitHub Pages serves the site from /<repo-name>/.
export default defineConfig(({ mode }) => ({
  base: '/daily-blackjack/',
  plugins: [react(), versionFile(), contentSecurityPolicy(loadEnv(mode, process.cwd()).VITE_SUPABASE_URL)],
  define: { __BUILD_ID__: JSON.stringify(buildId) },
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
}));
