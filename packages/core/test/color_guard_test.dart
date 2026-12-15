import 'dart:io';

import 'package:flutter_test/flutter_test.dart';

// Exact counts lock the migration baseline and shrink as components move to roles.
final Map<String, (RegExp, Map<String, int>)> guards =
    <String, (RegExp, Map<String, int>)>{
      'CG-1': (
        RegExp(r'Color\(0x(?:FF|ff)[0-9A-Fa-f]{6}\)'),
        <String, int>{
          'avatar/just_avatar.dart': 1,
          'button/just_button_style.dart': 2,
          'input/just_input.dart': 1,
          'scroll/just_scroll_area.dart': 6,
          'skeleton/just_skeleton.dart': 8,
        },
      ),
      'CG-2': (
        RegExp(r'JustColorPalette\.'),
        <String, int>{
          'avatar/just_avatar.dart': 10,
          'input/just_input.dart': 1,
        },
      ),
      'CG-3': (
        RegExp(
          r'(?:==|!=)\s*(?:JustThemePreset)?\.neobrutalism|case\s+(?:JustThemePreset)?\.neobrutalism',
        ),
        <String, int>{
          'carousel/just_carousel.dart': 5,
          'resizable/just_resizable.dart': 2,
        },
      ),
      'CG-4': (
        RegExp(r'showsDefaultBorder'),
        <String, int>{
          'accordion/just_accordion.dart': 4,
          'avatar/just_avatar.dart': 2,
          'badge/just_badge.dart': 4,
          'bottom_nav/just_bottom_nav.dart': 5,
          'breadcrumb/just_breadcrumb.dart': 3,
          'button/just_button.dart': 3,
          'button/just_button_style.dart': 14,
          'button/just_icon_button.dart': 3,
          'card/just_card.dart': 6,
          'checkbox/just_checkbox.dart': 2,
          'date_picker/_date_picker_calendar.dart': 5,
          'date_picker/just_date_picker.dart': 2,
          'date_picker/just_date_range_picker.dart': 1,
          'dialog/just_dialog.dart': 1,
          'input/just_input.dart': 4,
          'progress/just_progress.dart': 4,
          'radio/just_radio.dart': 1,
          'scroll/just_scroll_area.dart': 2,
          'select/just_select.dart': 12,
          'shared/_shared_focus_indicator.dart': 2,
          'sheet/just_sheet.dart': 1,
          'sidebar/just_sidebar.dart': 8,
          'slider/just_slider.dart': 9,
          'switch/just_switch.dart': 1,
          'table/just_table.dart': 9,
          'tabs/just_tab_indicator.dart': 6,
          'tabs/just_tabs.dart': 1,
          'time_picker/_time_picker_dial.dart': 3,
          'time_picker/_time_picker_input.dart': 2,
          'time_picker/_time_picker_spinner.dart': 4,
          'time_picker/just_time_picker.dart': 8,
          'toast/just_toast.dart': 4,
          'toggle/just_toggle.dart': 1,
          'tooltip/just_tooltip.dart': 4,
        },
      ),
      'CG-5': (
        RegExp(r'colors\.(?:warning|success|info)\b'),
        <String, int>{
          'badge/just_badge.dart': 4,
          'button/just_button_style.dart': 2,
          'checkbox/just_checkbox.dart': 1,
          'input/just_input.dart': 2,
          'slider/just_slider.dart': 1,
          'switch/just_switch.dart': 1,
          'tabs/just_tab_indicator.dart': 1,
          'toast/just_toast.dart': 6,
        },
      ),
      'CG-6': (
        RegExp(r'\.borderFocus\b'),
        <String, int>{
          'badge/just_badge.dart': 1,
          'bottom_nav/just_bottom_nav.dart': 1,
          'breadcrumb/just_breadcrumb.dart': 5,
          'button/just_button_style.dart': 1,
          'card/just_card.dart': 1,
          'carousel/just_carousel.dart': 3,
          'carousel/just_carousel_theme.dart': 1,
          'checkbox/just_checkbox.dart': 1,
          'date_picker/_date_picker_calendar.dart': 6,
          'input/just_input.dart': 1,
          'progress/just_progress.dart': 1,
          'radio/just_radio.dart': 1,
          'resizable/just_resizable.dart': 2,
          'scroll/just_scroll_area.dart': 1,
          'select/just_select.dart': 4,
          'shared/_shared_focus_indicator.dart': 1,
          'sidebar/just_sidebar.dart': 1,
          'slider/just_slider.dart': 1,
          'switch/just_switch.dart': 1,
          'table/just_table.dart': 4,
          'tabs/just_tab_indicator.dart': 1,
          'tabs/just_tabs.dart': 1,
          'time_picker/_time_picker_dial.dart': 1,
          'time_picker/_time_picker_input.dart': 1,
          'time_picker/_time_picker_spinner.dart': 2,
          'time_picker/just_time_picker.dart': 3,
          'toast/just_toast.dart': 1,
          'toggle/just_toggle.dart': 3,
        },
      ),
      'CG-7': (
        RegExp(r'withValues\(alpha:'),
        <String, int>{
          'accordion/just_accordion.dart': 2,
          'avatar/just_avatar.dart': 1,
          'badge/just_badge.dart': 8,
          'breadcrumb/just_breadcrumb.dart': 2,
          'button/just_button_style.dart': 18,
          'carousel/just_carousel.dart': 1,
          'date_picker/_date_picker_calendar.dart': 1,
          'dialog/just_dialog.dart': 1,
          'input/just_input.dart': 1,
          'progress/just_progress.dart': 1,
          'scroll/just_scroll_area.dart': 3,
          'select/just_select.dart': 5,
          'shared/_shared_focus_indicator.dart': 1,
          'sheet/just_sheet.dart': 2,
          'sidebar/just_sidebar.dart': 6,
          'skeleton/just_skeleton.dart': 2,
          'slider/just_slider.dart': 1,
          'table/just_table.dart': 6,
          'tabs/just_tab_indicator.dart': 2,
          'time_picker/_time_picker_dial.dart': 2,
          'time_picker/_time_picker_spinner.dart': 2,
          'toast/just_toast.dart': 4,
          'toggle/just_toggle.dart': 9,
        },
      ),
    };

void main() {
  final Directory root = Directory('lib/src/components');
  final List<File> files = root
      .listSync(recursive: true)
      .whereType<File>()
      .where((File file) => file.path.endsWith('.dart'))
      .toList();

  test(
    'component color migration counts only decrease with updated allowances',
    () {
      expect(files, isNotEmpty);
      for (final MapEntry<String, (RegExp, Map<String, int>)> guard
          in guards.entries) {
        final RegExp pattern = guard.value.$1;
        final Map<String, int> allowed = guard.value.$2;
        final Map<String, int> actual = <String, int>{};
        for (final File file in files) {
          final String path = file.path
              .substring(root.path.length + 1)
              .replaceAll('\\', '/');
          final int count = pattern.allMatches(file.readAsStringSync()).length;
          if (count > 0) actual[path] = count;
        }
        for (final String path in <String>{...actual.keys, ...allowed.keys}) {
          final int found = actual[path] ?? 0;
          final int allowance = allowed[path] ?? 0;
          expect(
            found,
            allowance,
            reason:
                '${guard.key} $path: found $found, allowed $allowance. '
                'Lower stale allowances after migrating a use.',
          );
        }
      }
    },
  );
}
