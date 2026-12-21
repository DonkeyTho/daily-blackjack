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

export type Provider = 'github' | 'google';

export const PROVIDER_NAME: Record<Provider, string> = { github: 'GitHub', google: 'Google' };

/**
 * Sends the browser to GitHub or Google to sign in. Resolves with an error message only if that fails.
 * Only the basic profile is asked for (name and email): nothing else from the player's account.
 */
export async function signInWith(provider: Provider): Promise<string | null> {
  const { error } = await supabase.auth.signInWithOAuth({
    provider,
    options: {
      redirectTo: redirectUrl(),
      ...(provider === 'google' ? { scopes: 'openid email profile' } : {}),
    },
  });
  return error?.message ?? null;
}

/**
 * The sign-in providers switched on in the Supabase dashboard, so a button only shows once it works.
 * Falls back to GitHub alone if the settings can't be read.
 */
export async function enabledProviders(): Promise<Provider[]> {
  try {
    const res = await fetch(`${url}/auth/v1/settings`, { headers: { apikey: key ?? '' } });
    if (!res.ok) return ['github'];
    const settings = (await res.json()) as { external?: Partial<Record<Provider, boolean>> };
    // Most popular first: the first button is the highlighted one.
    const on = (['google', 'github'] as const).filter((p) => settings.external?.[p]);
    return on.length > 0 ? on : ['github'];
  } catch {
    return ['github'];
  }
}
