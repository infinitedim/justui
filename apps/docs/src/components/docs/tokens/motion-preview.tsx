'use client';

// Client leaf: manages playback, slow-mo, reduced-motion, and curve selection for motion previews.
import { useEffect, useRef, useState } from 'react';
import { CURVE_TOKENS, type CurveToken } from '@/lib/constants/token-docs-data';
import { tokenDocsTranslations } from '@/lib/constants/token-docs-translations';
import type { Locale } from '@/lib/types';
import { CurvePlot } from './motion-preview-curves';
import { DurationSection } from './motion-preview-duration';
import { SpringPlot } from './motion-preview-springs';

const FALLBACK: CurveToken = {
  name: 'emphasized',
  points: [0.2, 0, 0, 1],
  label: 'Cubic(0.2, 0.0, 0.0, 1.0)',
};

/** Interactive preview of JustDuration, JustCurves, and JustSpring motion tokens. */
export function MotionPreview({ lang = 'en' }: { lang?: Locale }) {
  const t = tokenDocsTranslations[lang];
  const [hasPlayed, setHasPlayed] = useState(false);
  const [atEnd, setAtEnd] = useState(false);
  const [slowMo, setSlowMo] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [curve, setCurve] = useState<CurveToken>(CURVE_TOKENS[0] ?? FALLBACK);
  const raf = useRef<number>(0);

  useEffect(() => () => window.cancelAnimationFrame(raf.current), []);

  function play(): void {
    window.cancelAnimationFrame(raf.current);
    setHasPlayed(true);
    if (!atEnd) return setAtEnd(true);
    setAtEnd(false);
    raf.current = window.requestAnimationFrame(() => {
      raf.current = window.requestAnimationFrame(() => setAtEnd(true));
    });
  }

  return (
    <div className="not-prose border-border-subtle bg-card my-6 min-w-0 space-y-5 rounded-(--just-radius-lg) border p-4">
      <DurationSection
        t={t}
        atEnd={atEnd}
        hasPlayed={hasPlayed}
        slowMo={slowMo}
        reduced={reduced}
        onPlay={play}
        onSlowMo={setSlowMo}
        onReduced={setReduced}
      />
      <CurvePlot
        t={t}
        active={curve}
        onSelect={(c) => {
          setCurve(c);
          play();
        }}
        atEnd={atEnd}
        ms={reduced ? 0 : slowMo ? 2000 : 400}
      />
      <SpringPlot t={t} />
    </div>
  );
}
