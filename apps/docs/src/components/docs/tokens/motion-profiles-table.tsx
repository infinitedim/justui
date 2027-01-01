'use client';

// Client leaf: renders responsive motion profile specs with compact desktop table and mobile cards.
import {
  MOTION_PROFILE_TOKENS,
  type MotionProfileToken,
} from '@/lib/constants/token-docs-data';
import {
  tokenDocsTranslations,
  type TokenDocsCopy,
} from '@/lib/constants/token-docs-translations';
import type { Locale } from '@/lib/types';

export interface MotionProfilesTableProps {
  lang?: Locale;
}

function CurveRows({
  profile,
  t,
}: {
  profile: MotionProfileToken;
  t: TokenDocsCopy;
}) {
  const rows: ReadonlyArray<readonly [string, string]> = [
    [t.motion.curveDefault, profile.defaultCurve],
    [t.motion.curveEnter, profile.enterCurve],
    [t.motion.curveExit, profile.exitCurve],
  ];
  return (
    <dl className="space-y-0.5">
      {rows.map(([label, value]) => (
        <div key={label} className="flex gap-1.5">
          <dt className="text-tertiary w-12 shrink-0">{label}</dt>
          <dd className="min-w-0">
            <code className="text-foreground wrap-break-word">{value}</code>
          </dd>
        </div>
      ))}
    </dl>
  );
}

function DesktopProfilesTable({ t }: { t: TokenDocsCopy }) {
  return (
    <div
      role="region"
      // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- Keyboard users must be able to scroll the table on narrow screens.
      tabIndex={0}
      aria-label={t.motion.profilesLabel}
      className="not-prose border-border-subtle bg-card overflow-x-auto rounded-(--just-radius-lg) border max-sm:hidden"
    >
      <table className="w-full table-fixed border-collapse text-left text-xs">
        <thead>
          <tr className="border-border-subtle bg-sunken border-b">
            <th className="text-secondary w-[17%] px-2.5 py-2 font-semibold">
              {t.motion.profile}
            </th>
            <th className="text-secondary w-[24%] px-2.5 py-2 font-semibold">
              <span>{t.motion.durationsLabel}</span>
              <span className="text-tertiary block font-normal">
                {t.motion.tierNames.join(' / ')}
              </span>
            </th>
            <th className="text-secondary w-[36%] px-2.5 py-2 font-semibold">
              {t.motion.curvesLabel}
            </th>
            <th className="text-secondary w-[23%] px-2.5 py-2 font-semibold">
              {t.motion.springPhysics}
            </th>
          </tr>
        </thead>
        <tbody className="divide-border-subtle divide-y">
          {MOTION_PROFILE_TOKENS.map((profile) => (
            <tr key={profile.name} className="align-top">
              <td className="px-2.5 py-2 font-medium wrap-break-word">
                <code className="text-foreground">{profile.name}</code>
              </td>
              <td className="text-secondary px-2.5 py-2 tabular-nums">
                {profile.durations.join(' / ')} ms
              </td>
              <td className="px-2.5 py-2">
                <CurveRows profile={profile} t={t} />
              </td>
              <td className="px-2.5 py-2">
                <code className="text-foreground wrap-break-word tabular-nums">
                  {profile.springLabel}
                </code>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function MobileProfilesCards({ t }: { t: TokenDocsCopy }) {
  return (
    <div className="not-prose space-y-3 sm:hidden">
      {MOTION_PROFILE_TOKENS.map((profile) => (
        <article
          key={profile.name}
          className="border-border-subtle bg-card space-y-3 rounded-(--just-radius-lg) border p-3.5 text-xs"
        >
          <header className="border-border-subtle border-b pb-2">
            <code className="text-foreground text-sm font-semibold">
              {profile.name}
            </code>
          </header>
          <div className="flex flex-wrap gap-1.5">
            {profile.durations.map((ms, index) => (
              <span
                key={t.motion.tierNames[index] ?? index}
                className="bg-sunken border-border-subtle text-secondary rounded-(--just-radius-sm) border px-2 py-1 tabular-nums"
              >
                <span className="text-tertiary">
                  {t.motion.tierNames[index]}
                </span>{' '}
                {ms}ms
              </span>
            ))}
          </div>
          <CurveRows profile={profile} t={t} />
          <div className="border-border-subtle flex items-baseline justify-between gap-2 border-t pt-1.5">
            <span className="text-tertiary">{t.motion.springPhysics}</span>
            <code className="text-foreground text-right tabular-nums">
              {profile.springLabel}
            </code>
          </div>
        </article>
      ))}
    </div>
  );
}

/** Responsive comparison table for JustMotionProfile presets across desktop and mobile. */
export function MotionProfilesTable({ lang = 'en' }: MotionProfilesTableProps) {
  const t = tokenDocsTranslations[lang];
  return (
    <div className="my-6 min-w-0">
      <DesktopProfilesTable t={t} />
      <MobileProfilesCards t={t} />
    </div>
  );
}
