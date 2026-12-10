import type { InkPaperPageProps } from './ink-paper-page.types';

/**
 * Page shell for the Ink and Paper routes. `.ink-paper` scopes the Ink and
 * Paper tokens and Plus Jakarta Sans to this tree; `data-page-root` marks
 * what the theme-switch page curl rasterizes.
 */
export function InkPaperPage({
  nav,
  footer,
  children,
  landingScrollbars = false,
}: InkPaperPageProps) {
  return (
    <div
      data-page-root
      data-landing-scrollbars={landingScrollbars ? '' : undefined}
      className="ink-paper flex min-h-screen flex-1 flex-col"
    >
      {nav}
      <main className="flex-1">{children}</main>
      {footer}
    </div>
  );
}
