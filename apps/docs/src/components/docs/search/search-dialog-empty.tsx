'use client';

// Client leaf: builds keyboard-navigable empty state items and renders no-results recovery UI.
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
import type { RecentSearchItem } from '@/lib/helpers/search-recent';
import { resolveSearchTag, type SearchTag } from '@/lib/helpers/search-tags';

export type EmptyGroupKey = 'recent' | SearchLinkGroupKey;

export interface EmptyItemMeta {
  readonly groupKey: EmptyGroupKey;
  readonly groupLabel: string;
  readonly isFirstInGroup: boolean;
  readonly isRecent: boolean;
  readonly recentUrl?: string;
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
  readonly groupKey: EmptyGroupKey;
  readonly groupLabel: string;
  readonly recentUrl?: string;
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
      isRecent: entry.recentUrl !== undefined,
      recentUrl: entry.recentUrl,
      label: entry.label,
    });
  });
}

function quickLinksForScope(
  locale: string,
  copy: SearchDictionary,
  activeTag: SearchTag
): Array<readonly GroupedEntry[]> {
  if (activeTag === 'tokens') {
    const entries: Array<GroupedEntry> = [
      {
        id: 'quick-tokens-colors',
        label: copy.scopes.tokens,
        url: localizedHref(locale, '/docs/tokens/colors'),
        groupKey: 'start',
        groupLabel: copy.scopes.tokens,
      },
    ];
    const theming = copy.quickLinks.find((link) => link.id === 'quick-theming');
    if (theming !== undefined) {
      entries.push({
        id: theming.id,
        label: theming.label,
        url: localizedHref(locale, theming.path),
        groupKey: 'start',
        groupLabel: copy.scopes.tokens,
      });
    }
    return [entries];
  }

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
 * Builds keyboard-navigable `SearchItemType` entries and section metadata for
 * recent searches and scoped quick links when the search input is empty.
 */
export function buildEmptySearchItems(
  locale: string,
  copy: SearchDictionary,
  recents: readonly RecentSearchItem[],
  activeTag: SearchTag
): EmptySearchResult {
  const items: Array<SearchItemType> = [];
  const meta = new Map<string, EmptyItemMeta>();

  const filteredRecents = recents
    .filter(
      (entry) =>
        activeTag === 'all' || resolveSearchTag(entry.url) === activeTag
    )
    .map((entry) => ({
      id: `recent:${entry.url}`,
      label: entry.title,
      url: entry.url,
      groupKey: 'recent' as const,
      groupLabel: copy.groups.recent,
      recentUrl: entry.url,
    }));

  if (filteredRecents.length > 0) {
    appendGroup(items, meta, filteredRecents);
  }

  for (const group of quickLinksForScope(locale, copy, activeTag)) {
    appendGroup(items, meta, group);
  }

  return { items, meta };
}

interface SearchNoResultsProps {
  locale: string;
  copy: SearchDictionary;
  activeTag: SearchTag;
  onClearFilter: () => void;
}

export function SearchNoResults({
  locale,
  copy,
  activeTag,
  onClearFilter,
}: SearchNoResultsProps) {
  const { search, onOpenChange } = useSearch();
  const installLabel =
    copy.quickLinks.find((link) => link.id === 'quick-installation')?.label ??
    copy.groups.start;

  return (
    <div className="flex flex-col items-center gap-2.5 px-3 py-8 text-center text-sm">
      <p role="status" className="text-foreground font-medium">
        {formatMessage(copy.actions.noResultsFor, { query: search.trim() })}
      </p>
      <p className="text-secondary text-xs">{copy.actions.trySearching}</p>
      <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
        <Link
          href={localizedHref(locale, '/docs/components')}
          onClick={() => onOpenChange(false)}
          className="border-border-control bg-card text-foreground hover:bg-hover inline-flex min-h-7 items-center rounded-(--just-radius-sm) border px-2.5 py-1 text-xs font-medium"
        >
          {copy.actions.browseComponents}
        </Link>
        <Link
          href={localizedHref(locale, '/docs/installation')}
          onClick={() => onOpenChange(false)}
          className="border-border-control bg-card text-foreground hover:bg-hover inline-flex min-h-7 items-center rounded-(--just-radius-sm) border px-2.5 py-1 text-xs font-medium"
        >
          {installLabel}
        </Link>
        {activeTag !== 'all' ? (
          <button
            type="button"
            onClick={onClearFilter}
            className="border-inverse bg-inverse text-on-inverse inline-flex min-h-7 items-center rounded-(--just-radius-sm) border px-2.5 py-1 text-xs font-medium"
          >
            {copy.actions.clearFilter}
          </button>
        ) : null}
      </div>
    </div>
  );
}
