'use client';

// Client leaf: only mount the fixed-size live host when its full width fits.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { LivePart } from '@/components/molecules/live-part';
import { cn } from '@/lib/helpers/cn';
import type { FlutterScene } from '@/lib/flutter-bridge';
import type { Locale } from '@/lib/types/i18n';
import { presetScopeClass } from '@/lib/helpers/presets';
import type { JustUIPreset } from '@/lib/types/presets';

export interface PreviewStageProps {
  scene: FlutterScene;
  lang: Locale;
  preset: JustUIPreset;
  props: Record<string, string | boolean | number>;
  layout?: 'compact' | 'wide' | 'interaction';
  children: ReactNode;
}

const STAGE_HEIGHT = {
  compact: 'min-h-48',
  wide: 'min-h-60',
  interaction: 'min-h-86',
};

export function PreviewStage({
  scene,
  lang,
  preset,
  props,
  layout = 'compact',
  children,
}: PreviewStageProps) {
  const stage = useRef<HTMLDivElement>(null);
  const [fits, setFits] = useState(false);
  useEffect(() => {
    const box = stage.current;
    if (!box || typeof ResizeObserver === 'undefined') return undefined;
    const measure = () => setFits(box.clientWidth >= 320);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  const fallback = (
    <div
      className={cn(
        'relative flex w-full items-center justify-center px-5',
        STAGE_HEIGHT[layout]
      )}
    >
      <div className="flex w-full max-w-70 items-center justify-center">
        {children}
      </div>
    </div>
  );
  return (
    <div
      ref={stage}
      className="ink-paper flex min-w-0 items-center justify-center"
    >
      <div className={cn('w-full max-w-80', presetScopeClass(preset))}>
        <LivePart
          scene={scene}
          lang={lang}
          preset={preset}
          props={props}
          enabled={fits}
          preserveFallbackOnFocus
          className={STAGE_HEIGHT[layout]}
        >
          {fallback}
        </LivePart>
      </div>
    </div>
  );
}
