'use client';

// Client leaf: mirrors SectionLinks' sliding bg-hover pill across Fumadocs sidebar items.
import { useEffect, type RefObject } from 'react';

const ITEM_SELECTOR = 'a[data-active]';
const HIGHLIGHT_ATTR = 'data-sidebar-item-highlight';

function findTarget(
  root: HTMLElement,
  hovered: HTMLAnchorElement | null,
  focused: HTMLAnchorElement | null
): HTMLAnchorElement | null {
  if (hovered && root.contains(hovered)) return hovered;
  if (focused && root.contains(focused)) return focused;
  return root.querySelector<HTMLAnchorElement>('a[data-active="true"]');
}

function positionHighlight(
  root: HTMLElement,
  pill: HTMLSpanElement,
  target: HTMLAnchorElement | null,
  instant: boolean
): void {
  if (!target) {
    pill.style.opacity = '0';
    return;
  }
  const rootRect = root.getBoundingClientRect();
  const rect = target.getBoundingClientRect();
  if (instant) pill.style.transition = 'none';
  pill.style.width = `${rect.width}px`;
  pill.style.height = `${rect.height}px`;
  pill.style.transform = `translate(${rect.left - rootRect.left}px, ${rect.top - rootRect.top}px)`;
  pill.style.opacity = '1';
  if (instant) {
    void pill.offsetHeight;
    pill.style.transition = '';
  }
}

function attachSidebarHighlight(root: HTMLElement): () => void {
  const pill = document.createElement('span');
  pill.setAttribute('aria-hidden', 'true');
  pill.setAttribute(HIGHLIGHT_ATTR, '');
  root.prepend(pill);

  let hovered: HTMLAnchorElement | null = null;
  let focused: HTMLAnchorElement | null = null;
  let positioned = false;

  const sync = (instant = false): void => {
    const target = findTarget(root, hovered, focused);
    positionHighlight(root, pill, target, instant || !positioned);
    if (target) positioned = true;
  };

  const linkFrom = (target: EventTarget | null): HTMLAnchorElement | null =>
    target instanceof Element
      ? target.closest<HTMLAnchorElement>(ITEM_SELECTOR)
      : null;

  const onPointerOver = (event: PointerEvent): void => {
    if (event.pointerType === 'touch') return;
    const link = linkFrom(event.target);
    if (link && root.contains(link) && link !== hovered) {
      hovered = link;
      sync();
    }
  };
  const onPointerLeave = (): void => {
    hovered = null;
    sync();
  };
  const onFocusIn = (event: FocusEvent): void => {
    const link = linkFrom(event.target);
    if (link && root.contains(link) && link.matches(':focus-visible')) {
      hovered = null;
      focused = link;
      sync();
    }
  };
  const onFocusOut = (): void => {
    focused = null;
    sync();
  };

  const resizeObserver = new ResizeObserver(() => sync(true));
  resizeObserver.observe(root);
  const mutationObserver = new MutationObserver(() => sync());
  mutationObserver.observe(root, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['data-active'],
  });

  root.addEventListener('pointerover', onPointerOver);
  root.addEventListener('pointerleave', onPointerLeave);
  root.addEventListener('focusin', onFocusIn);
  root.addEventListener('focusout', onFocusOut);
  sync(true);

  return () => {
    resizeObserver.disconnect();
    mutationObserver.disconnect();
    root.removeEventListener('pointerover', onPointerOver);
    root.removeEventListener('pointerleave', onPointerLeave);
    root.removeEventListener('focusin', onFocusIn);
    root.removeEventListener('focusout', onFocusOut);
    pill.remove();
  };
}

/** Syncs a single sliding hover/active highlight inside the nearest docs sidebar list. */
export function useSidebarItemHighlight(
  navRef: RefObject<HTMLElement | null>
): void {
  useEffect(() => {
    const sidebar = navRef.current?.closest('#nd-sidebar, #nd-sidebar-mobile');
    const root = sidebar?.querySelector<HTMLElement>(
      '[data-radix-scroll-area-viewport] > div[role="presentation"]'
    );
    if (!root) return undefined;
    return attachSidebarHighlight(root);
  }, [navRef]);
}
