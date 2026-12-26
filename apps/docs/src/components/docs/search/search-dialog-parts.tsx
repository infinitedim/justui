'use client';

// Client leaf: search input header with clear control and focusable scope filter chips.
import { X } from 'lucide-react';
import {
  SearchDialogHeader,
  SearchDialogIcon,
  SearchDialogInput,
  useSearch,
} from 'fumadocs-ui/components/dialog/search';
import type { SearchDictionary } from '@/lib/constants/search-translations';
import { cn } from '@/lib/helpers/cn';
import { SEARCH_TAGS, type SearchTag } from '@/lib/helpers/search-tags';

interface SearchHeaderBarProps {
  search: string;
  onSearchChange: (value: string) => void;
  copy: SearchDictionary;
  onFocusInput: () => void;
}

export function SearchHeaderBar({
  search,
  onSearchChange,
  copy,
  onFocusInput,
}: SearchHeaderBarProps) {
  const { onOpenChange } = useSearch();

  function handleClear(): void {
    onSearchChange('');
    onFocusInput();
  }

  return (
    <SearchDialogHeader className="border-border-subtle focus-within:outline-focus gap-2.5 border-b px-4 py-3 focus-within:outline-(length:--just-focus-ring-width) focus-within:-outline-offset-2 [&_input]:text-base [&_input]:focus-visible:outline-none!">
      <SearchDialogIcon className="text-tertiary size-4 shrink-0" />
      <SearchDialogInput />
      {search.length > 0 ? (
        <button
          type="button"
          onClick={handleClear}
          aria-label={copy.actions.clear}
          className="text-secondary hover:bg-hover hover:text-foreground inline-flex min-h-7 min-w-7 shrink-0 items-center justify-center rounded-(--just-radius-sm)"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      ) : null}
      <button
        type="button"
        onClick={() => onOpenChange(false)}
        className="border-border-control bg-card text-secondary hover:bg-hover hover:text-foreground inline-flex min-h-7 shrink-0 items-center justify-center rounded-(--just-radius-sm) border px-2 py-1 text-xs font-medium shadow-none focus-visible:ring-0"
      >
        <span className="max-sm:hidden">Esc</span>
        <span className="sm:hidden">{copy.hints.close}</span>
        <span className="sr-only"> {copy.actions.close}</span>
      </button>
    </SearchDialogHeader>
  );
}

interface SearchScopeBarProps {
  activeTag: SearchTag;
  onTagChange: (tag: SearchTag) => void;
  copy: SearchDictionary;
}

export function SearchScopeBar({
  activeTag,
  onTagChange,
  copy,
}: SearchScopeBarProps) {
  const scopeLabels = {
    all: copy.scopes.all,
    components: copy.scopes.components,
    guides: copy.scopes.guides,
    tokens: copy.scopes.tokens,
  } satisfies Record<SearchTag, string>;

  return (
    <div
      role="group"
      aria-label={copy.scopes.label}
      className="flex flex-wrap items-center gap-1.5 px-4 py-2"
    >
      {SEARCH_TAGS.map((tag) => {
        const selected = activeTag === tag;
        return (
          <button
            key={tag}
            type="button"
            tabIndex={0}
            aria-pressed={selected}
            onClick={() => onTagChange(tag)}
            className={cn(
              'inline-flex min-h-7 items-center rounded-(--just-radius-sm) border px-2.5 py-1 text-xs font-medium transition-colors',
              selected
                ? 'border-inverse bg-inverse text-on-inverse'
                : 'border-border-control bg-card text-secondary hover:bg-hover hover:text-foreground'
            )}
          >
            {scopeLabels[tag]}
          </button>
        );
      })}
    </div>
  );
}
