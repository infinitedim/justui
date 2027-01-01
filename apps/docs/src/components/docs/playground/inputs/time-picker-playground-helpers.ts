import { dartString } from '@/lib/helpers/playground-code';

export const TIME_PICKER_MODES = ['spinner', 'dial', 'input'] as const;
export const TIME_PICKER_VARIANTS = [
  'inline',
  'dropdown',
  'modal',
  'responsive',
] as const;
export const TIME_FORMATS = ['twelveHour', 'twentyFourHour'] as const;

export type TimePickerMode = (typeof TIME_PICKER_MODES)[number];
export type TimePickerVariant = (typeof TIME_PICKER_VARIANTS)[number];
export type TimeFormat = (typeof TIME_FORMATS)[number];

export interface TimePickerConfig {
  mode: TimePickerMode;
  variant: TimePickerVariant;
  timeFormat: TimeFormat;
  allowModeSwitch: boolean;
  showContainer: boolean;
  label: string;
  placeholder: string;
}

export const INITIAL_TIME_PICKER_CONFIG: TimePickerConfig = {
  mode: 'spinner',
  variant: 'inline',
  timeFormat: 'twelveHour',
  allowModeSwitch: false,
  showContainer: true,
  label: 'Meeting time',
  placeholder: 'Select time',
};

export function timePickerDartCode(config: TimePickerConfig): string {
  const args: string[] = [];
  if (config.variant !== 'inline') {
    args.push(`  variant: .${config.variant},`);
    if (config.variant !== 'modal') {
      args.push(`  label: ${dartString(config.label)},`);
    }
    args.push(`  placeholder: ${dartString(config.placeholder)},`);
  } else {
    args.push('  value: const JustTimeOfDay(hour: 9, minute: 41),');
    if (!config.showContainer) args.push('  showContainer: false,');
  }
  if (config.mode !== 'dial') args.push(`  mode: .${config.mode},`);
  if (config.timeFormat !== 'twelveHour') {
    args.push(`  timeFormat: .${config.timeFormat},`);
  }
  if (!config.allowModeSwitch) args.push('  allowModeSwitch: false,');
  args.push('  onChanged: (JustTimeOfDay time) {},');
  return [
    "import 'package:your_app/widgets/time-picker/just_time_picker.dart';",
    '',
    'JustTimePicker(',
    ...args,
    ')',
  ].join('\n');
}
