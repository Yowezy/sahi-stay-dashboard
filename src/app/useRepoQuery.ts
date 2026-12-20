import { useEffect, useRef, useState } from 'react';
import { toArabicErrorMessage } from '../data';
import { useData } from './DataProvider';

export interface RepoQueryState<T> {
  data: T | null;
  loading: boolean;
  error: boolean;
  errorMessage: string | null;
}

/**
 * Loads data from a repository and reloads whenever the data version changes.
 * Keeping pages on this hook means swapping local repositories for API clients
 * needs no page changes.
 */
export function useRepoQuery<T>(
  loader: () => Promise<T>,
  deps: ReadonlyArray<unknown>,
): RepoQueryState<T> {
  const { version } = useData();
  const loaderRef = useRef(loader);
  loaderRef.current = loader;

  const [state, setState] = useState<RepoQueryState<T>>({
    data: null,
    loading: true,
    error: false,
    errorMessage: null,
  });

  useEffect(() => {
    let active = true;
    setState((previous) => ({
      data: previous.data,
      loading: true,
      error: false,
      errorMessage: null,
    }));
    loaderRef.current().then(
      (data) => {
        if (active) setState({ data, loading: false, error: false, errorMessage: null });
      },
      (error: unknown) => {
        if (active) {
          setState({
            data: null,
            loading: false,
            error: true,
            errorMessage: toArabicErrorMessage(error),
          });
        }
      },
    );
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version, ...deps]);

  return state;
}
