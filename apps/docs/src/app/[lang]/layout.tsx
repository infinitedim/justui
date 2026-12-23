import { RootProvider } from 'fumadocs-ui/provider/next';
import { i18nProvider } from 'fumadocs-ui/i18n';
import { translations } from '@/lib/constants/layout-translations';
import { HtmlLang } from '@/components/html-lang';
import { CustomSearchDialog } from '@/components/search';
import { notFound } from 'next/navigation';
import { htmlLang, isLocale, localeStaticParams } from '@/lib/helpers/i18n';
import type { Viewport } from 'next';
import type { ReactNode } from 'react';
import { fontVariables } from '@/lib/constants/fonts';
import { roles } from '@/lib/tokens.generated';

/**
 * Only the statically known locales are valid `[lang]` segments.
 * Any other value (e.g. `/fr`, `/robots.txt`, `/wp-login.php`) triggers 404.
 */
export const dynamicParams = false;

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: roles.light.canvas },
    { media: '(prefers-color-scheme: dark)', color: roles.dark.canvas },
  ],
};

export function generateStaticParams() {
  return localeStaticParams();
}

export default async function LangLayout({
  params,
  children,
}: {
  params: Promise<{ lang: string }>;
  children: ReactNode;
}) {
  const lang = (await params).lang;

  // Belt-and-suspenders guard: dynamicParams=false handles the normal case,
  // but this protects against edge cases in development/ISR revalidation.
  if (!isLocale(lang)) notFound();
  const docLang = htmlLang(lang);

  return (
    <html lang={docLang} suppressHydrationWarning>
      <head />
      <body
        className={`${fontVariables} bg-background text-foreground flex min-h-screen flex-col font-sans antialiased`}
      >
        {/* Update <html lang> on client-side route transitions */}
        <HtmlLang lang={docLang} />
        {/*
         * theme={{ enabled: false }} -- ThemeProvider is already mounted in the
         * root layout. Disabling it here prevents a second (re-rendering) ThemeProvider
         * from being created on every locale navigation, which is what caused the
         * React 19 "Encountered a script tag" warning.
         */}
        <RootProvider
          theme={{ enabled: false }}
          i18n={i18nProvider(translations, lang)}
          // One search dialog for the whole site: Ctrl+K and the search
          // triggers (landing nav, docs sidebar) all open CustomSearchDialog.
          search={{ SearchDialog: CustomSearchDialog }}
        >
          {children}
        </RootProvider>
      </body>
    </html>
  );
}
