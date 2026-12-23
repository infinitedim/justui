import type { KeyboardEvent } from 'react';

export interface UseRovingTabsReturn<T extends string> {
  registerTab: (id: T) => (node: HTMLButtonElement | null) => void;
  onKeyDown: (event: KeyboardEvent<HTMLElement>) => void;
}
