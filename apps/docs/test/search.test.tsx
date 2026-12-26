import { createContext, use, useSyncExternalStore } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { CustomSearchDialog } from '@/components/search';
import { RECENT_SEARCHES_KEY } from '@/lib/helpers/search-recent';

interface MockSearchResult {
  query: string;
  items: Array<Record<string, unknown>>;
}

interface MockSearchState {
  search: string;
  data?: MockSearchResult;
  isLoading: boolean;
  error?: Error;
}

const mockSetSearch = vi.fn();
const mockUseDocsSearch = vi.fn();
const mockSearchState: MockSearchState = {
  search: 'test query',
  data: undefined,
  isLoading: false,
  error: undefined,
};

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

let lastDialogProps: {
  isLoading?: boolean;
  data?: MockSearchResult;
  error?: Error;
} = {};

const textOf = (item: Record<string, unknown>): string =>
  typeof item.content === 'string' ? item.content : '';

vi.mock('fumadocs-core/search/client', () => ({
  useDocsSearch: (options: unknown) => {
    mockUseDocsSearch(options);
    return {
      search: mockSearchState.search,
      onSearchChange: mockSetSearch,
      setSearch: mockSetSearch,
      isLoading: mockSearchState.isLoading,
      data: mockSearchState.data,
      error: mockSearchState.error,
      query: {
        isLoading: mockSearchState.isLoading,
        data: mockSearchState.data ? mockSearchState.data.items : 'empty',
        error: mockSearchState.error,
      },
    };
  },
  useHighlightQuery: () => () => undefined,
}));

interface MockCtx {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  search: string;
  onSearchChange: (value: string) => void;
  onSelect: (item: Record<string, unknown>) => void;
  isLoading: boolean;
  data?: MockSearchResult;
  error?: Error;
  query: string;
  getActive: () => string | null;
  setActive: (id: string | null) => void;
  subscribeActive: (listener: () => void) => () => void;
}

const MockSearchContext = createContext<MockCtx | null>(null);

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
  data?: MockSearchResult;
  error?: Error;
  onSelect?: (item: Record<string, unknown>) => void;
}>) {
  lastDialogProps = { isLoading, data, error };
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
      <div data-testid="search-dialog">{children}</div>
    </MockSearchContext>
  );
}

function MockSearchInput({
  placeholder,
  className,
}: {
  placeholder?: string;
  className?: string;
}) {
  const ctx = use(MockSearchContext);
  return (
    <input
      data-testid="search-input"
      role="combobox"
      aria-expanded={getMockActive() !== null}
      aria-controls="fd-search-list"
      placeholder={placeholder}
      className={className}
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

function resetMocks(): void {
  vi.clearAllMocks();
  window.localStorage.clear();
  mockSearchState.search = 'test query';
  mockSearchState.data = undefined;
  mockSearchState.isLoading = false;
  mockSearchState.error = undefined;
  lastDialogProps = {};
  setMockActive(null);
}

describe('CustomSearchDialog shell and filters', () => {
  beforeEach(resetMocks);

  it('does not render when open is false', () => {
    const { container } = render(
      <CustomSearchDialog open={false} onOpenChange={() => {}} lang="en" />
    );
    expect(container.firstChild).toBeNull();
  });

  it('renders without overriding placeholder and disables overlay backdrop blur', () => {
    render(
      <CustomSearchDialog open={true} onOpenChange={() => {}} lang="en" />
    );
    const input = screen.getByTestId('search-input');
    expect(input).not.toHaveAttribute('placeholder');
    expect(screen.getByTestId('search-overlay')).toHaveClass(
      'backdrop-blur-none'
    );
    expect(screen.getByTestId('search-content')).toHaveClass('fumadocs-theme');
    expect(screen.getByTestId('search-header')).not.toHaveClass(
      'focus-within:ring-2'
    );
    expect(screen.getByTestId('search-header')).toContainElement(input);
  });

  it('passes locale, tag, isLoading, data, and error through to SearchDialog', () => {
    const sampleError = new Error('boom');
    const sampleData: MockSearchResult = {
      query: 'button',
      items: [
        {
          id: 'p-1',
          type: 'page',
          content: 'Button',
          url: '/id/docs/components/button',
        },
      ],
    };
    mockSearchState.isLoading = true;
    mockSearchState.error = sampleError;
    mockSearchState.data = sampleData;
    render(
      <CustomSearchDialog open={true} onOpenChange={() => {}} lang="id" />
    );
    expect(mockUseDocsSearch).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'fetch',
        locale: 'id',
        tag: undefined,
        delayMs: 150,
      })
    );
    expect(lastDialogProps).toEqual({
      isLoading: true,
      data: sampleData,
      error: sampleError,
    });
  });

  it('updates tag filter across scope chips and resets search via clear button', () => {
    render(
      <CustomSearchDialog open={true} onOpenChange={() => {}} lang="en" />
    );
    for (const [label, tag] of [
      ['Components', 'components'],
      ['Guides', 'guides'],
      ['Tokens', 'tokens'],
      ['All', undefined],
    ] as const) {
      fireEvent.click(screen.getByRole('button', { name: label }));
      expect(mockUseDocsSearch).toHaveBeenLastCalledWith(
        expect.objectContaining({ tag })
      );
      expect(screen.getByRole('button', { name: label })).toHaveAttribute(
        'aria-pressed',
        'true'
      );
    }
    fireEvent.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(mockSetSearch).toHaveBeenCalledWith('');
    expect(screen.getByTestId('search-input')).toHaveFocus();
  });
});

