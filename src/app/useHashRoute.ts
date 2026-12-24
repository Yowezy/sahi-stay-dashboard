import { useCallback, useEffect, useState } from 'react';

export interface HashRouteState {
  path: string;
  params: URLSearchParams;
}

export function parseHash(defaultPath = '/today'): HashRouteState {
  const raw = window.location.hash.replace(/^#/, '');
  const [rawPath, rawQuery = ''] = raw.split('?', 2);
  const path = rawPath.startsWith('/') ? rawPath : defaultPath;
  return { path, params: new URLSearchParams(rawQuery) };
}

export function buildHashPath(path: string, params?: URLSearchParams): string {
  const query = params?.toString() ?? '';
  return query ? `${path}?${query}` : path;
}

/** Tiny hash router so navigation works on refresh and deploys to Pages without rewrites. */
export function useHashRoute(defaultPath = '/today', initialPath?: string) {
  const [state, setState] = useState<HashRouteState>(() => {
    if (initialPath && initialPath.startsWith('/')) {
      const [rawPath, rawQuery = ''] = initialPath.split('?', 2);
      return { path: rawPath, params: new URLSearchParams(rawQuery) };
    }
    return parseHash(defaultPath);
  });

  useEffect(() => {
    const onHashChange = () => setState(parseHash(defaultPath));
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [defaultPath]);

  const navigate = useCallback(
    (nextPath: string, options?: { replace?: boolean }) => {
      const [rawPath, rawQuery = ''] = nextPath.split('?', 2);
      const next = { path: rawPath, params: new URLSearchParams(rawQuery) };
      if (options?.replace) {
        window.history.replaceState(null, '', `#${nextPath}`);
        setState(next);
        return;
      }
      if (window.location.hash === `#${nextPath}`) {
        setState(next);
        return;
      }
      window.location.hash = nextPath;
      setState(next);
    },
    [],
  );

  return { path: state.path, params: state.params, navigate };
}

/** Current hash path + params for pages, kept in sync with hashchange. */
export function useHashParams(): HashRouteState {
  const [state, setState] = useState<HashRouteState>(() => parseHash('/today'));
  useEffect(() => {
    const onHashChange = () => setState(parseHash('/today'));
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);
  return state;
}

export function navigateHash(nextPath: string, options?: { replace?: boolean }): void {
  if (options?.replace) {
    window.history.replaceState(null, '', `#${nextPath}`);
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    return;
  }
  if (window.location.hash === `#${nextPath}`) {
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    return;
  }
  window.location.hash = nextPath;
}
