import { createContext, use, useSyncExternalStore } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { CustomSearchDialog } from '@/components/search';
import { RECENT_SEARCHES_KEY } from '@/lib/helpers/search-recent';
import {
  SEARCH_CACHE_MAX_ENTRIES,
  SEARCH_CACHE_TTL_MS,
  useDocsSearch,
} from '@/lib/helpers/use-docs-search';
import type { SearchHitItem, SearchV2Response } from '@/lib/search/types';

let mockActiveId: string | null = null;
const mockActiveListeners = new Set<() => void>();
const setMockActive = (id: string | null): void => {
  mockActiveId = id;
  for (const listener of mockActiveListeners) listener();
};
const getMockActive = (): string | null => mockActiveId;
const subscribeMockActive = (listener: () => void): (() => void) => {
  mockActiveListeners.add(listener);
  return () => {
    mockActiveListeners.delete(listener);
  };
};

interface MockCtx {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  search: string;
  onSearchChange: (value: string) => void;
  onSelect: (item: Record<string, unknown>) => void;
  isLoading: boolean;
  data?: { query: string; items: Array<Record<string, unknown>> };
  error?: Error;
  query: string;
  getActive: () => string | null;
  setActive: (id: string | null) => void;
  subscribeActive: (listener: () => void) => () => void;
}

const MockSearchContext = createContext<MockCtx | null>(null);
const textOf = (item: Record<string, unknown>): string =>
  typeof item.content === 'string' ? item.content : '';

function MockSearchDialog({
  children,
  open = false,
  onOpenChange,
  search,
  onSearchChange,
  isLoading = false,
  data,
  error,
  onSelect,
}: React.PropsWithChildren<{
  open?: boolean;
  onOpenChange: (open: boolean) => void;
  search: string;
  onSearchChange: (value: string) => void;
  isLoading?: boolean;
  data?: { query: string; items: Array<Record<string, unknown>> };
  error?: Error;
  onSelect?: (item: Record<string, unknown>) => void;
}>) {
  if (!open) return null;
  const ctx: MockCtx = {
    open,
    onOpenChange,
    search,
    onSearchChange,
    onSelect: (item) => onSelect?.(item),
    isLoading,
    data,
    error,
    query: data ? data.query : search,
    getActive: getMockActive,
    setActive: setMockActive,
    subscribeActive: subscribeMockActive,
  };
  return (
    <MockSearchContext value={ctx}>
      <div
        data-testid="search-dialog"
        data-loading={String(isLoading)}
        data-error={error?.message ?? ''}
      >
        {children}
      </div>
    </MockSearchContext>
  );
}

function MockSearchInput(props: React.ComponentProps<'input'>) {
  const ctx = use(MockSearchContext);
  return (
    <input
      {...props}
      data-testid="search-input"
      role="combobox"
      aria-expanded={getMockActive() !== null}
      aria-controls="fd-search-list"
      value={ctx?.search ?? ''}
      onChange={(e) => ctx?.onSearchChange(e.target.value)}
    />
  );
}

function MockSearchList({
  items: itemsProp,
  Empty,
  Item,
  Table,
}: {
  items?: Array<Record<string, unknown>> | null;
  Empty?: () => React.ReactNode;
  Item?: (p: {
    item: Record<string, unknown>;
    table?: Record<string, unknown>;
    onClick: () => void;
  }) => React.ReactNode;
  Table?: (p: {
    table: Record<string, unknown>;
    Item: (q: {
      item: Record<string, unknown>;
      table?: Record<string, unknown>;
      onClick: () => void;
    }) => React.ReactNode;
    onSelect: (item: Record<string, unknown>) => void;
  }) => React.ReactNode;
}) {
  const ctx = use(MockSearchContext);
  const items =
    itemsProp === undefined ? (ctx?.data?.items ?? null) : itemsProp;
  if (items === null) return <div data-testid="search-list" />;
  if (items.length === 0) {
    return <div data-testid="search-list">{Empty?.()}</div>;
  }
  const itemFn = Item ?? (({ item }) => <div>{textOf(item)}</div>);
  return (
    <div data-testid="search-list" role="listbox" id="fd-search-list">
      {items.map((item) => (
        <div key={typeof item.id === 'string' ? item.id : ''}>
          {item.type === 'table' && Table
            ? Table({
                table: item,
                Item: itemFn,
                onSelect: (row) => ctx?.onSelect(row),
              })
            : itemFn({ item, onClick: () => ctx?.onSelect(item) })}
        </div>
      ))}
    </div>
  );
}

