import { getKitDictionary } from '@/lib/helpers/kit-translations';
import { dartString } from '@/lib/helpers/playground-code';
import type { Locale } from '@/lib/types';

export const SIDEBAR_VARIANTS = ['default_', 'floating', 'inset'] as const;
export type SidebarVariant = (typeof SIDEBAR_VARIANTS)[number];

export interface SidebarConfig {
  variant: SidebarVariant;
  isCollapsed: boolean;
  showHeader: boolean;
  showFooter: boolean;
  selectedIndex: number;
  width: number;
}

export const INITIAL_SIDEBAR: SidebarConfig = {
  variant: 'inset',
  isCollapsed: false,
  showHeader: false,
  showFooter: false,
  selectedIndex: 1,
  width: 220,
};

/** Generates a stateful JustSidebar Dart snippet from the current config. */
export function sidebarDartCode(config: SidebarConfig, lang: Locale): string {
  const kit = getKitDictionary(lang);
  const icons = ['dashboard_outlined', 'widgets_outlined', 'settings_outlined'];
  const items = kit.sidebar.map(
    (label, index) =>
      `        JustSidebarItem(label: ${dartString(label)}, icon: Icon(Icons.${icons[index] ?? 'circle_outlined'}, size: 16)),`
  );
  const args = [
    '      selectedIndex: _selectedIndex,',
    '      onItemSelected: (int index) => setState(() => _selectedIndex = index),',
    ...(config.variant !== 'default_'
      ? [`      variant: .${config.variant},`]
      : []),
    ...(config.width !== 260 ? [`      width: ${config.width}.0,`] : []),
    ...(config.isCollapsed ? ['      isCollapsed: true,'] : []),
    ...(config.showHeader ? ["      header: const Text('JustUI'),"] : []),
    ...(config.showFooter ? ["      footer: const Text('v0.1.0'),"] : []),
    '      items: const <JustSidebarItem>[',
    ...items,
    '      ],',
  ];
  return [
    "import 'package:flutter/widgets.dart';",
    "import 'package:material_ui/material_ui.dart' show Icons;",
    "import 'package:your_app/widgets/sidebar/just_sidebar.dart';",
    '',
    'class ExampleSidebar extends StatefulWidget {',
    '  const ExampleSidebar({super.key});',
    '  @override',
    '  State<ExampleSidebar> createState() => _ExampleSidebarState();',
    '}',
    '',
    'class _ExampleSidebarState extends State<ExampleSidebar> {',
    `  int _selectedIndex = ${config.selectedIndex};`,
    '  @override',
    '  Widget build(BuildContext context) {',
    '    return JustSidebar(',
    ...args,
    '    );',
    '  }',
    '}',
  ].join('\n');
}
