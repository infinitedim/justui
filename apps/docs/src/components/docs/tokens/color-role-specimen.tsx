import { CircleAlert } from 'lucide-react';
import {
  tokenDocsTranslations,
  type TokenDocsCopy,
} from '@/lib/constants/token-docs-translations';
import { roles } from '@/lib/tokens.generated';
import type { Locale } from '@/lib/types';

type Mode = keyof typeof roles;
type Copy = TokenDocsCopy['colors'];
const MODES: ReadonlyArray<Mode> = ['light', 'dark'];

function SpecimenContent({ mode, copy }: { mode: Mode; copy: Copy }) {
  const color = roles[mode];
  return (
    <div
      className="space-y-3 rounded-(--just-radius-sm) border p-3"
      style={{
        backgroundColor: color.surface,
        borderColor: color.borderSubtle,
      }}
    >
      <code className="text-xs" style={{ color: color.textSecondary }}>
        surface / borderSubtle
      </code>
      <div>
        <strong className="block text-sm font-semibold">
          {copy.specimenHeading}
        </strong>
        <p className="mt-1 text-xs" style={{ color: color.textSecondary }}>
          {copy.specimenBody}
        </p>
      </div>
      <div
        className="flex items-start gap-2 rounded-(--just-radius-xs) p-2 text-xs"
        style={{
          backgroundColor: color.errorTint,
          color: color.error,
        }}
      >
        <CircleAlert aria-hidden="true" className="size-4 shrink-0" />
        <span>{copy.specimenError}</span>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <code className="text-xs" style={{ color: color.textSecondary }}>
          error / errorTint
        </code>
        <span
          className="inline-flex min-h-9 items-center rounded-(--just-radius-xs) px-3 text-xs font-medium"
          style={{
            backgroundColor: color.inverse,
            color: color.onInverse,
          }}
        >
          {copy.specimenAction}
        </span>
      </div>
    </div>
  );
}

function SpecimenCard({ mode, copy }: { mode: Mode; copy: Copy }) {
  const color = roles[mode];
  return (
    <div
      className="min-w-0 space-y-3 rounded-(--just-radius-md) border p-4"
      style={{
        backgroundColor: color.canvas,
        borderColor: color.borderControl,
        color: color.textPrimary,
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <strong className="text-sm font-semibold">
          {mode === 'light' ? copy.light : copy.dark}
        </strong>
        <code className="text-xs" style={{ color: color.textSecondary }}>
          canvas
        </code>
      </div>
      <SpecimenContent mode={mode} copy={copy} />
      <code
        className="block text-right text-xs"
        style={{ color: color.textSecondary }}
      >
        inverse / onInverse
      </code>
    </div>
  );
}

/** Shows semantic color roles in the same small UI across both themes. */
export function ColorRoleSpecimen({ lang }: { lang: Locale }) {
  const copy = tokenDocsTranslations[lang].colors;
  return (
    <figure className="not-prose space-y-3">
      <figcaption className="text-foreground text-sm font-semibold">
        {copy.specimenTitle}
      </figcaption>
      <div className="grid gap-3 md:grid-cols-2">
        {MODES.map((mode) => (
          <SpecimenCard key={mode} mode={mode} copy={copy} />
        ))}
      </div>
    </figure>
  );
}
