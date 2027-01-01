import { dartString } from '@/lib/helpers/playground-code';

export const SELECT_SIZES = ['sm', 'md', 'lg'] as const;
export const SELECT_VALUES = ['none', 'weekly', 'monthly'] as const;
export type SelectSize = (typeof SELECT_SIZES)[number];
export type SelectValue = (typeof SELECT_VALUES)[number];

export interface SelectConfig {
  label: string;
  placeholder: string;
  size: SelectSize;
  value: SelectValue;
  searchable: boolean;
  disabled: boolean;
  error: boolean;
}

export const INITIAL_SELECT_CONFIG: SelectConfig = {
  label: 'Frequency',
  placeholder: 'Select frequency',
  size: 'md',
  value: 'weekly',
  searchable: false,
  disabled: false,
  error: false,
};

export const SELECT_SIZE_CLASSES: Record<SelectSize, string> = {
  sm: '[&_select]:h-9 [&_select]:text-xs',
  md: '',
  lg: '[&_select]:h-13 [&_select]:text-base',
};

export function selectDartCode(config: SelectConfig): string {
  const initialValue =
    config.value === 'none' ? 'null' : dartString(config.value);
  const args = [
    `      label: ${dartString(config.label)},`,
    `      placeholder: ${dartString(config.placeholder)},`,
    '      value: _value,',
  ];
  if (config.size !== 'md') args.push(`      size: .${config.size},`);
  if (config.searchable) args.push('      searchable: true,');
  if (config.disabled) args.push('      enabled: false,');
  if (config.error) args.push("      errorText: 'Select a frequency.',");
  args.push(
    '      onChanged: (String value) => setState(() => _value = value),',
    '      options: const [',
    "        JustSelectOption(value: 'weekly', label: 'Weekly'),",
    "        JustSelectOption(value: 'monthly', label: 'Monthly'),",
    '      ],'
  );
  return [
    "import 'package:flutter/widgets.dart';",
    "import 'package:your_app/widgets/select/just_select.dart';",
    '',
    'class ExampleSelect extends StatefulWidget {',
    '  const ExampleSelect({super.key});',
    '  @override',
    '  State<ExampleSelect> createState() => _ExampleSelectState();',
    '}',
    '',
    'class _ExampleSelectState extends State<ExampleSelect> {',
    `  String? _value = ${initialValue};`,
    '  @override',
    '  Widget build(BuildContext context) {',
    '    return JustSelect<String>(',
    ...args,
    '    );',
    '  }',
    '}',
  ].join('\n');
}
