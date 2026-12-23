'use client';

// Client leaf: vertical timeline progress and inked step nodes track viewport scroll.
import { useLayoutEffect, useRef } from 'react';
import { InstallCommand } from '@/components/organisms/install-command';
import { formatMessage } from '@/lib/helpers/format-message';
import { getLandingDictionary } from '@/lib/helpers/landing-translations';
import { partDir, partFiles, partMainFile } from '@/lib/helpers/parts';
import { clamp01, viewportProgress } from '@/lib/helpers/scroll-progress';
import { getSiteDictionary } from '@/lib/helpers/site-translations';
import { useReducedMotion } from '@/lib/hooks/use-reduced-motion';
import { useScrollFrame } from '@/lib/hooks/use-scroll-frame';
import {
  CommandBox,
  InstallClosingBeat,
  InstallStep,
  WrittenFiles,
  WrittenLine,
} from './install-step';
import type { InstallStepsProps } from './install-steps.types';

/** What `justui init` writes (packages/cli: config.rs and init.rs). */
const INIT_WRITES = ['justui.config.yaml', 'lib/core/theme/just_theme.dart'];
const PART = 'button';

/** Draws each vertical step connector in sequence and fills the reached node. */
function drawRules(list: HTMLElement | null, done: boolean): void {
  if (!list) return;
  const rules = list.querySelectorAll<HTMLElement>('[data-step-rule]');
  const nodes = list.querySelectorAll<HTMLElement>('[data-step-node]');
  const top = list.getBoundingClientRect().top;
  const progress = done
    ? 1
    : viewportProgress(top, window.innerHeight, 0.7, 0.85);

  rules.forEach((rule, index) => {
    const scale = clamp01(progress * rules.length - index);
    rule.style.transform = `scaleY(${String(scale)})`;
  });

  nodes.forEach((node, index) => {
    const isEnd = node.dataset.stepNode === 'end';
    const lit = done || (isEnd ? progress >= 0.999 : progress > index / 3);
    node.style.backgroundColor = lit ? 'var(--ip-text-primary)' : 'transparent';
    node.style.borderColor = lit
      ? 'var(--ip-text-primary)'
      : 'var(--ip-border-control)';
    if (!isEnd) {
      node.style.color = lit ? 'var(--ip-canvas)' : 'var(--ip-text-primary)';
    }
  });
}

function InstallStepsHeader({ title, lead }: { title: string; lead: string }) {
  return (
    <div className="flex max-w-[64ch] flex-col gap-4">
      <h2
        id="landing-install"
        className="m-0 max-w-[20ch] text-[clamp(32px,4.2vw,56px)] leading-[1.06] font-bold tracking-[-0.03em] text-balance"
      >
        {title}
      </h2>
      <p className="text-ip-text-secondary m-0 text-[17px] leading-[1.6] text-pretty">
        {lead}
      </p>
    </div>
  );
}

/** "From an empty project to your first part." dark band timeline. */
export function InstallSteps({ lang }: InstallStepsProps) {
  const t = getLandingDictionary(lang);
  const site = getSiteDictionary(lang);
  const reduced = useReducedMotion();
  const steps = useRef<HTMLOListElement | null>(null);

  useScrollFrame(!reduced, () => drawRules(steps.current, false));
  useLayoutEffect(() => {
    if (reduced) drawRules(steps.current, true);
  }, [reduced]);

  const copy = {
    copyLabel: site.copyCommand,
    copyText: site.copy,
    copiedText: site.copied,
  };

  return (
    <section
      aria-labelledby="landing-install"
      className="ink-paper-invert text-ip-text-primary bg-(--ip-band)"
    >
      <div className="mx-auto max-w-360 px-[clamp(20px,4vw,48px)] py-[clamp(72px,9vw,128px)]">
        <InstallStepsHeader title={t.installTitle} lead={t.installLead} />
        <ol ref={steps} className="m-0 mt-[clamp(40px,5vw,64px)] list-none p-0">
          <InstallStep
            number={1}
            title={t.stepInstall}
            description={t.stepInstallBody}
            writes={
              <WrittenFiles label={t.stepInstallAdds}>
                <WrittenLine path={t.stepInstallPath} />
              </WrittenFiles>
            }
          >
            <InstallCommand lang={lang} size="compact" />
          </InstallStep>
          <InstallStep
            number={2}
            title={t.stepInit}
            description={t.stepInitBody}
            writes={
              <WrittenFiles label={t.stepInitWrites}>
                {INIT_WRITES.map((file) => (
                  <WrittenLine key={file} path={file} />
                ))}
              </WrittenFiles>
            }
          >
            <CommandBox command="justui init" {...copy} />
          </InstallStep>
          <InstallStep
            number={3}
            title={t.stepAdd}
            description={t.stepAddBody}
            writes={
              <WrittenFiles label={t.stepAddLands}>
                <WrittenLine path={`${partDir(PART)}/${partMainFile(PART)}`} />
                <WrittenLine
                  path={formatMessage(t.moreFiles, {
                    count: partFiles(PART).length - 1,
                  })}
                  muted
                />
              </WrittenFiles>
            }
          >
            <CommandBox command={`justui add ${PART}`} {...copy} />
          </InstallStep>
          <InstallClosingBeat part={PART} bridge={t.installBridge} />
        </ol>
      </div>
    </section>
  );
}
