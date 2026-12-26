'use client';

// Client leaf: mirrors docs sidebar's sliding bg-hover pill across search dialog options.
import { useEffect, type RefObject } from 'react';

const LIST_SELECTOR = '#fd-search-list';
const ACTIVE_OPTION_SELECTOR = '[role="option"][aria-selected="true"]';
const HIGHLIGHT_ATTR = 'data-search-item-highlight';
const READY_ATTR = 'data-search-highlight-ready';

function positionSearchPill(
  list: HTMLElement,
  pill: HTMLSpanElement,
  instant: boolean
): void {
  const target = list.querySelector<HTMLElement>(ACTIVE_OPTION_SELECTOR);
  if (!target) {
    pill.style.opacity = '0';
    pill.style.height = '0px';
    return;
  }
  const listRect = list.getBoundingClientRect();
  const rect = target.getBoundingClientRect();
  const top = rect.top - listRect.top + list.scrollTop - list.clientTop;
  const left = rect.left - listRect.left + list.scrollLeft - list.clientLeft;

  if (instant) pill.style.transition = 'none';
  pill.style.width = `${rect.width}px`;
  pill.style.height = `${rect.height}px`;
  pill.style.transform = `translate(${left}px, ${top}px)`;
  if (instant) {
    void pill.offsetHeight;
    pill.style.transition = '';
  }
  pill.style.opacity = '1';
}

function attachSearchHighlight(list: HTMLElement): () => void {
  const pill = document.createElement('span');
  pill.setAttribute('aria-hidden', 'true');
  pill.setAttribute('role', 'presentation');
  pill.setAttribute(HIGHLIGHT_ATTR, '');
  list.setAttribute(READY_ATTR, '');
  list.prepend(pill);

  let shown = false;
  const sync = (instant = false): void => {
    const hasTarget = list.querySelector(ACTIVE_OPTION_SELECTOR) !== null;
    positionSearchPill(list, pill, instant || !shown);
    shown = hasTarget;
  };

  const resizeObserver = new ResizeObserver(() => sync(true));
  resizeObserver.observe(list);
  const mutationObserver = new MutationObserver(() => sync());
  mutationObserver.observe(list, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['aria-selected'],
  });

  sync(true);

  return () => {
    resizeObserver.disconnect();
    mutationObserver.disconnect();
    list.removeAttribute(READY_ATTR);
    pill.remove();
  };
}

/** Syncs a single sliding hover/active pill inside `#fd-search-list` matching the docs sidebar. */
export function useSearchItemHighlight(
  hostRef: RefObject<HTMLElement | null>
): void {
  useEffect(() => {
    if (
      typeof ResizeObserver === 'undefined' ||
      typeof MutationObserver === 'undefined'
    ) {
      return undefined;
    }
    const container = hostRef.current;
    if (!container) return undefined;

    let cleanup: (() => void) | undefined;
    const mount = (): void => {
      const list = container.querySelector<HTMLElement>(LIST_SELECTOR);
      if (!list || list.hasAttribute(READY_ATTR)) return;
      cleanup = attachSearchHighlight(list);
    };

    mount();
    if (cleanup !== undefined) return cleanup;

    const watcher = new MutationObserver(() => {
      mount();
      if (cleanup !== undefined) watcher.disconnect();
    });
    watcher.observe(container, { childList: true, subtree: true });

    return () => {
      watcher.disconnect();
      cleanup?.();
    };
  }, [hostRef]);
}
