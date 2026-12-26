'use client';

// Client leaf: footer keyboard hints and active-component CLI copy action with Ctrl/Cmd+C.
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { ArrowDown, ArrowUp, Check, Copy, CornerDownLeft } from 'lucide-react';
import type { SearchResultItem } from 'fumadocs-core/search/client';
import {
  SearchDialogFooter,
  useSearch,
  type SearchItemType,
} from 'fumadocs-ui/components/dialog/search';
import type { SearchDictionary } from '@/lib/constants/search-translations';
import { cn } from '@/lib/helpers/cn';
import { resolveComponentCliCommand } from '@/lib/helpers/search-cli';

function findActiveItemUrl(
  activeId: string | null,
  results: readonly SearchResultItem[] | undefined,
  emptyItems: readonly SearchItemType[],
  showEmpty: boolean
): string | null {
  if (activeId === null) return null;
  if (!showEmpty && results !== undefined) {
    for (const item of results) {
      if (item.type === 'table') {
        const hit = item.rows.find((row) => row.id === activeId);
        if (hit !== undefined) return hit.url;
      } else if (item.id === activeId) return item.url;
    }
    return null;
  }
  const hit = emptyItems.find((i) => i.id === activeId && i.type !== 'action');
  return hit !== undefined && hit.type !== 'action' ? hit.url : null;
}

function hasActiveTextSelection(): boolean {
  const el = document.activeElement;
  const inputSel =
    (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) &&
    el.selectionStart !== null &&
    el.selectionEnd !== null &&
    el.selectionStart !== el.selectionEnd;
  return inputSel || (window.getSelection()?.toString().length ?? 0) > 0;
}

async function writeToClipboard(text: string): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.clipboard) return false;
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Intentional fallback: clipboard failures surface inline status feedback.
    return false;
  }
}

const isCopyKey = (e: KeyboardEvent): boolean =>
  (e.metaKey || e.ctrlKey) &&
  !e.shiftKey &&
  !e.altKey &&
  e.key.toLowerCase() === 'c';

function KeyHint({ keys, label }: { keys: React.ReactNode; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <kbd className="border-border-control bg-card text-foreground inline-flex h-5 min-w-5 items-center justify-center gap-0.5 rounded-(--just-radius-xs) border px-1.5 font-mono text-xs font-medium">
        {keys}
      </kbd>
      <span>{label}</span>
    </span>
  );
}

function CliCopyControl(p: {
  command: string;
  status: 'copied' | 'failed' | null;
  copy: SearchDictionary;
  onCopy: () => void;
}) {
  const Icon = p.status === 'copied' ? Check : Copy;
  return (
    <div className="flex min-w-0 items-center gap-2">
      <button
        type="button"
        title={p.copy.actions.copyCli}
        onClick={p.onCopy}
        className="border-border-control bg-card text-foreground hover:bg-hover inline-flex min-h-7 min-w-0 items-center gap-1.5 rounded-(--just-radius-sm) border px-2 py-1 text-xs font-medium"
      >
        <Icon className="size-3.5 shrink-0" aria-hidden="true" />
        <code className="truncate font-mono">{p.command}</code>
        <span className="text-tertiary max-sm:hidden">
          {p.copy.hints.copy}
        </span>
        <span className="sr-only"> - {p.copy.actions.copyCli}</span>
      </button>
      {p.status !== null ? (
        <span
          role="status"
          className="text-foreground shrink-0 text-xs font-medium"
        >
          {p.status === 'copied'
            ? p.copy.actions.copied
            : p.copy.actions.copyFailed}
        </span>
      ) : null}
    </div>
  );
}

function useCliCopy(
  open: boolean,
  command: string | null,
  activeId: string | null
) {
  const [state, setState] = useState<{
    status: 'copied' | 'failed';
    itemId: string;
  } | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timerRef.current !== null) clearTimeout(timerRef.current);
    },
    []
  );
  async function triggerCopy(cmd: string, itemId: string): Promise<void> {
    const ok = await writeToClipboard(cmd);
    setState({ status: ok ? 'copied' : 'failed', itemId });
    if (timerRef.current !== null) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      setState(null);
      timerRef.current = null;
    }, 2000);
  }
  useEffect(() => {
    if (!open || command === null || activeId === null) return;
    const onKeyDown = (event: KeyboardEvent): void => {
      if (!isCopyKey(event) || hasActiveTextSelection()) return;
      event.preventDefault();
      void triggerCopy(command, activeId);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, command, activeId]);
  return {
    status: state?.itemId === activeId ? state.status : null,
    copyNow: () => {
      if (command !== null && activeId !== null)
        void triggerCopy(command, activeId);
    },
  };
}

export function SearchFooterBar({
  copy,
  emptyItems,
  showEmptyState,
}: {
  copy: SearchDictionary;
  emptyItems: readonly SearchItemType[];
  showEmptyState: boolean;
}) {
  const { open, data, getActive, subscribeActive } = useSearch();
  const activeId = useSyncExternalStore(subscribeActive, getActive, getActive);
  const hasItems = showEmptyState
    ? emptyItems.length > 0
    : (data?.items.length ?? 0) > 0;
  const url = findActiveItemUrl(
    activeId,
    data?.items,
    emptyItems,
    showEmptyState
  );
  const command = url !== null ? resolveComponentCliCommand(url) : null;
  const { status, copyNow } = useCliCopy(open, command, activeId);
  if (!hasItems && command === null) return null;

  const arrows = (
    <>
      <ArrowUp className="size-3" aria-hidden="true" />
      <ArrowDown className="size-3" aria-hidden="true" />
    </>
  );
  return (
    <SearchDialogFooter
      className={cn(
        'border-border-subtle bg-sunken text-secondary px-4 py-2 text-xs',
        command === null && 'max-sm:hidden'
      )}
    >
      <div className="flex min-h-7 flex-wrap items-center justify-between gap-2">
        {hasItems ? (
          <div className="items-center gap-3 max-sm:hidden sm:flex">
            <KeyHint keys={arrows} label={copy.hints.navigate} />
            <KeyHint
              keys={<CornerDownLeft className="size-3" aria-hidden="true" />}
              label={copy.hints.open}
            />
          </div>
        ) : null}
        {command !== null ? (
          <CliCopyControl
            command={command}
            status={status}
            copy={copy}
            onCopy={copyNow}
          />
        ) : null}
      </div>
    </SearchDialogFooter>
  );
}
