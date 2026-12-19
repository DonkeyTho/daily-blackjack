// The `game` Edge Function: the only way to change a player's credits.
// It checks who is calling, runs the rules engine, and saves the result with the service role.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { handleGame } from './handler.ts';
import { SupabaseStore } from './supabase-store.ts';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? Deno.env.get('SUPABASE_SECRET_KEY')!;

// Requests are authorized by a bearer token, not cookies, so any origin may call this.
// Set ALLOWED_ORIGIN (e.g. https://donkeytho.github.io) to lock it to the site.
const CORS_HEADERS = {
  'Access-Control-Allow-Origin': Deno.env.get('ALLOWED_ORIGIN') ?? '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const admin = createClient(SUPABASE_URL, SERVICE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const store = new SupabaseStore(admin);

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS_HEADERS });
  if (req.method !== 'POST') return json(405, { error: { code: 'BAD_REQUEST', message: 'Use POST' } });

  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) return json(401, { error: { code: 'UNAUTHORIZED', message: 'Sign in to play' } });
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user) return json(401, { error: { code: 'UNAUTHORIZED', message: 'Sign in to play' } });

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return json(400, { error: { code: 'BAD_REQUEST', message: 'Body must be JSON' } });
  }

  const result = await handleGame(store, data.user.id, body);
  return json(result.status, result.body);
});