function MockSearchListItem({
  item,
  children,
  className,
  onClick,
}: React.PropsWithChildren<{
  item: Record<string, unknown>;
  className?: string;
  onClick?: () => void;
}>) {
  const ctx = use(MockSearchContext);
  const active = useSyncExternalStore(
    ctx?.subscribeActive ?? subscribeMockActive,
    () => (ctx?.getActive() ?? null) === item.id,
    () => (ctx?.getActive() ?? null) === item.id
  );
  return (
    <div
      id={`fd-search-option-${typeof item.id === 'string' ? item.id : ''}`}
      role="option"
      aria-selected={active}
      className={className}
      onClick={onClick}
    >
      {children ?? textOf(item)}
    </div>
  );
}

vi.mock('fumadocs-core/framework', () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

vi.mock('fumadocs-ui/components/dialog/search', () => ({
  SearchDialog: MockSearchDialog,
  SearchDialogOverlay: ({ className }: { className?: string }) => (
    <div data-testid="search-overlay" className={className} />
  ),
  SearchDialogContent: ({
    children,
    className,
    ref,
  }: React.PropsWithChildren<{
    className?: string;
    ref?: React.Ref<HTMLDivElement>;
  }>) => (
    <div ref={ref} data-testid="search-content" className={className}>
      {children}
    </div>
  ),
  SearchDialogHeader: ({
    children,
    className,
  }: React.PropsWithChildren<{ className?: string }>) => (
    <div data-testid="search-header" className={className}>
      {children}
    </div>
  ),
  SearchDialogIcon: ({ className }: { className?: string }) => (
    <svg data-testid="search-icon" className={className} aria-hidden="true" />
  ),
  SearchDialogInput: MockSearchInput,
  SearchDialogClose: ({
    children,
    className,
    ...props
  }: React.ComponentProps<'button'>) => {
    const ctx = use(MockSearchContext);
    return (
      <button
        type="button"
        className={className}
        onClick={() => ctx?.onOpenChange(false)}
        {...props}
      >
        {children}
      </button>
    );
  },
  SearchDialogFooter: ({
    children,
    className,
  }: React.PropsWithChildren<{ className?: string }>) => (
    <div data-testid="search-footer" className={className}>
      {children}
    </div>
  ),
  SearchDialogList: MockSearchList,
  SearchDialogListItem: MockSearchListItem,
  useSearch: () => {
    const ctx = use(MockSearchContext);
    if (!ctx) throw new Error('Missing mock SearchDialog');
    return ctx;
  },
}));

function makeEnvelope(
  query: string,
  results: ReadonlyArray<SearchHitItem>,
  overrides: Partial<SearchV2Response> = {}
): SearchV2Response {
  return {
    query,
    correctedQuery: null,
    strict: false,
    matchTier: results[0]?.tier ?? null,
    suggestion: null,
    results,
    ...overrides,
  };
}

function mockFetchJson(
  handler: (url: string, init?: RequestInit) => Promise<Response> | Response
) {
  const spy = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
    const url =
      typeof input === 'string'
        ? input
        : input instanceof URL
          ? input.href
          : input.url;
    return Promise.resolve(handler(url, init));
  });
  vi.stubGlobal('fetch', spy);
  return spy;
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function resetMocks(): void {
  vi.clearAllMocks();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  window.localStorage.clear();
  mockActiveId = null;
  mockActiveListeners.clear();
}

