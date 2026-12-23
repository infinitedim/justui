import { isLocale } from '@/lib/helpers/i18n';
import type { Locale } from '@/lib/types/i18n';
import { ButtonPlayground } from '@/components/docs/button-playground';
import { DialogPlayground } from './dialog-playground';
import { InputPlayground } from './input-playground';

/** The currently migrated playground adapters, kept separate from the catalog. */
export const PLAYGROUND_ADAPTERS = {
  button: ButtonPlayground,
  input: InputPlayground,
  dialog: DialogPlayground,
};

export type PlaygroundSlug = keyof typeof PLAYGROUND_ADAPTERS;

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
