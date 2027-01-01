import { isLocale } from '@/lib/helpers/i18n';
import type { Locale } from '@/lib/types';
import { PLAYGROUND_ADAPTERS } from './playground-adapters';

export { PLAYGROUND_ADAPTERS } from './playground-adapters';

type PlaygroundSlug = keyof typeof PLAYGROUND_ADAPTERS;

/** Server entry point for a single component's interactive documentation. */
export function ComponentPlayground({
  slug,
  lang,
}: {
  slug: PlaygroundSlug;
  lang: Locale;
}) {
  if (!Object.hasOwn(PLAYGROUND_ADAPTERS, slug) || !isLocale(lang)) return null;
  const Adapter = PLAYGROUND_ADAPTERS[slug];
  return <Adapter lang={lang} />;
}
