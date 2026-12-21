import { useEffect, useState } from 'react';

export type Route = 'table' | 'leaderboards' | 'privacy';

const ROUTES: readonly Route[] = ['table', 'leaderboards', 'privacy'];

// Hash routes (#/leaderboards) work on GitHub Pages without any server rewrites,
// and give each screen a link that can be shared.
function readRoute(): Route {
  const name = window.location.hash.replace(/^#\/?/, '').replace(/\/+$/, '') as Route;
  return ROUTES.includes(name) ? name : 'table';
}

export function routeHref(route: Route): string {
  return route === 'table' ? '#/' : `#/${route}`;
}

export function useRoute(): Route {
  const [route, setRoute] = useState(readRoute);
  useEffect(() => {
    const onChange = () => setRoute(readRoute());
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}
