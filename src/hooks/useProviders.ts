import { useEffect, useState } from 'react';
import { enabledProviders, type Provider } from '../lib/supabase.ts';

let cached: Promise<Provider[]> | null = null;

/** Which sign-in buttons to show. GitHub until the settings arrive (it is always on). */
export function useProviders(): Provider[] {
  const [providers, setProviders] = useState<Provider[]>(['github']);
  useEffect(() => {
    let live = true;
    cached ??= enabledProviders();
    void cached.then((p) => {
      if (live) setProviders(p);
    });
    return () => {
      live = false;
    };
  }, []);
  return providers;
}
