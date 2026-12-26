'use client';

// Client leaf: renders validated recent search links outside the listbox with focus-safe removal.
import { Clock, X } from 'lucide-react';
import { useRouter } from 'fumadocs-core/framework';
import { useSearch } from 'fumadocs-ui/components/dialog/search';
import type { SearchDictionary } from '@/lib/constants/search-translations';
import { formatMessage } from '@/lib/helpers/format-message';
import type { RecentSearchItem } from '@/lib/helpers/search-recent';

interface RecentSearchListProps {
  recents: readonly RecentSearchItem[];
  copy: SearchDictionary;
  onSelectRecent: (item: RecentSearchItem) => void;
  onRemoveRecent: (url: string) => void;
  onFocusInput: () => void;
}

export function RecentSearchList({
  recents,
  copy,
  onSelectRecent,
  onRemoveRecent,
  onFocusInput,
}: RecentSearchListProps) {
  const router = useRouter();
  const { onOpenChange } = useSearch();
  if (recents.length === 0) return null;

  return (
    <section
      aria-label={copy.groups.recent}
      className="border-border-subtle border-b px-3 py-2"
    >
      <p className="text-tertiary px-2.5 pb-1 text-xs font-medium">
        {copy.groups.recent}
      </p>
      <ul className="flex flex-col gap-0.5">
        {recents.map((entry) => (
          <li key={entry.url} className="flex items-center gap-1">
            <a
              href={entry.url}
              onClick={(event) => {
                if (
                  event.metaKey ||
                  event.ctrlKey ||
                  event.shiftKey ||
                  event.altKey ||
                  event.button !== 0
                ) {
                  return;
                }
                event.preventDefault();
                onSelectRecent(entry);
                void router.push(entry.url);
                onOpenChange(false);
              }}
              className="hover:bg-hover text-foreground flex min-h-8 min-w-0 flex-1 items-center gap-2 rounded-(--just-radius-md) px-2.5 py-1.5 text-sm font-medium transition-colors duration-150 motion-reduce:transition-none"
            >
              <Clock
                className="text-tertiary size-4 shrink-0"
                aria-hidden="true"
              />
              <span className="truncate">{entry.title}</span>
            </a>
            <button
              type="button"
              aria-label={formatMessage(copy.actions.removeRecent, {
                title: entry.title,
              })}
              onClick={() => {
                onRemoveRecent(entry.url);
                onFocusInput();
              }}
              className="text-tertiary hover:bg-hover hover:text-foreground inline-flex min-h-7 min-w-7 shrink-0 items-center justify-center rounded-(--just-radius-sm)"
            >
              <X className="size-3.5" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