describe('CustomSearchDialog shell, filters, and highlights', () => {
  beforeEach(resetMocks);
  afterEach(resetMocks);

  it('does not render when open is false and disables overlay backdrop blur', () => {
    const closed = render(
      <CustomSearchDialog open={false} onOpenChange={() => {}} lang="en" />
    );
    expect(closed.container.firstChild).toBeNull();
    render(
      <CustomSearchDialog open={true} onOpenChange={() => {}} lang="en" />
    );
    expect(screen.getByTestId('search-overlay')).toHaveClass(
      'backdrop-blur-none'
    );
    expect(screen.getByTestId('search-content')).toHaveClass('fumadocs-theme');
    expect(screen.getByTestId('search-header')).not.toHaveClass(
      'focus-within:ring-2'
    );
    expect(screen.getByTestId('search-input')).not.toHaveAttribute(
      'placeholder'
    );
  });

  it('fetches format=v2 with locale/tag filters, clears search, and handles recents', async () => {
    window.localStorage.setItem(
      RECENT_SEARCHES_KEY,
      JSON.stringify([
        { id: 'btn', title: 'Button', url: '/en/docs/components/button' },
      ])
    );
    const spy = mockFetchJson(() =>
      jsonResponse(
        makeEnvelope('button', [
          {
            id: 'p-1',
            type: 'page',
            content: 'Button',
            url: '/id/docs/components/button',
            tier: 0,
            matchSpans: [{ start: 0, end: 6 }],
            score: 10,
          },
        ])
      )
    );
    render(
      <CustomSearchDialog open={true} onOpenChange={() => {}} lang="id" />
    );
    const removeBtn = screen.getByRole('button', {
      name: 'Hapus Button dari pencarian terakhir',
    });
    expect(removeBtn.closest('[role="listbox"]')).toBeNull();
    fireEvent.click(removeBtn);
    expect(screen.getByTestId('search-input')).toHaveFocus();

    fireEvent.change(screen.getByTestId('search-input'), {
      target: { value: 'button' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Komponen' }));
    await waitFor(() => {
      expect(spy).toHaveBeenCalledWith(
        '/api/search?query=button&locale=id&format=v2&tag=components',
        expect.any(Object)
      );
      const mark = screen.getByText('Button').closest('mark');
      expect(mark).not.toBeNull();
      expect(mark).toHaveClass(
        'text-foreground',
        'bg-(--just-selection)',
        'underline'
      );
      expect(mark).not.toHaveClass('no-underline');
    });
    expect(screen.getByTestId('search-list').className).not.toContain(
      'no-underline'
    );
    fireEvent.click(screen.getByRole('button', { name: 'Hapus pencarian' }));
    expect(screen.getByTestId('search-input')).toHaveValue('');
    expect(screen.getByTestId('search-input')).toHaveFocus();
  });
});

describe('CustomSearchDialog correction banner and suggestions', () => {
  beforeEach(resetMocks);
  afterEach(resetMocks);

  it('shows correction banner, triggers strict=1, resets on edit, and shows Matched hint safely', async () => {
    const spy = mockFetchJson((url) => {
      if (url.includes('strict=1')) {
        return jsonResponse(
          makeEnvelope('butotn', [], { strict: true, suggestion: 'button' })
        );
      }
      return jsonResponse(
        makeEnvelope(
          'butotn',
          [
            {
              id: 'b-1',
              type: 'page',
              content: '<img src=x onerror=alert(1)> Button',
              url: '/en/docs/components/button',
              tier: 5,
              matchedTerms: ['button'],
              score: 9,
            },
          ],
          { correctedQuery: 'button' }
        )
      );
    });
    render(
      <CustomSearchDialog open={true} onOpenChange={() => {}} lang="en" />
    );
    fireEvent.change(screen.getByTestId('search-input'), {
      target: { value: 'butotn' },
    });
    await waitFor(() => {
      expect(
        screen.getByText('Showing results for "button"')
      ).toBeInTheDocument();
      expect(screen.queryByText('Matched: button')).not.toBeInTheDocument();
      expect(document.querySelector('img')).toBeNull();
    });

    fireEvent.click(
      screen.getByRole('button', { name: 'Search instead for "butotn"' })
    );
    expect(screen.getByTestId('search-input')).toHaveFocus();
    await waitFor(() => {
      expect(spy).toHaveBeenLastCalledWith(
        '/api/search?query=butotn&locale=en&format=v2&strict=1',
        expect.any(Object)
      );
      expect(screen.getByText('Exact search for "butotn"')).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: 'Did you mean "button"?' })
      ).toBeInTheDocument();
    });

    fireEvent.click(
      screen.getByRole('button', { name: 'Did you mean "button"?' })
    );
    await waitFor(() => {
      expect(screen.getByTestId('search-input')).toHaveValue('button');
      expect(screen.getByTestId('search-input')).toHaveFocus();
      expect(spy).toHaveBeenLastCalledWith(
        '/api/search?query=button&locale=en&format=v2',
        expect.any(Object)
      );
    });
  });
});

