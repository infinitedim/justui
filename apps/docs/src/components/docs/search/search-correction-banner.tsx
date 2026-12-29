'use client';

// Client leaf: displays fuzzy correction banner and debounced screen-reader result status.
import { useEffect, useState } from 'react';
import type { SearchDictionary } from '@/lib/constants/search-translations';
import { formatMessage } from '@/lib/helpers/format-message';

const STATUS_DEBOUNCE_MS = 600;

interface SearchCorrectionBannerProps {
  query: string;
  correctedQuery: string | null;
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
  resultCount: number | null,
  isLoading: boolean,
  copy: SearchDictionary
): string {
  if (query.length === 0 || isLoading || resultCount === null) return '';
  if (resultCount === 0) {
    return formatMessage(copy.actions.noResultsStatus, { query });
  }
  return formatMessage(copy.actions.resultsUpdatedStatus, {
    count: resultCount,
    query,
  });
}

export function SearchCorrectionBanner({
  query,
  correctedQuery,
  strict,
  resultCount,
  isLoading,
  copy,
  onSearchInstead,
}: SearchCorrectionBannerProps) {
  const trimmedQuery = query.trim();
  const statusMessage = buildStatusMessage(
    trimmedQuery,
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
          <span>
            {formatMessage(copy.actions.showingResultsFor, {
              query: correctedQuery,
            })}
          </span>
          <button
            type="button"
            onClick={onSearchInstead}
            className="text-foreground hover:bg-hover inline-flex min-h-6 items-center rounded-(--just-radius-sm) px-1.5 font-medium underline underline-offset-2"
          >
            {formatMessage(copy.actions.searchInsteadFor, {
              query: trimmedQuery,
            })}
          </button>
        </div>
      ) : null}
      {showStrictNotice ? (
        <div className="border-border-subtle bg-sunken text-secondary border-t px-4 py-2 text-xs">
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
