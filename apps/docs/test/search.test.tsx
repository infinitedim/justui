import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { CustomSearchDialog } from '@/components/search';

// Mock fumadocs-core hooks
const mockSetSearch = vi.fn();
const mockQueryData: { data: 'empty' | Array<{ title: string }> } = {
  data: 'empty',
};
const mockSearchValue = { value: 'test query' };
const mockUseDocsSearch = vi.fn(() => ({
  search: mockSearchValue.value,
  setSearch: mockSetSearch,
  query: mockQueryData,
}));

vi.mock('fumadocs-core/search/client', () => ({
  useDocsSearch: (...args: Array<unknown>) =>
    mockUseDocsSearch(...(args as [])),
}));

// Mock fumadocs-ui search components to render simple shells
vi.mock('fumadocs-ui/components/dialog/search', () => ({
  SearchDialog: ({
    children,
    open,
  }: {
    children: React.ReactNode;
    open?: boolean;
  }) => (open ? <div data-testid="search-dialog">{children}</div> : null),
  SearchDialogContent: ({
    children,
    className,
  }: React.PropsWithChildren<{ className?: string }>) => (
    <div data-testid="search-content" className={className}>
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
  SearchDialogInput: ({
    placeholder,
    className,
  }: {
    placeholder?: string;
    className?: string;
  }) => (
    <input
      data-testid="search-input"
      placeholder={placeholder}
      className={className}
      onChange={(e) => mockSetSearch(e.target.value)}
    />
  ),
  SearchDialogFooter: ({
    children,
    className,
  }: React.PropsWithChildren<{ className?: string }>) => (
    <div data-testid="search-footer" className={className}>
      {children}
    </div>
  ),
  SearchDialogList: ({
    items,
  }: {
    items?: Array<{ title?: string; content?: string }> | null;
  }) => (
    <div data-testid="search-list">
      {items
        ? items.map((item, idx) => (
            <div key={idx}>{item.title ?? item.content}</div>
          ))
        : 'No items'}
    </div>
  ),
}));

describe('CustomSearchDialog Component', () => {
  it('does not render when open is false', () => {
    const { container } = render(
      <CustomSearchDialog open={false} onOpenChange={() => {}} lang="en" />
    );
    expect(container.firstChild).toBeNull();
  });

  it('renders input and search list when open is true, without overriding the library default placeholder', () => {
    render(
      <CustomSearchDialog open={true} onOpenChange={() => {}} lang="en" />
    );

    // Verify dialog container is in the document
    expect(screen.getByTestId('search-dialog')).toBeInTheDocument();

    // No hardcoded placeholder is passed: SearchDialogInput's own default
    // (fumadocs' `t("Search")`, already localized via layout.shared.tsx)
    // must be left to take over instead of a hand-rolled, locale-blind string.
    const input = screen.getByTestId('search-input');
    expect(input).toBeInTheDocument();
    expect(input).not.toHaveAttribute('placeholder');
    expect(screen.getByTestId('search-content')).toHaveClass('fumadocs-theme');
    expect(screen.getByTestId('search-header')).toHaveClass(
      'focus-within:ring-focus'
    );
    expect(screen.getByTestId('search-header')).toContainElement(input);

    // Verify list renders empty state when data is 'empty'
    expect(screen.getByTestId('search-list')).toHaveTextContent('No items');
  });

  it('filters search results to the active locale', () => {
    render(
      <CustomSearchDialog open={true} onOpenChange={() => {}} lang="id" />
    );
    expect(mockUseDocsSearch).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'fetch', locale: 'id' })
    );
  });

  it('calls setSearch callback when typing in input', () => {
    render(
      <CustomSearchDialog open={true} onOpenChange={() => {}} lang="en" />
    );
    const input = screen.getByTestId('search-input');

    fireEvent.change(input, { target: { value: 'neobrutalism' } });
    expect(mockSetSearch).toHaveBeenCalledWith('neobrutalism');
  });

  it('renders search list with items when query data is not empty', () => {
    mockQueryData.data = [{ title: 'Button Component' }];
    render(
      <CustomSearchDialog open={true} onOpenChange={() => {}} lang="en" />
    );
    expect(screen.getByTestId('search-list')).toHaveTextContent(
      'Button Component'
    );
    // Restore default
    mockQueryData.data = 'empty';
  });

  it('shows localized quick links and keyboard hints when query is empty', () => {
    mockSearchValue.value = '';
    mockQueryData.data = 'empty';
    render(
      <CustomSearchDialog open={true} onOpenChange={() => {}} lang="id" />
    );
    const list = screen.getByTestId('search-list');
    expect(list).toHaveTextContent('Instalasi');
    expect(list).toHaveTextContent('Mulai Cepat');
    expect(list).toHaveTextContent('Preset');
    const footer = screen.getByTestId('search-footer');
    expect(footer).toHaveTextContent('Navigasi');
    expect(footer).toHaveTextContent('Buka');
    expect(footer).toHaveTextContent('Tutup');
    mockSearchValue.value = 'test query';
  });
});
