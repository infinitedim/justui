import {
  useEffect,
  useLayoutEffect,
  type Dispatch,
  type RefObject,
  type SetStateAction,
} from 'react';
import { prefersReducedMotion } from '@/lib/helpers/prefers-reduced-motion';

const OPEN_DURATION_MS = 150;
const OPEN_EASING = 'cubic-bezier(0.16, 1, 0.3, 1)';

export interface SelectKeyInput {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
}

export type SelectKeyAction =
  | { kind: 'none' }
  | { kind: 'open'; index: number }
  | { kind: 'close' }
  | { kind: 'tab-close' }
  | { kind: 'move'; index: number }
  | { kind: 'commit'; index: number };

function findTypeaheadIndex<T extends string>(
  options: readonly T[],
  key: string,
  currentIndex: number
): number | null {
  if (key.length !== 1 || key === ' ' || options.length === 0) return null;
  const needle = key.toLowerCase();
  for (let offset = 1; offset <= options.length; offset += 1) {
    const index = (currentIndex + offset) % options.length;
    if (options[index]?.toLowerCase().startsWith(needle)) return index;
  }
  return null;
}

export function resolveSelectKeyAction<T extends string>(
  event: SelectKeyInput,
  open: boolean,
  options: readonly T[],
  selectedIndex: number,
  activeIndex: number
): SelectKeyAction {
  const { key, ctrlKey, metaKey, altKey } = event;
  const lastIndex = Math.max(0, options.length - 1);
  if (options.length === 0) return { kind: 'none' };
  const isPrintable = !ctrlKey && !metaKey && !altKey;
  if (!open) {
    if (
      key === 'ArrowDown' ||
      key === 'ArrowUp' ||
      key === 'Enter' ||
      key === ' '
    )
      return { kind: 'open', index: selectedIndex };
    if (key === 'Home') return { kind: 'open', index: 0 };
    if (key === 'End') return { kind: 'open', index: lastIndex };
    const match = isPrintable
      ? findTypeaheadIndex(options, key, selectedIndex)
      : null;
    return match !== null ? { kind: 'open', index: match } : { kind: 'none' };
  }
  if (key === 'Escape') return { kind: 'close' };
  if (key === 'Tab') return { kind: 'tab-close' };
  if (key === 'ArrowDown')
    return { kind: 'move', index: (activeIndex + 1) % options.length };
  if (key === 'ArrowUp')
    return {
      kind: 'move',
      index: (activeIndex - 1 + options.length) % options.length,
    };
  if (key === 'Home') return { kind: 'move', index: 0 };
  if (key === 'End') return { kind: 'move', index: lastIndex };
  if (key === 'Enter' || key === ' ')
    return { kind: 'commit', index: activeIndex };
  const match = isPrintable
    ? findTypeaheadIndex(options, key, activeIndex)
    : null;
  return match !== null ? { kind: 'move', index: match } : { kind: 'none' };
}

export function applySelectAction<T extends string>(
  action: SelectKeyAction,
  options: readonly T[],
  preventDefault: () => void,
  handlers: {
    openAt: (index: number) => void;
    close: () => void;
    move: (index: number) => void;
    select: (option: T) => void;
  }
): void {
  if (action.kind === 'none') return;
  if (action.kind === 'tab-close') {
    handlers.close();
    return;
  }
  preventDefault();
  if (action.kind === 'open') handlers.openAt(action.index);
  else if (action.kind === 'close') handlers.close();
  else if (action.kind === 'move') handlers.move(action.index);
  else {
    const option = options[action.index];
    if (option !== undefined) handlers.select(option);
  }
}

export function useOutsideDismiss(
  containerRef: RefObject<HTMLDivElement | null>,
  open: boolean,
  setOpen: Dispatch<SetStateAction<boolean>>
): void {
  useEffect(() => {
    if (!open) return;
    function handlePointerDown(event: PointerEvent): void {
      const container = containerRef.current;
      if (
        container &&
        event.target instanceof Node &&
        !container.contains(event.target)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [containerRef, open, setOpen]);
}

export function useListboxReveal(
  listboxRef: RefObject<HTMLUListElement | null>,
  open: boolean
): void {
  useLayoutEffect(() => {
    const node = listboxRef.current;
    if (!open || !node || prefersReducedMotion() || !node.animate) return;
    node.animate(
      [
        { opacity: 0, transform: 'translateY(-4px)' },
        { opacity: 1, transform: 'translateY(0)' },
      ],
      { duration: OPEN_DURATION_MS, easing: OPEN_EASING }
    );
  }, [listboxRef, open]);
}