const hasStatus = (text: string): boolean =>
  screen
    .getAllByRole('status')
    .some((el) => el.textContent?.includes(text) ?? false);

describe('CustomSearchDialog table rows and CLI copy', () => {
  beforeEach(resetMocks);
  afterEach(resetMocks);

  it('renders table rows with highlighted cells, no-results clear filter, and CLI copy', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });
    mockFetchJson((url) =>
      jsonResponse(
        url.includes('missing')
          ? makeEnvelope('missing', [])
          : makeEnvelope('onPressed', [
              {
                id: 'btn-1',
                type: 'page',
                content: 'Button',
                url: '/en/docs/components/button',
                tier: 0,
                score: 10,
              },
              {
                id: 'row-1',
                type: 'text',
                table: 'table-0',
                url: '/en/docs/components/button#props',
                breadcrumbs: ['Button', 'Props'],
                content:
                  '| Prop | Type | Desc |\n| --- | --- | --- |\n| `onPressed` | `VoidCallback?` | _Required_ callback in `components_dir` |',
                tier: 1,
                matchedTerms: ['onPressed'],
                score: 8,
              },
            ])
      )
    );
    render(
      <CustomSearchDialog open={true} onOpenChange={() => {}} lang="en" />
    );
    fireEvent.change(screen.getByTestId('search-input'), {
      target: { value: 'onPressed' },
    });
    await waitFor(() => {
      const list = screen.getByTestId('search-list');
      expect(list).toHaveTextContent(
        'VoidCallback? - Required callback in components_dir'
      );
      expect(list).not.toHaveTextContent('_Required_');
      expect(list.querySelector('mark')).toHaveTextContent('onPressed');
    });
    act(() => setMockActive('btn-1'));
    fireEvent.click(screen.getByRole('button', { name: /justui add button/ }));
    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith('justui add button');
      expect(hasStatus('Copied')).toBe(true);
    });
    act(() => setMockActive('row-1'));
    expect(hasStatus('Copied')).toBe(false);
    fireEvent.change(screen.getByTestId('search-input'), {
      target: { value: 'missing' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Components' }));
    await waitFor(() => {
      expect(
        screen.getByText('No results for "missing" (Components)')
      ).toBeInTheDocument();
    });
    expect(document.querySelectorAll('.sr-only[role="status"]')).toHaveLength(
      1
    );
    fireEvent.click(screen.getByRole('button', { name: 'Clear filter' }));
    expect(screen.getByRole('button', { name: 'All' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
  });
});

describe('CustomSearchDialog CLI copy errors', () => {
  beforeEach(resetMocks);
  afterEach(resetMocks);

  it('guards Ctrl+C during input selection and shows Copy failed on rejection', async () => {
    const writeText = vi.fn(() => Promise.reject(new Error('denied')));
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });
    mockFetchJson(() =>
      jsonResponse(
        makeEnvelope('button', [
          {
            id: 'btn-1',
            type: 'page',
            content: 'Button',
            url: '/en/docs/components/button',
            tier: 0,
            score: 10,
          },
        ])
      )
    );
    render(
      <CustomSearchDialog open={true} onOpenChange={() => {}} lang="en" />
    );
    fireEvent.change(screen.getByTestId('search-input'), {
      target: { value: 'button' },
    });
    await waitFor(() => {
      expect(screen.getByRole('option')).toHaveTextContent('Button');
    });
    act(() => setMockActive('btn-1'));
    const input = screen.getByTestId('search-input');
    input.focus();
    if (input instanceof HTMLInputElement) input.setSelectionRange(0, 3);
    fireEvent.keyDown(window, { key: 'c', ctrlKey: true });
    expect(writeText).not.toHaveBeenCalled();
    if (input instanceof HTMLInputElement) input.setSelectionRange(3, 3);
    fireEvent.keyDown(window, { key: 'c', ctrlKey: true });
    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith('justui add button');
      expect(
        screen
          .getAllByRole('status')
          .some((el) => el.textContent === 'Copy failed')
      ).toBe(true);
    });
  });
});

