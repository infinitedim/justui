'use client';

// Client leaf: reads active theme and tracks preset and press-effect state for shadow previews.
import { useState, useSyncExternalStore } from 'react';
import { useTheme } from 'next-themes';
import { ChoiceField } from '@/components/docs/playground/choice-fields';
import { PRESETS } from '@/lib/constants';
import {
  SHADOW_TOKENS,
  type ShadowToken,
} from '@/lib/constants/token-docs-data';
import {
  tokenDocsTranslations,
  type TokenDocsCopy,
} from '@/lib/constants/token-docs-translations';
import { cn } from '@/lib/helpers/cn';
import { presetScopeClass } from '@/lib/helpers/presets';
import type { JustUIPreset, Locale } from '@/lib/types';
import { TokenCopyButton } from './token-copy-button';
import { shadowCss } from './token-fluid-math';

// Hydration has no external events; React compares server and client snapshots.
const subscribe = () => () => {};
export interface ShadowsPreviewProps {
  lang?: Locale;
}

interface ShadowCardProps {
  token: ShadowToken;
  usage: string;
  preset: JustUIPreset;
  isDark: boolean;
  t: TokenDocsCopy;
}
function ShadowCard({ token, usage, preset, isDark, t }: ShadowCardProps) {
  const tokenName = `shadows.${token.name}`;
  const neobrutal = preset === 'neobrutalism';
  const { defaultElevation, neoOffset } = token;
  const boxShadow = shadowCss(preset, isDark, defaultElevation, neoOffset);
  const specLabel = neobrutal
    ? `${token.neoOffset}px / 0px blur`
    : token.defaultElevation === null
      ? t.shadows.flatLabel
      : `e${token.defaultElevation} / ${token.defaultElevation * 2}px blur`;

  return (
    <div
      className="bg-ip-raised flex min-h-28 flex-col justify-between gap-3 rounded-(--ip-radius-card) border-solid p-4"
      style={{
        boxShadow,
        borderWidth: 'var(--ip-line)',
        borderColor: 'var(--ip-part-container-border)',
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <TokenCopyButton
          value={tokenName}
          ariaLabel={`${t.copy}: ${tokenName}`}
          copiedLabel={t.copied}
          failedLabel={t.copyFailed}
          className="text-foreground -ml-1.5 text-sm font-medium"
        >
          <span>{tokenName}</span>
        </TokenCopyButton>
      </div>
      <div className="flex flex-col gap-1">
        <span className="text-foreground text-xs">{usage}</span>
        <span className="text-secondary text-xs tabular-nums">{specLabel}</span>
      </div>
    </div>
  );
}
interface PressDemoProps {
  preset: JustUIPreset;
  isDark: boolean;
  t: TokenDocsCopy;
}

function PressDemo({ preset, isDark, t }: PressDemoProps) {
  const [pressed, setPressed] = useState(false);
  const [holding, setHolding] = useState(false);
  const isPressed = pressed || holding;
  const neobrutal = preset === 'neobrutalism';
  const restShadow = shadowCss(preset, isDark, null, 4);
  const activeShadow = neobrutal ? 'none' : restShadow;
  const transform = isPressed
    ? neobrutal
      ? 'translate(4px, 4px)'
      : 'scale(0.97)'
    : neobrutal
      ? 'translate(0px, 0px)'
      : 'scale(1)';

  return (
    <div className="border-ip-border-subtle flex flex-col gap-3 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="text-foreground text-sm font-medium">
          {t.shadows.pressLabel}
        </p>
        <p className="text-secondary text-xs">{t.shadows.pressHint}</p>
      </div>
      <div className="flex shrink-0 items-center gap-3">
        <button
          type="button"
          aria-pressed={isPressed}
          onClick={() => setPressed((prev) => !prev)}
          onPointerDown={() => setHolding(true)}
          onPointerUp={() => setHolding(false)}
          onPointerLeave={() => setHolding(false)}
          onPointerCancel={() => setHolding(false)}
          onBlur={() => setHolding(false)}
          className={cn(
            'bg-ip-surface text-foreground min-h-11 min-w-28 cursor-pointer rounded-(--ip-radius-control) border-solid px-4 py-2 text-sm font-medium motion-reduce:transition-none',
            neobrutal
              ? 'transition-[transform,box-shadow] duration-40 ease-linear'
              : 'transition-[transform,box-shadow] duration-150 ease-out'
          )}
          style={{
            borderWidth: 'var(--ip-line)',
            borderColor: 'var(--ip-part-control-border)',
            boxShadow: isPressed ? activeShadow : restShadow,
            transform,
          }}
        >
          {t.shadows.pressLabel}
        </button>
        <span
          role="status"
          className="text-secondary min-w-16 text-xs tabular-nums"
        >
          {isPressed ? t.shadows.pressedState : t.shadows.restState}
        </span>
      </div>
    </div>
  );
}

/** Interactive preview of JustShadow tiers and press feedback across presets. */
export function ShadowsPreview({ lang = 'en' }: ShadowsPreviewProps) {
  const [preset, setPreset] = useState<JustUIPreset>('default');
  const { resolvedTheme } = useTheme();
  // Match the server's light preview during hydration before reading the browser theme.
  const hydrated = useSyncExternalStore(
    subscribe,
    () => true,
    () => false
  );
  const isDark = hydrated && resolvedTheme === 'dark';
  const t = tokenDocsTranslations[lang];

  return (
    <div className="border-border-subtle my-6 flex flex-col gap-4 rounded-(--just-radius-md) border p-4">
      <ChoiceField
        label={t.preset}
        options={PRESETS}
        value={preset}
        onChange={setPreset}
        renderOption={(option) =>
          option === 'default' ? t.defaultPreset : t.neoPreset
        }
        className="w-full sm:w-64"
      />
      <p className="text-secondary text-xs">
        {t.shadows.themeFollows}{' '}
        <strong className="text-foreground font-medium">
          {isDark ? t.colors.dark : t.colors.light}
        </strong>
      </p>

      <div className="ink-paper">
        <div
          className={cn(
            'flex flex-col gap-6 rounded-(--just-radius-md) p-4',
            presetScopeClass(preset)
          )}
        >
          <div
            role="group"
            aria-label={t.shadows.gridLabel}
            className="grid grid-cols-2 gap-5 sm:grid-cols-3"
          >
            {SHADOW_TOKENS.map((token, index) => (
              <ShadowCard
                key={token.name}
                token={token}
                usage={t.shadows.tierUse[preset][index] ?? ''}
                preset={preset}
                isDark={isDark}
                t={t}
              />
            ))}
          </div>

          <PressDemo preset={preset} isDark={isDark} t={t} />
        </div>
      </div>
    </div>
  );
}
