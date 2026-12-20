import { useCallback, useEffect, useState } from 'react';

function readHash(defaultPath: string): string {
  const raw = window.location.hash.replace(/^#/, '');
  return raw.startsWith('/') ? raw : defaultPath;
}

/** Tiny hash router so navigation works on refresh and deploys to Pages without rewrites. */
export function useHashRoute(defaultPath = '/today', initialPath?: string) {
  const [path, setPath] = useState(() => {
    if (initialPath && initialPath.startsWith('/')) return initialPath;
    return readHash(defaultPath);
  });

  useEffect(() => {
    const onHashChange = () => setPath(readHash(defaultPath));
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [defaultPath]);

  const navigate = useCallback((nextPath: string) => {
    if (window.location.hash === `#${nextPath}`) {
      setPath(nextPath);
      return;
    }
    window.location.hash = nextPath;
    setPath(nextPath);
  }, []);

  return { path, navigate };
}