describe('CustomSearchDialog aria-live status and IME guard', () => {
  beforeEach(resetMocks);
  afterEach(resetMocks);

  it('debounces sr-only aria-live status updates by 600ms and guards IME composition', async () => {
    vi.useFakeTimers();
    const spy = mockFetchJson((url) =>
      jsonResponse(
        makeEnvelope(url, [
          {
            id: 'p-1',
            type: 'page',
            content: 'Button',
            url: '/cn/docs/components/button',
            tier: 0,
            score: 10,
          },
        ])
      )
    );
    render(
      <CustomSearchDialog open={true} onOpenChange={() => {}} lang="cn" />
    );
    const input = screen.getByTestId('search-input');
    fireEvent.compositionStart(input);
    fireEvent.change(input, { target: { value: 'ann' } });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });
    expect(spy).not.toHaveBeenCalled();

    fireEvent.change(input, { target: { value: 'button' } });
    fireEvent.compositionEnd(input);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(200);
    });
    expect(spy).toHaveBeenCalledTimes(1);

    const liveRegion = document.querySelector(
      '.sr-only[role="status"][aria-live="polite"][aria-atomic="true"]'
    );
    expect(liveRegion).not.toBeNull();
    expect(liveRegion).toHaveTextContent('');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(600);
    });
    expect(liveRegion?.textContent).toContain('1');
    expect(liveRegion?.textContent).toContain('button');
  });
});

describe('CustomSearchDialog singular and scoped announcements', () => {
  beforeEach(resetMocks);
  afterEach(resetMocks);

  it('announces singular count with correctedQuery and scopes zero results', async () => {
    vi.useFakeTimers();
    mockFetchJson((url) =>
      jsonResponse(
        url.includes('missing')
          ? makeEnvelope('missing', [])
          : makeEnvelope(
              'butotn',
              [
                {
                  id: 'p-1',
                  type: 'page',
                  content: 'Button',
                  url: '/en/docs/components/button',
                  tier: 5,
                  score: 10,
                },
              ],
              { correctedQuery: 'button' }
            )
      )
    );
    render(
      <CustomSearchDialog open={true} onOpenChange={() => {}} lang="en" />
    );
    const input = screen.getByTestId('search-input');
    fireEvent.change(input, { target: { value: 'butotn' } });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(200);
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(600);
    });
    const live = document.querySelector('.sr-only[role="status"]');
    expect(live).toHaveTextContent('1 result for "button"');

    fireEvent.change(input, { target: { value: 'missing' } });
    fireEvent.click(screen.getByRole('button', { name: 'Components' }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(200);
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(600);
    });
    expect(live).toHaveTextContent('No results for "missing" (Components)');
  });
});

