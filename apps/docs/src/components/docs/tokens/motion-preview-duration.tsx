import { BooleanField } from '@/components/docs/playground/controls';
import { DURATION_TOKENS } from '@/lib/constants/token-docs-data';
import type { TokenDocsCopy } from '@/lib/constants/token-docs-translations';
import { cn } from '@/lib/helpers/cn';
import { TokenCopyButton } from './token-copy-button';

export function Bar({
  id,
  atEnd,
  ms,
  easing,
}: {
  id: string;
  atEnd: boolean;
  ms: number;
  easing: string;
}) {
  return (
    <div className="bg-sunken border-border-subtle col-span-2 h-3 overflow-hidden rounded-(--just-radius-xs) border sm:col-span-1">
      <div
        aria-hidden="true"
        data-duration-track={id}
        className={cn(
          'bg-inverse size-full origin-left',
          atEnd
            ? 'transition-transform motion-reduce:transition-none'
            : 'transition-none'
        )}
        style={{
          transform: atEnd ? 'scaleX(1)' : 'scaleX(0)',
          transitionDuration: `${ms}ms`,
          transitionTimingFunction: easing,
        }}
      />
    </div>
  );
}

interface DurationSectionProps {
  t: TokenDocsCopy;
  atEnd: boolean;
  hasPlayed: boolean;
  slowMo: boolean;
  reduced: boolean;
  onPlay: () => void;
  onSlowMo: (v: boolean) => void;
  onReduced: (v: boolean) => void;
}

export function DurationSection({
  t,
  atEnd,
  hasPlayed,
  slowMo,
  reduced,
  onPlay,
  onSlowMo,
  onReduced,
}: DurationSectionProps) {
  const ease = 'cubic-bezier(0.2, 0, 0, 1)';
  return (
    <section aria-label={t.motion.durationsLabel} className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onPlay}
          className="bg-inverse text-on-inverse hover:bg-inverse-hover min-h-9 cursor-pointer rounded-(--just-radius-sm) px-3 text-sm font-medium transition-colors duration-150 motion-reduce:transition-none"
        >
          {hasPlayed ? t.motion.replay : t.motion.playAll}
        </button>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
          <BooleanField
            label={t.motion.slowMo}
            checked={slowMo}
            onChange={onSlowMo}
          />
          <BooleanField
            label={t.motion.reducedPreview}
            checked={reduced}
            onChange={onReduced}
          />
        </div>
      </div>
      <div className="space-y-2">
        {DURATION_TOKENS.map((tok) => {
          const ms = reduced ? 0 : slowMo ? tok.ms * 5 : tok.ms;
          const dart = `JustDuration.${tok.name}`;
          return (
            <div
              key={tok.name}
              className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 sm:grid-cols-[11.5rem_minmax(0,1fr)_3.75rem]"
            >
              <TokenCopyButton
                value={dart}
                ariaLabel={`${t.copy}: ${dart}`}
                copiedLabel={t.copied}
                failedLabel={t.copyFailed}
                className="-ml-1.5 w-full justify-between"
              >
                <code className="text-foreground text-xs font-medium whitespace-nowrap">
                  {dart}
                </code>
              </TokenCopyButton>
              <span className="text-secondary text-right text-xs tabular-nums sm:order-last">
                {ms}ms
              </span>
              <Bar id={tok.name} atEnd={atEnd} ms={ms} easing={ease} />
            </div>
          );
        })}
      </div>
    </section>
  );
}
