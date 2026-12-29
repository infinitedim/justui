'use client';

// Client leaf: builds keyboard-navigable quick links and renders no-results recovery UI.
import Link from 'next/link';
import {
  useSearch,
  type SearchItemType,
} from 'fumadocs-ui/components/dialog/search';
import type {
  SearchDictionary,
  SearchLinkGroupKey,
} from '@/lib/constants/search-translations';
import { formatMessage } from '@/lib/helpers/format-message';
import { localizedHref } from '@/lib/helpers/i18n';
import { type SearchTag } from '@/lib/helpers/search-tags';

export { RecentSearchList } from './search-dialog-recent';

export type EmptyGroupKey = 'recent' | SearchLinkGroupKey;

export interface EmptyItemMeta {
  readonly groupKey: SearchLinkGroupKey;
  readonly groupLabel: string;
  readonly isFirstInGroup: boolean;
  readonly label: string;
}

export interface EmptySearchResult {
  readonly items: Array<SearchItemType>;
  readonly meta: ReadonlyMap<string, EmptyItemMeta>;
}

interface GroupedEntry {
  readonly id: string;
  readonly label: string;
  readonly url: string;
  readonly groupKey: SearchLinkGroupKey;
  readonly groupLabel: string;
}

function appendGroup(
  items: Array<SearchItemType>,
  meta: Map<string, EmptyItemMeta>,
  entries: readonly GroupedEntry[]
): void {
  entries.forEach((entry, index) => {
    items.push({
      id: entry.id,
      type: 'page',
      content: entry.label,
      url: entry.url,
    });
    meta.set(entry.id, {
      groupKey: entry.groupKey,
      groupLabel: entry.groupLabel,
      isFirstInGroup: index === 0,
      label: entry.label,
    });
  });
}

function tokenQuickLinks(
  locale: string,
  copy: SearchDictionary
): readonly GroupedEntry[] {
  const theming = copy.quickLinks.find((link) => link.id === 'quick-theming');
  const raw = theming ? [...copy.tokenLinks, theming] : [...copy.tokenLinks];
  return raw.map((link) => ({
    id: link.id,
    label: link.label,
    url: localizedHref(locale, link.path),
    groupKey: 'start',
    groupLabel: copy.scopes.tokens,
  }));
}

function quickLinksForScope(
  locale: string,
  copy: SearchDictionary,
  activeTag: SearchTag
): Array<readonly GroupedEntry[]> {
  if (activeTag === 'tokens') return [tokenQuickLinks(locale, copy)];
  const groupKeys: readonly SearchLinkGroupKey[] =
    activeTag === 'all' ? ['start', 'components', 'guides'] : [activeTag];
  return groupKeys
    .map((groupKey) =>
      copy.quickLinks
        .filter((link) => link.group === groupKey)
        .map((link) => ({
          id: link.id,
          label: link.label,
          url: localizedHref(locale, link.path),
          groupKey,
          groupLabel: copy.groups[groupKey],
        }))
    )
    .filter((group) => group.length > 0);
}

/**
 * Builds keyboard-navigable `SearchItemType` quick-link entries grouped by
 * scope for the search dialog listbox when the input is empty.
 */
export function buildEmptySearchItems(
  locale: string,
  copy: SearchDictionary,
  activeTag: SearchTag
): EmptySearchResult {
  const items: Array<SearchItemType> = [];
  const meta = new Map<string, EmptyItemMeta>();
  for (const group of quickLinksForScope(locale, copy, activeTag)) {
    appendGroup(items, meta, group);
  }
  return { items, meta };
}

interface SearchNoResultsProps {
  locale: string;
  copy: SearchDictionary;
  activeTag: SearchTag;
  suggestion?: string | null;
  onApplySuggestion?: (suggestion: string) => void;
  onClearFilter: () => void;
  onFocusInput: () => void;
}

const CHIP_CLASS =
  'border-border-control bg-card text-foreground hover:bg-hover inline-flex min-h-7 items-center rounded-(--just-radius-sm) border px-2.5 py-1 text-xs font-medium';

export function SearchNoResults({
  locale,
  copy,
  activeTag,
  suggestion = null,
  onApplySuggestion,
  onClearFilter,
  onFocusInput,
}: SearchNoResultsProps) {
  const { search, onOpenChange } = useSearch();
  const installLabel =
    copy.quickLinks.find((link) => link.id === 'quick-installation')?.label ??
    copy.groups.start;
  const scopeLabel = activeTag === 'all' ? '' : ` (${copy.scopes[activeTag]})`;
  const hasSuggestion =
    suggestion !== null &&
    suggestion.trim().length > 0 &&
    onApplySuggestion !== undefined;

  return (
    <div className="flex flex-col items-center gap-2.5 px-3 py-8 text-center text-sm">
      <p className="text-foreground max-w-full min-w-0 font-medium wrap-anywhere">
        {formatMessage(copy.actions.noResultsFor, { query: search.trim() })}
        {scopeLabel}
      </p>
      {hasSuggestion ? (
        <button
          type="button"
          onClick={() => {
            onApplySuggestion(suggestion);
            onFocusInput();
          }}
          className={`${CHIP_CLASS} max-w-full min-w-0 text-start wrap-anywhere`}
        >
          {formatMessage(copy.actions.didYouMean, { query: suggestion })}
        </button>
      ) : null}
      <p className="text-secondary text-xs">{copy.actions.trySearching}</p>
      <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
        <Link
          href={localizedHref(locale, '/docs/components')}
          onClick={() => onOpenChange(false)}
          className={CHIP_CLASS}
        >
          {copy.actions.browseComponents}
        </Link>
        <Link
          href={localizedHref(locale, '/docs/installation')}
          onClick={() => onOpenChange(false)}
          className={CHIP_CLASS}
        >
          {installLabel}
        </Link>
        {activeTag !== 'all' ? (
          <button
            type="button"
            onClick={() => {
              onClearFilter();
              onFocusInput();
            }}
            className="border-inverse bg-inverse text-on-inverse inline-flex min-h-7 items-center rounded-(--just-radius-sm) border px-2.5 py-1 text-xs font-medium"
          >
            {copy.actions.clearFilter}
          </button>
        ) : null}
      </div>
    </div>
  );
}
