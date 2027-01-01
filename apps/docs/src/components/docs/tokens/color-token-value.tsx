import type { CSSProperties } from 'react';
import { TokenCopyButton } from './token-copy-button';
import type { CopyCfg } from './color-role-parts';

const CHECKER: CSSProperties = {
  backgroundImage:
    'linear-gradient(45deg, rgba(128,128,128,0.24) 25%, transparent 25%), linear-gradient(-45deg, rgba(128,128,128,0.24) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(128,128,128,0.24) 75%), linear-gradient(-45deg, transparent 75%, rgba(128,128,128,0.24) 75%)',
  backgroundSize: '8px 8px',
  backgroundPosition: '0 0, 0 4px, 4px -4px, -4px 0',
};
const SWATCH_BASE =
  'inline-block size-4 shrink-0 overflow-hidden rounded-(--just-radius-sm) border align-middle';
const SWATCH = `${SWATCH_BASE} border-border-subtle`;
const ALPHA_SWATCH = `${SWATCH_BASE} border-border-control`;
const isAlpha = (color: string): boolean =>
  color.startsWith('rgba(') || color === 'transparent';

/** A generated color value with its available contrast pairing. */
export function TokenValue({
  color,
  meta,
  copy,
}: {
  color: string;
  meta?: string;
  copy: CopyCfg;
}) {
  const swatch = isAlpha(color) ? (
    <span aria-hidden="true" className={ALPHA_SWATCH} style={CHECKER}>
      <span className="block size-full" style={{ backgroundColor: color }} />
    </span>
  ) : (
    <span
      aria-hidden="true"
      className={SWATCH}
      style={{ backgroundColor: color }}
    />
  );
  return (
    <div className="flex flex-col items-start gap-0.5">
      <div className="flex items-center gap-1.5">
        {swatch}
        <TokenCopyButton
          value={color}
          ariaLabel={`${copy.copyHex}: ${color}`}
          copiedLabel={copy.copied}
          failedLabel={copy.copyFailed}
          className="px-1 py-0"
        >
          <code className="text-xs break-all">{color}</code>
        </TokenCopyButton>
      </div>
      {meta ? (
        <span className="text-tertiary text-xs tabular-nums">{meta}</span>
      ) : null}
    </div>
  );
}

/** A copyable semantic role, preset part, or Dart expression. */
export function TokenChip({
  value,
  label,
  copy,
  cls,
  text,
}: {
  value: string;
  label: string;
  copy: CopyCfg;
  cls?: string;
  text: string;
}) {
  return (
    <TokenCopyButton
      value={value}
      ariaLabel={`${label}: ${value}`}
      copiedLabel={copy.copied}
      failedLabel={copy.copyFailed}
      className={cls}
    >
      <code>{text}</code>
    </TokenCopyButton>
  );
}
