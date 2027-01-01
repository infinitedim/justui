import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';

if (typeof window !== 'undefined') {
  window.HTMLElement.prototype.scrollIntoView = vi.fn();
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.clearAllMocks();

  if (typeof window !== 'undefined') {
    window.localStorage.clear();
    window.sessionStorage.clear();
    window.history.replaceState(null, '', '/');
    document.title = '';
    document.documentElement.className = '';
    document.documentElement.removeAttribute('data-theme-switching');
    document.documentElement.removeAttribute('lang');
  }
});
