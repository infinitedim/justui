/** How long to wait for next-themes to flip the html class. */
const COMMIT_TIMEOUT_MS = 500;

/**
 * Applies the theme and resolves once the html class has changed and the
 * new theme has painted (or after a short timeout).
 */
export function commitTheme(apply: () => void, dark: boolean): Promise<void> {
  const html = document.documentElement;
  return new Promise((resolve) => {
    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      observer.disconnect();
      window.clearTimeout(timer);
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
    };
    const observer = new MutationObserver(() => {
      if (html.classList.contains('dark') === dark) done();
    });
    observer.observe(html, { attributes: true, attributeFilter: ['class'] });
    const timer = window.setTimeout(done, COMMIT_TIMEOUT_MS);
    apply();
    if (html.classList.contains('dark') === dark) done();
  });
}