describe('useDocsSearch resilience', () => {
  beforeEach(resetMocks);
  afterEach(resetMocks);

  it('aborts stale fetches, handles malformed zod payloads, evicts LRU at 65, and respects TTL', async () => {
    vi.useFakeTimers();
    let abortedCount = 0;
    const spy = mockFetchJson((url, init) => {
      init?.signal?.addEventListener('abort', () => {
        abortedCount += 1;
      });
      if (url.includes('query=bad')) return jsonResponse({ broken: true });
      if (url.includes('query=slow')) {
        return new Promise<Response>(() => {
          // Never resolves so the next query must abort this request.
        });
      }
      return jsonResponse(makeEnvelope('ok', []));
    });

    const { result } = renderHook(() =>
      useDocsSearch({ locale: 'en', delayMs: 50 })
    );

    act(() => result.current.setSearch('slow'));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(60);
    });
    act(() => result.current.setSearch('ok'));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(60);
    });
    expect(abortedCount).toBe(1);

    act(() => result.current.setSearch('bad'));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(60);
    });
    expect(result.current.error?.message).toBe('Invalid search response');
    expect(result.current.response).toBeUndefined();
    expect(result.current.data).toBeUndefined();
    expect(result.current.itemMeta.size).toBe(0);

    // Client-side query cap truncates to 400 before fetching.
    act(() => result.current.setSearch('z'.repeat(450)));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(60);
    });
    const lastArg = spy.mock.calls.at(-1)?.[0];
    const lastUrl = typeof lastArg === 'string' ? lastArg : '';
    expect(
      new URL(lastUrl, 'http://localhost').searchParams.get('query')
    ).toHaveLength(400);

    spy.mockClear();
    for (let i = 0; i <= SEARCH_CACHE_MAX_ENTRIES; i += 1) {
      act(() => result.current.setSearch(`q${i}`));
      await act(async () => {
        await vi.advanceTimersByTimeAsync(60);
      });
    }
    const callsAfterFill = spy.mock.calls.length;
    expect(callsAfterFill).toBe(SEARCH_CACHE_MAX_ENTRIES + 1);

    // q64 should still be cached; q0 should have been evicted.
    act(() => result.current.setSearch(`q${SEARCH_CACHE_MAX_ENTRIES}`));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10);
    });
    expect(spy.mock.calls.length).toBe(callsAfterFill);

    act(() => result.current.setSearch('q0'));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(60);
    });
    expect(spy.mock.calls.length).toBe(callsAfterFill + 1);

    // After TTL expires, q0 must refetch.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(SEARCH_CACHE_TTL_MS + 10);
    });
    act(() => result.current.setSearch('q1'));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(60);
    });
    act(() => result.current.setSearch('q0'));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(60);
    });
    expect(spy.mock.calls.length).toBe(callsAfterFill + 3);
  });
});

describe('CustomSearchDialog hint dedupe and alignment', () => {
  beforeEach(resetMocks);
  afterEach(resetMocks);

  it('shows Matched hint for alias hits, aligns heading hints, and dedupes table rows', async () => {
    mockFetchJson((url) => {
      if (url.includes('dialgo')) {
        return jsonResponse(
          makeEnvelope(
            'dialgo tombol',
            [
              {
                id: 't-row-1',
                type: 'text',
                table: 't-0',
                content: '| Prop | Desc |\n| --- | --- |\n| `open` | Toggle |',
                url: '/en/docs/components/dialog#props',
                tier: 5,
                matchedTerms: ['dialog', 'button'],
                score: 8,
              },
            ],
            { correctedQuery: 'dialog tombol' }
          )
        );
      }
      return jsonResponse(
        makeEnvelope('tombol', [
          {
            id: 'alias-1',
            type: 'page',
            content: 'Button',
            url: '/en/docs/components/button',
            tier: 4,
            matchedTerms: ['button'],
            score: 10,
          },
          {
            id: 'alias-2',
            type: 'heading',
            breadcrumbs: ['Components', 'Button'],
            content: 'Variants',
            url: '/en/docs/components/button#variants',
            tier: 4,
            matchedTerms: ['button'],
            score: 9,
          },
        ])
      );
    });

    render(
      <CustomSearchDialog open={true} onOpenChange={() => {}} lang="en" />
    );
    const input = screen.getByTestId('search-input');
    fireEvent.change(input, { target: { value: 'tombol' } });

    await waitFor(() => {
      const hints = screen.getAllByText('Matched: button');
      expect(hints).toHaveLength(2);
      expect(hints[1]).toHaveClass('ps-10');
      const list = screen.getByTestId('search-list');
      const crumb = within(list).getByText('Components').parentElement;
      expect(crumb).toHaveClass('ps-4');
    });

    fireEvent.change(input, { target: { value: 'dialgo tombol' } });
    await waitFor(() => {
      expect(
        screen.getByText('Showing results for "dialog tombol"')
      ).toBeInTheDocument();
      expect(screen.queryByText('Matched: dialog')).not.toBeInTheDocument();
      expect(screen.getByText('Matched: button')).toHaveClass('ps-6');
    });
  });
});

