import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { Repositories } from '../data';

interface DataContextValue {
  repositories: Repositories;
  version: number;
  invalidate: () => void;
}

const DataContext = createContext<DataContextValue | null>(null);

interface DataProviderProps {
  children: ReactNode;
  /** App wires API repositories in production, or injected/local ones in dev/tests. */
  repositories: Repositories;
}

export function DataProvider({ children, repositories }: DataProviderProps) {
  const [resolvedRepositories] = useState<Repositories>(() => repositories);
  const [version, setVersion] = useState(0);
  const invalidate = useCallback(() => setVersion((current) => current + 1), []);

  const value = useMemo<DataContextValue>(
    () => ({ repositories: resolvedRepositories, version, invalidate }),
    [resolvedRepositories, version, invalidate],
  );

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData(): DataContextValue {
  const context = useContext(DataContext);
  if (!context) throw new Error('useData must be used inside DataProvider');
  return context;
}
