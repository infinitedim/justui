'use client';

// Client leaf: renders search input, group jump links, and empty state for the catalog.
import { useId } from 'react';
import { Search, X } from 'lucide-react';
import { cn } from '@/lib/helpers/cn';
import { formatMessage } from '@/lib/helpers/format-message';
import type { ComponentsPageDictionary } from '@/lib/interfaces';
import {
  countGroupMatches,
  usePartsFilter,
  type FilterGroupSummary,
} from './parts-filter-context';

function GroupJumpLinks({
  counts,
  jumpLabel,
}: {
  counts: Array<{ group: FilterGroupSummary; matched: number }>;
  jumpLabel: string;
}) {
  return (
    <nav aria-label={jumpLabel} className="flex flex-wrap gap-2">
      {counts.map(({ group, matched }) => (
        <a
          key={group.id}
          href={`#runner-${group.id}`}
          aria-disabled={matched === 0 ? 'true' : undefined}
          className={cn(
            'border-ip-border-subtle bg-ip-surface hover:bg-ip-hover text-ip-text-primary inline-flex min-h-11 items-center gap-1.5 rounded-(--just-radius-md) border px-3 text-xs font-medium lg:min-h-8',
            matched === 0 && 'text-ip-text-tertiary opacity-65'
          )}
        >
          <span aria-hidden="true" className="text-ip-text-tertiary">
            {group.letter}
          </span>
          <span>{group.name}</span>
          <span className="text-ip-text-tertiary tabular-nums">{matched}</span>
        </a>
      ))}
    </nav>
  );
}

export function PartsFilterBar({
  copy,
}: {
  copy: ComponentsPageDictionary['filter'];
}) {
  const ctx = usePartsFilter();
  const inputId = useId();
  if (!ctx) return null;

  const total = ctx.groups.reduce((sum, g) => sum + g.slugs.length, 0);
  const counts = ctx.groups.map((g) => ({
    group: g,
    matched: countGroupMatches(g, ctx.normalized),
  }));
  const shown = counts.reduce((sum, item) => sum + item.matched, 0);

  return (
    <div className="mt-8 flex flex-col gap-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-sm">
          <label htmlFor={inputId} className="sr-only">
            {copy.label}
          </label>
          <Search
            size={16}
            aria-hidden="true"
            className="text-ip-text-tertiary pointer-events-none absolute top-1/2 left-3 -translate-y-1/2"
          />
          <input
            id={inputId}
            type="search"
            value={ctx.query}
            placeholder={copy.placeholder}
            onChange={(event) => ctx.setQuery(event.currentTarget.value)}
            onKeyDown={(event) => {
              if (event.key === 'Escape' && ctx.query.length > 0) {
                event.preventDefault();
                ctx.setQuery('');
              }
            }}
            className="bg-ip-surface border-ip-border-control text-ip-text-primary placeholder:text-ip-text-tertiary min-h-11 w-full rounded-(--just-radius-md) border pr-10 pl-9 text-sm"
          />
          {ctx.query.length > 0 ? (
            <button
              type="button"
              aria-label={copy.clear}
              onClick={() => ctx.setQuery('')}
              className="text-ip-text-secondary hover:bg-ip-hover hover:text-ip-text-primary absolute top-1/2 right-1.5 inline-flex size-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-(--just-radius-sm)"
            >
              <X size={16} aria-hidden="true" />
            </button>
          ) : null}
        </div>
        <p
          role="status"
          aria-live="polite"
          aria-label={copy.label}
          className="text-ip-text-secondary text-sm tabular-nums"
        >
          {formatMessage(copy.count, { shown, total })}
        </p>
      </div>
      <GroupJumpLinks counts={counts} jumpLabel={copy.jumpLabel} />
    </div>
  );
}

export function PartsEmptyState({
  copy,
}: {
  copy: ComponentsPageDictionary['filter'];
}) {
  const ctx = usePartsFilter();
  if (!ctx || ctx.normalized.length === 0) return null;

  const shown = ctx.groups.reduce(
    (sum, g) => sum + countGroupMatches(g, ctx.normalized),
    0
  );
  if (shown > 0) return null;

  return (
    <div className="border-ip-border-subtle bg-ip-surface flex flex-col items-start gap-3 rounded-(--just-radius-md) border p-6">
      <p className="text-ip-text-primary text-sm font-medium">
        {formatMessage(copy.emptyTitle, { query: ctx.query.trim() })}
      </p>
      <button
        type="button"
        onClick={() => ctx.setQuery('')}
        className="bg-ip-inverse text-ip-on-inverse just-press inline-flex min-h-11 cursor-pointer items-center rounded-(--just-radius-md) px-4 text-sm font-medium"
      >
        {copy.reset}
      </button>
    </div>
  );
}
