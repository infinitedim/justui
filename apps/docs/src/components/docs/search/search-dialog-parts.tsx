'use client';

// Client leaf: search input header with clear control and focusable scope filter chips.
import { useRef } from 'react';
import { X } from 'lucide-react';
import {
  SearchDialogClose,
  SearchDialogHeader,
  SearchDialogIcon,
  SearchDialogInput,
} from 'fumadocs-ui/components/dialog/search';
import type { SearchDictionary } from '@/lib/constants/search-translations';
import { cn } from '@/lib/helpers/cn';
import { SEARCH_TAGS, type SearchTag } from '@/lib/helpers/search-tags';

interface SearchHeaderBarProps {
  search: string;
  onSearchChange: (value: string) => void;
  copy: SearchDictionary;
}

export function SearchHeaderBar({
  search,
  onSearchChange,
  copy,
}: SearchHeaderBarProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  function handleClear(): void {
    onSearchChange('');
    const input =
      containerRef.current?.querySelector('input[role="combobox"]') ??
      document.getElementById('fd-search-dialog') ??
      containerRef.current?.querySelector('input');
    if (input instanceof HTMLInputElement) {
      input.focus();
    }
  }

  return (
    <div ref={containerRef}>
      <SearchDialogHeader className="border-border-subtle focus-within:border-border-control border-b px-4 py-3">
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
        <SearchDialogClose
          aria-label={copy.actions.close}
          className="border-border-control bg-card text-secondary hover:bg-hover hover:text-foreground inline-flex min-h-7 min-w-7 shrink-0 items-center justify-center rounded-(--just-radius-sm) border px-2 py-1 text-xs font-medium shadow-none"
        >
          <span className="max-sm:hidden">ESC</span>
          <X className="size-4 sm:hidden" aria-hidden="true" />
        </SearchDialogClose>
      </SearchDialogHeader>
    </div>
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
