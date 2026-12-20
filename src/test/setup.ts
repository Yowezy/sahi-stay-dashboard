import '@testing-library/jest-dom/vitest';
import { afterEach, vi } from 'vitest';

// Radix primitives (Select, Popper-based surfaces) observe element sizes.
if (typeof globalThis.ResizeObserver === 'undefined') {
  class ResizeObserverStub {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;
}

afterEach(() => {
  vi.useRealTimers();
});
