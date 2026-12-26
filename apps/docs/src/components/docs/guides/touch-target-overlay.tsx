'use client';

// Client leaf: toggles 48x48dp minimum hit-area overlay on compact control samples.
import { useState } from 'react';
import { X } from 'lucide-react';
import { cn } from '@/lib/helpers/cn';
import { getGuidesDictionary } from '@/lib/helpers/guides-translations';
import type { Locale } from '@/lib/types';

export interface TouchTargetOverlayProps {
  lang?: Locale;
}

interface HitAreaSampleProps {
  label: string;
  showOverlay: boolean;
  children: React.ReactNode;
}

function HitAreaSample({ label, showOverlay, children }: HitAreaSampleProps) {
  return (
    <div className="flex min-w-0 flex-col items-start gap-2">
      <div
        data-hit-area={showOverlay ? 'visible' : 'hidden'}
        className={cn(
          'relative inline-flex min-h-12 min-w-12 items-center justify-center rounded-(--just-radius-sm) border border-dashed transition-colors duration-150 motion-reduce:transition-none',
          showOverlay
            ? 'border-foreground bg-hover'
            : 'border-transparent bg-transparent'
        )}
      >
        {children}
      </div>
      <span className="text-secondary font-mono text-xs">{label}</span>
    </div>
  );
}

/** Interactive visualizer comparing compact control heights to 48x48dp hit regions. */
export function TouchTargetOverlay({ lang = 'en' }: TouchTargetOverlayProps) {
  const [showOverlay, setShowOverlay] = useState(false);
  const t = getGuidesDictionary(lang).touchTarget;

  return (
    <div
      role="region"
      aria-label={t.regionLabel}
      className="not-prose border-border-subtle my-6 flex flex-col gap-4 rounded-(--just-radius-md) border p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          role="switch"
          aria-checked={showOverlay}
          onClick={() => setShowOverlay((prev) => !prev)}
          className="text-foreground inline-flex min-h-11 cursor-pointer items-center gap-3 text-sm font-medium"
        >
          <span
            aria-hidden="true"
            className={cn(
              'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors duration-150 motion-reduce:transition-none',
              showOverlay
                ? 'bg-inverse border-inverse'
                : 'bg-sunken border-border-control'
            )}
          >
            <span
              className={cn(
                'block size-4 rounded-full transition-transform duration-150 motion-reduce:transition-none',
                showOverlay
                  ? 'bg-on-inverse translate-x-6'
                  : 'bg-foreground translate-x-1'
              )}
            />
          </span>
          <span>{t.toggleLabel}</span>
        </button>

        {showOverlay ? (
          <span className="text-secondary text-xs">{t.hitAreaNote}</span>
        ) : null}
      </div>

      <div className="flex flex-wrap items-start gap-6 pt-1">
        <HitAreaSample label={t.xsLabel} showOverlay={showOverlay}>
          <button
            type="button"
            className="bg-primary-bg text-primary-fg border-primary-border just-press inline-flex h-7 cursor-pointer items-center justify-center rounded-(--just-radius-sm) border px-2.5 text-xs font-medium"
          >
            {t.actionSample}
          </button>
        </HitAreaSample>

        <HitAreaSample label={t.smLabel} showOverlay={showOverlay}>
          <button
            type="button"
            className="bg-primary-bg text-primary-fg border-primary-border just-press inline-flex h-9 cursor-pointer items-center justify-center rounded-(--just-radius-md) border px-3.5 text-xs font-medium"
          >
            {t.actionSample}
          </button>
        </HitAreaSample>

        <HitAreaSample label={t.iconButtonLabel} showOverlay={showOverlay}>
          <button
            type="button"
            aria-label={t.iconActionAria}
            className="border-border-control bg-card text-foreground hover:bg-hover inline-flex size-9 cursor-pointer items-center justify-center rounded-(--just-radius-md) border"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </HitAreaSample>
      </div>
    </div>
  );
}
