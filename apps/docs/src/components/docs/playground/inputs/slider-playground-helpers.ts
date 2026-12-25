import { dartString } from '@/lib/helpers/playground-code';

export const SLIDER_MODES = ['single', 'range'] as const;
export const SLIDER_SIZES = ['sm', 'md', 'lg'] as const;

export type SliderMode = (typeof SLIDER_MODES)[number];
export type SliderSize = (typeof SLIDER_SIZES)[number];

export interface SliderConfig {
  mode: SliderMode;
  size: SliderSize;
  label: string;
  value: number;
  divisions: number;
  showTooltip: boolean;
  disabled: boolean;
}

export const INITIAL_SLIDER_CONFIG: SliderConfig = {
  mode: 'single',
  size: 'md',
  label: 'Volume',
  value: 60,
  divisions: 0,
  showTooltip: false,
  disabled: false,
};

export function snapSliderValue(value: number, divisions: number): number {
  const rounded = Math.min(100, Math.max(0, Math.round(value)));
  if (divisions <= 0) return rounded;
  const step = 100 / divisions;
  return Math.min(100, Math.max(0, Math.round(rounded / step) * step));
}

export function sliderDartCode(config: SliderConfig): string {
  const isRange = config.mode === 'range';
  const start = Math.min(20, config.value);
  const args = isRange
    ? [
        `  rangeValues: const JustRangeValues(${start}, ${config.value}),`,
        config.disabled
          ? '  onRangeChanged: null,'
          : '  onRangeChanged: (JustRangeValues values) {},',
      ]
    : [
        `  value: ${config.value},`,
        config.disabled
          ? '  onChanged: null,'
          : '  onChanged: (double value) {},',
      ];
  args.push('  min: 0,', '  max: 100,');
  if (config.divisions > 0) args.push(`  divisions: ${config.divisions},`);
  if (config.showTooltip) args.push('  showTooltip: true,');
  if (config.size !== 'md') args.push(`  size: .${config.size},`);
  args.push(`  semanticLabel: ${dartString(config.label)},`);
  const constructorName = isRange ? 'JustSlider.range(' : 'JustSlider(';
  return [
    "import 'package:your_app/widgets/slider/just_slider.dart';",
    '',
    constructorName,
    ...args,
    ')',
  ].join('\n');
}
