import { render } from '@testing-library/react';
import { vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { App } from '../App';
import { createLocalRepositories, type Repositories } from '../data';
import { MemoryStorage } from './memoryStorage';

export const FIXED_TODAY = '2026-12-19';
export const FIXED_NOW = new Date('2026-12-19T07:00:00.000Z'); // 10:00 Asia/Riyadh

export interface RenderAppResult {
  repositories: Repositories;
  storage: MemoryStorage;
  user: ReturnType<typeof userEvent.setup>;
  container: HTMLElement;
}

export function renderApp(initialPath = '/today', storage = new MemoryStorage()): RenderAppResult {
  // Freeze only Date (not timers) so "today" in UI and repositories is FIXED_TODAY.
  vi.useFakeTimers({ now: FIXED_NOW, toFake: ['Date'] });
  const repositories = createLocalRepositories({
    storage,
    today: FIXED_TODAY,
    now: () => new Date(),
  });
  window.history.replaceState(null, '', `#${initialPath}`);
  const user = userEvent.setup();
  const { container } = render(
    <App repositories={repositories} initialPath={initialPath} />,
  );
  return { repositories, storage, user, container };
}
