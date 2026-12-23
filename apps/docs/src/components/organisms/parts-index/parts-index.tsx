import { getComponentsPageDictionary } from '@/lib/helpers/components-page-translations';
import { formatMessage } from '@/lib/helpers/format-message';
import { getKitDictionary } from '@/lib/helpers/kit-translations';
import { getLandingDictionary } from '@/lib/helpers/landing-translations';
import { PART_GROUPS } from '@/lib/constants/part-groups';
import { PART_COUNT } from '@/lib/constants/parts';
import { getSiteDictionary } from '@/lib/helpers/site-translations';
import { PartRunner } from './part-runner';
import type { PartCopy, PartsIndexProps } from './parts-index.types';

/**
 * Every public part on six runners, live in the visitor's preset. Rendered
 * as `#parts` (`h2`/`h3`) on landing and as the full components page
 * (`h1`/`h2`) at `/[lang]/docs/components`.
 */
export function PartsIndex({ lang, variant = 'page' }: PartsIndexProps) {
  const page = getComponentsPageDictionary(lang);
  const copy: PartCopy = {
    lang,
    page,
    kit: getKitDictionary(lang),
    copied: getSiteDictionary(lang).copied,
  };
  const isLanding = variant === 'landing';
  const leadTemplate = isLanding
    ? getLandingDictionary(lang).landingPartsLead
    : page.lead;
  const Heading = isLanding ? 'h2' : 'h1';
  const RunnerHeading = isLanding ? 'h3' : 'h2';

  const content = (
    <div
      className={
        isLanding
          ? 'mx-auto max-w-360 px-[clamp(20px,4vw,48px)] py-[clamp(72px,9vw,128px)]'
          : 'mx-auto max-w-360 px-[clamp(20px,4vw,48px)] pt-[clamp(40px,5vw,64px)] pb-[clamp(72px,9vw,128px)]'
      }
    >
      <div className="flex max-w-[64ch] flex-col gap-4">
        <Heading
          id={isLanding ? 'landing-parts' : undefined}
          className="max-w-[20ch] text-[clamp(32px,4.2vw,56px)] leading-[1.06] font-bold tracking-[-0.03em] text-balance"
        >
          {page.title}
        </Heading>
        <p className="text-ip-text-secondary text-[17px] leading-[1.6] text-pretty">
          {formatMessage(leadTemplate, { count: PART_COUNT })}
        </p>
      </div>
      <div className="mt-[clamp(40px,5vw,64px)] flex flex-col gap-10">
        {PART_GROUPS.map((group) => (
          <PartRunner
            key={group.id}
            group={group}
            copy={copy}
            headingLevel={RunnerHeading}
          />
        ))}
      </div>
    </div>
  );

  if (isLanding) {
    return (
      <section
        id="parts"
        aria-labelledby="landing-parts"
        className="bg-ip-canvas border-ip-border-subtle scroll-mt-20 border-t"
      >
        {content}
      </section>
    );
  }

  return content;
}
