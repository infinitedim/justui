'use client';

// Client leaf: keeps query string and hash when switching docs locales.
import { RootProvider } from 'fumadocs-ui/provider/next';
import { useRouter } from 'next/navigation';
import type { ComponentProps, ReactNode } from 'react';
import { CustomSearchDialog } from '@/components/search';
import { isLocale, switchLocaleUrl } from '@/lib/helpers/i18n';

type RootI18nConfig = NonNullable<ComponentProps<typeof RootProvider>['i18n']>;

interface LocalizedRootProviderProps {
  i18n: Omit<RootI18nConfig, 'onLocaleChange' | 'children'>;
  children: ReactNode;
}

/**
 * Wraps Fumadocs `RootProvider` so its language switcher preserves the current
 * query string and hash fragment while keeping pages statically prerendered.
 */
export function LocalizedRootProvider({
  i18n,
  children,
}: LocalizedRootProviderProps) {
  const router = useRouter();

  return (
    <RootProvider
      theme={{ enabled: false }}
      i18n={{
        ...i18n,
        onLocaleChange: (nextLocale) => {
          if (!isLocale(nextLocale)) return;
          const target = switchLocaleUrl(
            window.location.pathname,
            nextLocale,
            window.location.search,
            window.location.hash
          );
          router.push(target);
        },
      }}
      search={{ SearchDialog: CustomSearchDialog }}
    >
      {children}
    </RootProvider>
  );
}
