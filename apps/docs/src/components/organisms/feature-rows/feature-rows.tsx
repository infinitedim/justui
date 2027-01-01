import { getKitDictionary } from '@/lib/helpers/kit-translations';
import { getLandingDictionary } from '@/lib/helpers/landing-translations';
import { partDir, partMainFile } from '@/lib/helpers/parts';
import type { FeatureRowsProps, StageCopy } from './feature-rows.types';
import { WhatYouGetStage } from './what-you-get-stage';

const PART = 'button';

/** "After the cut, the file is yours." 2-chapter section with sticky stage. */
export function FeatureRows({ lang }: FeatureRowsProps) {
  const t = getLandingDictionary(lang);
  const kit = getKitDictionary(lang);
  const filePath = `${partDir(PART)}/${partMainFile(PART)}`;

  const copy: StageCopy = {
    checksumVerified: t.checksumVerified,
    sourceTitle: t.sourceTitle,
    sourceBody: t.sourceBody,
    dryRunNote: t.dryRunNote,
    diffNote: t.diffNote,
    textTitle: t.textTitle,
    textBody: t.textBody,
    surfaceColumn: t.surfaceColumn,
    textColumn: t.textColumn,
    onPaper: t.onPaper,
    onInk: t.onInk,
    save: kit.save,
    saveDraft: kit.saveDraft,
  };

  return (
    <section aria-labelledby="landing-features">
      <div className="mx-auto max-w-360 px-[clamp(20px,4vw,48px)] py-[clamp(72px,9vw,128px)]">
        <div className="flex max-w-[64ch] flex-col gap-4">
          <h2
            id="landing-features"
            className="m-0 max-w-[20ch] text-[clamp(32px,4.2vw,56px)] leading-[1.06] font-bold tracking-[-0.03em] text-balance"
          >
            {t.featuresTitle}
          </h2>
          <p className="text-ip-text-secondary m-0 text-[17px] leading-[1.6] text-pretty">
            {t.featuresLead}
          </p>
        </div>
        <WhatYouGetStage filePath={filePath} copy={copy} />
      </div>
    </section>
  );
}
