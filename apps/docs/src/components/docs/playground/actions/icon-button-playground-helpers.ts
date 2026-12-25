import { kitButtonSizes } from '@/lib/constants/kit-classes';
import { dartString } from '@/lib/helpers/playground-code';

export const ICON_BUTTON_VARIANTS = [
  'ghost',
  'primary',
  'secondary',
  'destructive',
  'link',
] as const;
export const ICON_BUTTON_SIZES = ['xs', 'sm', 'md', 'lg', 'xl'] as const;
export const ICON_BUTTON_ICONS = ['add', 'share', 'delete', 'refresh'] as const;

export type IconButtonVariant = (typeof ICON_BUTTON_VARIANTS)[number];
export type IconButtonSize = (typeof ICON_BUTTON_SIZES)[number];
export type IconButtonIcon = (typeof ICON_BUTTON_ICONS)[number];

export interface IconButtonConfig {
  variant: IconButtonVariant;
  size: IconButtonSize;
  icon: IconButtonIcon;
  tooltip: string;
  loading: boolean;
  disabled: boolean;
}

export const INITIAL_ICON_BUTTON_CONFIG: IconButtonConfig = {
  variant: 'secondary',
  size: 'md',
  icon: 'add',
  tooltip: 'Add',
  loading: false,
  disabled: false,
};

const DART_ICONS: Record<IconButtonIcon, string> = {
  add: 'add',
  share: 'share',
  delete: 'delete_outline',
  refresh: 'refresh',
};

export const ICON_BUTTON_GLYPH_SIZES: Record<IconButtonSize, number> = {
  xs: 14,
  sm: 16,
  md: 18,
  lg: 20,
  xl: 22,
};

export const ICON_BUTTON_BOX_SIZES: Record<IconButtonSize, string> = {
  xs: 'size-7 p-0',
  sm: 'size-8 p-0',
  md: kitButtonSizes.icon,
  lg: 'size-12 p-0',
  xl: 'size-14 p-0',
};

export function iconButtonDartCode(config: IconButtonConfig): string {
  const args = [
    `    icon: const Icon(Icons.${DART_ICONS[config.icon]}),`,
    `    tooltip: ${dartString(config.tooltip)},`,
  ];
  if (config.variant !== 'ghost') args.push(`    variant: .${config.variant},`);
  if (config.size !== 'md') args.push(`    size: .${config.size},`);
  if (config.loading) args.push('    isLoading: true,');
  if (config.disabled) args.push('    isDisabled: true,');
  args.push('    onPressed: () {},');
  return [
    "import 'package:flutter/widgets.dart';",
    "import 'package:material_ui/material_ui.dart' show Icons;",
    "import 'package:your_app/widgets/icon-button/just_icon_button.dart';",
    '',
    'Widget buildIconButton() {',
    '  return JustIconButton(',
    ...args,
    '  );',
    '}',
  ].join('\n');
}
