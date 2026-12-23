'use client';

// Client leaf: the one static 404 learns the requested path, its locale
// and the lookup query in the browser.
import { useEffect, useState } from 'react';
import { HtmlLang } from '@/components/html-lang';
import { SiteNav } from '@/components/organisms/site-nav';
import { InkPaperPage } from '@/components/templates/ink-paper-page';
import {
  htmlLang,
  localeFromPath,
  switchLocaleHrefs,
} from '@/lib/helpers/i18n';
import { locales } from '@/lib/constants/i18n';
import { getKitDictionary } from '@/lib/helpers/kit-translations';
import { getNotFoundDictionary } from '@/lib/helpers/not-found-translations';
import { nearestParts, normalizePartQuery } from '@/lib/helpers/part-lookup';
import { getSiteDictionary } from '@/lib/helpers/site-translations';
import { useRequestPath } from '@/lib/hooks/use-request-path';
import { NotFoundExits, NotFoundStatement } from './not-found-statement';
import { PartLookupField } from './part-lookup-field';
import { RunnerField } from './runner-field';

const META_TITLES = locales.map(
  (locale) => getNotFoundDictionary(locale).metaTitle
);

function applyLocalizedTitle(metaTitle: string): void {
  const source = META_TITLES.find(
    (candidate) => candidate !== metaTitle && document.title.includes(candidate)
  );
  if (source) {
    document.title = document.title.replace(source, metaTitle);
  }
}

/**
 * The 404 for every unknown URL. One static page serves them all, so the
 * locale (`/id/...`) and the lookup query (`/en/buton` -> `buton`) come
 * from the path once the page runs in the browser; the prerendered HTML is
 * the English page with the default nearest parts.
 */
export function NotFoundRunner() {
  const path = useRequestPath();
  const lang = localeFromPath(path);
  const t = getNotFoundDictionary(lang);
  const [typed, setTyped] = useState<string | null>(null);
  const query = typed ?? normalizePartQuery(path);
  useEffect(() => {
    // The page is prerendered once in English; swap the title text in place
    // so the layout's title template stays the single source, and watch for
    // Next.js streaming metadata updates that restore the English <title>.
    applyLocalizedTitle(t.metaTitle);
    const observer = new MutationObserver(() => {
      applyLocalizedTitle(t.metaTitle);
    });
    observer.observe(document.head, {
      childList: true,
      subtree: true,
      characterData: true,
    });
    return () => observer.disconnect();
  }, [t.metaTitle]);
  const localeHrefs = switchLocaleHrefs(path);
  return (
    <InkPaperPage
      landingScrollbars
      nav={
        <SiteNav
          lang={lang}
          localeHrefs={localeHrefs}
          showSearch={false}
          prefetchLocales={false}
        />
      }
      footer={null}
    >
      <HtmlLang lang={htmlLang(lang)} />
      <div className="mx-auto max-w-360 px-[clamp(20px,4vw,48px)] pt-[clamp(40px,5vw,64px)] pb-[clamp(48px,6vw,80px)]">
        <RunnerField
          parts={nearestParts(normalizePartQuery(query))}
          lang={lang}
          t={t}
          kit={getKitDictionary(lang)}
          site={getSiteDictionary(lang)}
        />
        <div className="mt-[clamp(36px,4.5vw,64px)] flex flex-wrap items-end justify-between gap-x-16 gap-y-8">
          <NotFoundStatement path={path} t={t} />
          <div className="flex w-full max-w-105 min-w-0 flex-[0_1_420px] flex-col gap-4">
            <PartLookupField value={query} onChange={setTyped} t={t} />
            <NotFoundExits lang={lang} t={t} />
          </div>
        </div>
      </div>
    </InkPaperPage>
  );
}
