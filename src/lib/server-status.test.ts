import { afterEach, describe, expect, it, vi } from 'vitest';
import { checkServer, getServerStatus, isServerTrouble, reportServerUp } from './server-status.ts';

vi.stubEnv('VITE_SUPABASE_URL', 'https://example.supabase.co');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'anon');

afterEach(() => {
  vi.useRealTimers();
  reportServerUp();
});

describe('server status', () => {
  it('is up when the health check answers', async () => {
    const fetchImpl = vi.fn(async () => new Response('{}', { status: 200 }));
    expect(await checkServer(fetchImpl)).toBe('up');
    expect(fetchImpl).toHaveBeenCalledWith('https://example.supabase.co/auth/v1/health', expect.anything());
  });

  it('is down when the server errors or cannot be reached, and checks again later', async () => {
    vi.useFakeTimers();
    expect(await checkServer(async () => new Response('', { status: 540 }))).toBe('down');

    let calls = 0;
    const offline = async () => {
      calls++;
      throw new TypeError('Failed to fetch');
    };
    expect(await checkServer(offline)).toBe('down');
    await vi.advanceTimersByTimeAsync(30_000);
    expect(calls).toBe(2);
    expect(getServerStatus()).toBe('down');
  });

  it('counts network failures and 5xx as server trouble, not player errors', () => {
    expect(isServerTrouble(0)).toBe(true);
    expect(isServerTrouble(503)).toBe(true);
    expect(isServerTrouble(400)).toBe(false);
    expect(isServerTrouble(409)).toBe(false);
  });
});
