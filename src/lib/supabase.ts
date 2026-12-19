import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;

/** False when the app was built without Supabase settings (see .env.example). */
export const isConfigured = Boolean(url && key);

// The publishable (anon) key is meant to be public: row-level security decides what it can do.
export const supabase = createClient(url ?? 'http://localhost', key ?? 'missing-key', {
  auth: { flowType: 'pkce', persistSession: true, detectSessionInUrl: true },
});

/** Where GitHub sends the player back to: this app, wherever it is hosted. */
export function redirectUrl(): string {
  return new URL(import.meta.env.BASE_URL, window.location.origin).toString();
}

/** Sends the browser to GitHub to sign in. Resolves with an error message only if that fails. */
export async function signInWithGitHub(): Promise<string | null> {
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'github',
    options: { redirectTo: redirectUrl() },
  });
  return error?.message ?? null;
}
