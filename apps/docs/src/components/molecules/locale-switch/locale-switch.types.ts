import type { Route } from 'next';
import type { Locale } from '@/lib/types/i18n';

export interface LocaleSwitchProps {
  /** Current page locale. */
  lang: Locale;
  /** Accessible name of the menu and fallback label for the trigger. */
  label: string;
  /** Display names rendered inside the dropdown menu, keyed by locale. */
  localeNames?: Record<Locale, string>;
  /** Accessible label for the trigger button (for example `Language: English`). */
  triggerAriaLabel?: string;
  /** Where each locale item navigates. */
  hrefs: Record<Locale, Route>;
  /** Set false when the targets are not real pages (the 404). */
  prefetch?: boolean;
  className?: string;
}
