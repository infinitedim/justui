'use client';

// Client leaf: displays fuzzy correction banner and debounced screen-reader result status.
import { useEffect, useState } from 'react';
import type { SearchDictionary } from '@/lib/constants/search-translations';
import { formatMessage } from '@/lib/helpers/format-message';

const STATUS_DEBOUNCE_MS = 600;

interface SearchCorrectionBannerProps {
  query: string;
  correctedQuery: string | null;
  scopeLabel?: string;
  strict: boolean;
  resultCount: number | null;
  isLoading: boolean;
  copy: SearchDictionary;
  onSearchInstead: () => void;
}

function useDebouncedAnnouncement(nextMessage: string): string {
  const [announcement, setAnnouncement] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => {
      setAnnouncement(nextMessage);
    }, STATUS_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [nextMessage]);

  return announcement;
}

function buildStatusMessage(
  query: string,
  correctedQuery: string | null,
  scopeLabel: string,
  resultCount: number | null,
  isLoading: boolean,
  copy: SearchDictionary
): string {
  if (query.length === 0 || isLoading || resultCount === null) return '';
  if (resultCount === 0) {
    const suffix = scopeLabel.length > 0 ? ` (${scopeLabel})` : '';
    return `${formatMessage(copy.actions.noResultsStatus, { query })}${suffix}`;
  }
  const activeQuery = correctedQuery ?? query;
  if (resultCount === 1) {
    return formatMessage(copy.actions.resultUpdatedStatusSingular, {
      query: activeQuery,
    });
  }
  return formatMessage(copy.actions.resultsUpdatedStatus, {
    count: resultCount,
    query: activeQuery,
  });
}

export function SearchCorrectionBanner({
  query,
  correctedQuery,
  scopeLabel = '',
  strict,
  resultCount,
  isLoading,
  copy,
  onSearchInstead,
}: SearchCorrectionBannerProps) {
  const trimmedQuery = query.trim();
  const statusMessage = buildStatusMessage(
    trimmedQuery,
    correctedQuery,
    scopeLabel,
    resultCount,
    isLoading,
    copy
  );
  const announcement = useDebouncedAnnouncement(statusMessage);
  const showCorrection = correctedQuery !== null && trimmedQuery.length > 0;
  const showStrictNotice = !showCorrection && strict && trimmedQuery.length > 0;

  return (
    <>
      {showCorrection ? (
        <div className="border-border-subtle bg-sunken text-secondary flex flex-wrap items-center gap-x-2 gap-y-1 border-t px-4 py-2 text-xs">
          <span className="max-w-full min-w-0 text-start wrap-anywhere">
            {formatMessage(copy.actions.showingResultsFor, {
              query: correctedQuery,
            })}
          </span>
          <button
            type="button"
            onClick={onSearchInstead}
            className="text-foreground hover:text-foreground inline-flex min-h-6 max-w-full min-w-0 items-center rounded-(--just-radius-sm) px-1.5 text-start font-medium wrap-anywhere underline underline-offset-2 hover:bg-(--just-selection)"
          >
            {formatMessage(copy.actions.searchInsteadFor, {
              query: trimmedQuery,
            })}
          </button>
        </div>
      ) : null}
      {showStrictNotice ? (
        <div className="border-border-subtle bg-sunken text-secondary max-w-full min-w-0 border-t px-4 py-2 text-start text-xs wrap-anywhere">
          {formatMessage(copy.actions.strictActive, { query: trimmedQuery })}
        </div>
      ) : null}
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
      >
        {announcement}
      </div>
    </>
  );
}
