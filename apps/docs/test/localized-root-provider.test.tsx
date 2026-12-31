import type { ReactNode } from 'react';
import { render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LocalizedRootProvider } from '@/components/providers/localized-root-provider';

const mockPush = vi.fn();
let capturedOnLocaleChange: ((locale: string) => void) | undefined;

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush }),
}));

vi.mock('@/components/search', () => ({
  CustomSearchDialog: () => null,
}));

vi.mock('fumadocs-ui/provider/next', () => ({
  RootProvider: ({
    children,
    i18n,
  }: {
    children: ReactNode;
    i18n?: { onLocaleChange?: (locale: string) => void };
  }) => {
    capturedOnLocaleChange = i18n?.onLocaleChange;
    return <div data-testid="root-provider">{children}</div>;
  },
}));

afterEach(() => {
  mockPush.mockClear();
  capturedOnLocaleChange = undefined;
  window.history.replaceState(null, '', '/');
});

describe('LocalizedRootProvider', () => {
  it('preserves query string and hash fragment on valid locale changes', () => {
    window.history.replaceState(
      null,
      '',
      '/en/docs/introduction?from=docs#overview'
    );
    render(
      <LocalizedRootProvider i18n={{ locale: 'en' }}>
        <span>child</span>
      </LocalizedRootProvider>
    );

    expect(capturedOnLocaleChange).toBeTypeOf('function');
    capturedOnLocaleChange?.('id');
    expect(mockPush).toHaveBeenCalledWith(
      '/id/docs/introduction?from=docs#overview'
    );

    capturedOnLocaleChange?.('fr');
    expect(mockPush).toHaveBeenCalledTimes(1);
  });
});