describe('CustomSearchDialog empty state and table rows', () => {
  beforeEach(resetMocks);

  it('shows recents plus grouped quick links and removes recent outside role="option"', () => {
    window.localStorage.setItem(
      RECENT_SEARCHES_KEY,
      JSON.stringify([
        { id: 'btn', title: 'Button', url: '/en/docs/components/button' },
      ])
    );
    mockSearchState.search = '';
    render(
      <CustomSearchDialog open={true} onOpenChange={() => {}} lang="en" />
    );
    expect(
      screen.queryByRole('button', { name: 'Clear search' })
    ).not.toBeInTheDocument();
    const list = screen.getByTestId('search-list');
    const recentRegion = screen.getByRole('region', { name: 'Recent' });
    expect(recentRegion).toHaveTextContent('Button');
    expect(list).not.toContainElement(recentRegion);
    expect(list).toHaveTextContent('Get started');
    expect(list).toHaveTextContent('Components');
    expect(list).toHaveTextContent('Guides');
    const removeBtn = screen.getByRole('button', {
      name: 'Remove Button from recent searches',
    });
    expect(removeBtn.closest('[role="listbox"]')).toBeNull();
    fireEvent.click(removeBtn);
    expect(
      screen.queryByRole('button', {
        name: 'Remove Button from recent searches',
      })
    ).not.toBeInTheDocument();
    expect(screen.getByTestId('search-input')).toHaveFocus();
  });

  it('renders localized no-results UI with clear filter button when scoped', () => {
    const onOpenChange = vi.fn();
    mockSearchState.search = 'missing-widget';
    mockSearchState.data = { query: 'missing-widget', items: [] };
    render(
      <CustomSearchDialog open={true} onOpenChange={onOpenChange} lang="en" />
    );
    expect(screen.getByRole('status')).toHaveTextContent(
      'No results for "missing-widget"'
    );
    expect(
      screen.queryByRole('button', { name: 'Clear filter' })
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Components' }));
    fireEvent.click(screen.getByRole('button', { name: 'Clear filter' }));
    expect(mockUseDocsSearch).toHaveBeenLastCalledWith(
      expect.objectContaining({ tag: undefined })
    );
    const browse = screen.getByRole('link', { name: 'Browse components' });
    expect(browse).toHaveAttribute('href', '/en/docs/components');
    fireEvent.click(browse);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});

describe('CustomSearchDialog table rows', () => {
  beforeEach(resetMocks);

  it('renders compact table rows without grid tables', () => {
    mockSearchState.search = 'onPressed';
    mockSearchState.data = {
      query: 'onPressed',
      items: [
        {
          id: 'tbl-1',
          type: 'table',
          columns: 3,
          rows: [
            {
              id: 'row-1',
              type: 'text',
              table: 'table-0',
              url: '/en/docs/components/button#props',
              breadcrumbs: ['Button', 'Props'],
              content:
                '| Prop | Type | Desc |\n| --- | --- | --- |\n| `onPressed` | `VoidCallback?` | _Required_ callback in `components_dir` |',
            },
          ],
        },
      ],
    };
    render(
      <CustomSearchDialog open={true} onOpenChange={() => {}} lang="en" />
    );
    const list = screen.getByTestId('search-list');
    expect(list).toHaveTextContent('onPressed');
    expect(list).toHaveTextContent(
      'VoidCallback? - Required callback in components_dir'
    );
    expect(list).not.toHaveTextContent('_Required_');
    fireEvent.click(screen.getByRole('option'));
    expect(window.localStorage.getItem(RECENT_SEARCHES_KEY)).toContain(
      '"title":"onPressed"'
    );
  });
});

describe('CustomSearchDialog CLI copy footer', () => {
  beforeEach(resetMocks);

  it('copies CLI command on click and Ctrl+C, ignores selected input text, and clears status on change', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });
    mockSearchState.search = 'button';
    mockSearchState.data = {
      query: 'button',
      items: [
        {
          id: 'btn-1',
          type: 'page',
          content: 'Button',
          url: '/en/docs/components/button',
        },
        {
          id: 'dlg-1',
          type: 'page',
          content: 'Dialog',
          url: '/en/docs/components/dialog',
        },
      ],
    };
    render(
      <CustomSearchDialog open={true} onOpenChange={() => {}} lang="en" />
    );
    act(() => setMockActive('btn-1'));
    const copyButton = screen.getByRole('button', {
      name: /justui add button/,
    });
    expect(copyButton).toHaveTextContent('justui add button');
    fireEvent.click(copyButton);
    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith('justui add button');
      expect(screen.getByRole('status')).toHaveTextContent('Copied');
    });
    act(() => setMockActive('dlg-1'));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    const input = screen.getByTestId('search-input');
    input.focus();
    if (input instanceof HTMLInputElement) input.setSelectionRange(0, 3);
    writeText.mockClear();
    fireEvent.keyDown(window, { key: 'c', ctrlKey: true });
    expect(writeText).not.toHaveBeenCalled();
    if (input instanceof HTMLInputElement) input.setSelectionRange(3, 3);
    fireEvent.keyDown(window, { key: 'c', ctrlKey: true });
    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith('justui add dialog');
    });
  });
});

describe('CustomSearchDialog CLI copy errors', () => {
  beforeEach(resetMocks);

  it('shows Copy failed when clipboard write rejects', async () => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn(() => Promise.reject(new Error('denied'))) },
      configurable: true,
    });
    mockSearchState.search = 'button';
    mockSearchState.data = {
      query: 'button',
      items: [
        {
          id: 'btn-1',
          type: 'page',
          content: 'Button',
          url: '/en/docs/components/button',
        },
      ],
    };
    render(
      <CustomSearchDialog open={true} onOpenChange={() => {}} lang="en" />
    );
    act(() => setMockActive('btn-1'));
    fireEvent.click(
      screen.getByRole('button', { name: /justui add button/ })
    );
    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent('Copy failed');
    });
  });
});