function makeFetchHardeningResponse(url: string): Response {
  const oversized = 'x'.repeat(512 * 1024 + 1);
  const bigUtf8Cjk = '\u6309'.repeat(200_000);
  const makeRes = (body: string, headers: Record<string, string>): Response => {
    const res = new Response(body, { status: 200, headers });
    if (!('Content-Type' in headers)) res.headers.delete('content-type');
    return res;
  };
  const makeStreamRes = (payload: string): Response => {
    const encoded = new TextEncoder().encode(payload);
    const mid = Math.floor(encoded.length / 2);
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(encoded.subarray(0, mid));
        controller.enqueue(encoded.subarray(mid));
        controller.close();
      },
    });
    return new Response(stream, {
      status: 200,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    });
  };
  const cases: Record<string, () => Response> = {
    nonjson: () =>
      makeRes('<html>error</html>', { 'Content-Type': 'text/html' }),
    jsonish: () => makeRes('{}', { 'Content-Type': 'application/jsonish' }),
    notejson: () =>
      makeRes('{}', { 'Content-Type': 'text/html; note=application/json' }),
    missingctype: () => makeRes('{}', {}),
    bigheader: () =>
      makeRes('{}', {
        'Content-Type': 'application/json',
        'Content-Length': String(512 * 1024 + 1),
      }),
    negheader: () =>
      makeRes('{}', {
        'Content-Type': 'application/json',
        'Content-Length': '-5',
      }),
    bigbody: () => makeRes(oversized, { 'Content-Type': 'application/json' }),
    bigutf8: () => makeStreamRes(bigUtf8Cjk),
    badjson: () => makeRes('{broken', { 'Content-Type': 'application/json' }),
  };
  for (const [key, factory] of Object.entries(cases)) {
    if (url.includes(`query=${key}`)) return factory();
  }
  return makeStreamRes(
    JSON.stringify(
      makeEnvelope('seed', [
        {
          id: 'p-1',
          type: 'page',
          content: 'Button',
          url: '/en/docs/components/button',
          tier: 0,
          score: 10,
        },
      ])
    )
  );
}

describe('useDocsSearch fetch hardening', () => {
  beforeEach(resetMocks);
  afterEach(resetMocks);

  it('fails gracefully on non-JSON content-type, oversized payloads, and invalid JSON', async () => {
    vi.useFakeTimers();
    mockFetchJson(makeFetchHardeningResponse);
    const { result } = renderHook(() =>
      useDocsSearch({ locale: 'en', delayMs: 20 })
    );
    const runQuery = async (q: string) => {
      act(() => result.current.setSearch(q));
      await act(async () => {
        await vi.advanceTimersByTimeAsync(30);
      });
    };

    await runQuery('seed');
    expect(result.current.data?.items).toHaveLength(1);
    expect(result.current.itemMeta.size).toBe(1);

    for (const [query, expectedError] of [
      ['nonjson', 'Invalid search response'],
      ['jsonish', 'Invalid search response'],
      ['notejson', 'Invalid search response'],
      ['missingctype', 'Invalid search response'],
      ['bigheader', 'Search response too large'],
      ['negheader', 'Search response too large'],
      ['bigbody', 'Search response too large'],
      ['bigutf8', 'Search response too large'],
      ['badjson', 'Invalid search response'],
    ] as const) {
      await runQuery(query);
      expect(result.current.error?.message, query).toBe(expectedError);
      expect(result.current.response, query).toBeUndefined();
      expect(result.current.data, query).toBeUndefined();
      expect(result.current.itemMeta.size, query).toBe(0);
    }
  });
});
