import { PresetSwatch } from '@/components/atoms/preset-swatch';
import { PresetStage } from '@/components/organisms/preset-stage';
import { PRESET_LABELS } from '@/lib/presets';
import type { RunnerColumnProps } from './two-runners.types';

export function RunnerColumn({
  side,
  preset,
  inHand,
  current,
  children,
}: RunnerColumnProps) {
  const label = PRESET_LABELS[preset];
  return (
    <div
      role="group"
      aria-label={label}
      data-build={side}
      className="flex min-w-0 flex-col gap-3.5"
    >
      <div className="flex min-h-8 flex-wrap items-center gap-3">
        <PresetSwatch preset={preset} size={28} />
        <span className="text-base font-semibold">{label}</span>
        {preset === current ? (
          <span className="bg-ip-inverse text-ip-on-inverse flex h-6.5 items-center rounded-md px-2.5 text-xs font-semibold">
            {inHand}
          </span>
        ) : null}
      </div>
      <PresetStage
        preset={preset}
        animated={false}
        className="bg-ip-sunken flex flex-1 flex-col gap-5 rounded-2xl p-[clamp(16px,2.6vw,32px)]"
      >
        {children}
      </PresetStage>
    </div>
  );
}
