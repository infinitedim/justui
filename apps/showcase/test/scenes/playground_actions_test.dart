// ignore_for_file: implementation_imports
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:just_ui_core/just_ui_core.dart';
import 'package:just_ui_core/src/components/button/just_icon_button.dart';
import 'package:just_ui_core/src/components/toggle/just_toggle.dart';
import 'package:material_ui/material_ui.dart' show Icons;
import 'package:showcase/theme/ink_paper_theme.dart';

import '../support/golden_harness.dart';

void main() {
  testWidgets('icon-button empty props preserves the catalog demo', (
    WidgetTester tester,
  ) async {
    await pumpScene(
      tester,
      scene: 'icon-button',
      preset: .default_,
      mode: .light,
      size: const Size(352, 376),
    );
    final JustIconButton button = tester.widget<JustIconButton>(
      find.byType(JustIconButton),
    );
    expect(button.variant.name, 'secondary');
    expect(button.size.name, 'md');
    expect(button.tooltip, 'Add');
    expect(button.isLoading, isFalse);
    expect(button.isDisabled, isFalse);
    expect((button.icon as Icon).icon, Icons.add);
    expect(tester.takeException(), isNull);
  });

  testWidgets('toggle empty props preserves the catalog demo', (
    WidgetTester tester,
  ) async {
    await pumpScene(
      tester,
      scene: 'toggle',
      preset: .default_,
      mode: .light,
      size: const Size(352, 376),
    );
    final JustToggle toggle = tester.widget<JustToggle>(
      find.byType(JustToggle),
    );
    expect(toggle.selected, isTrue);
    expect(toggle.enabled, isTrue);
    expect(toggle.size.name, 'md');
    expect(tester.widget<Icon>(find.byType(Icon)).semanticLabel, 'Bold');
    expect(tester.takeException(), isNull);
  });

  testWidgets('invalid props fall back to safe defaults', (
    WidgetTester tester,
  ) async {
    await pumpScene(
      tester,
      scene: 'icon-button',
      preset: .default_,
      mode: .light,
      size: const Size(352, 376),
      props: const <String, Object>{
        'tooltip': 'Bad\n',
        'variant': 'unknown',
        'size': 'huge',
        'icon': 'missing',
        'loading': 'yes',
        'disabled': 'yes',
      },
    );
    final JustIconButton button = tester.widget<JustIconButton>(
      find.byType(JustIconButton),
    );
    expect(button.tooltip, 'Add');
    expect(button.variant.name, 'secondary');
    expect(button.size.name, 'md');
    expect((button.icon as Icon).icon, Icons.add);
    expect(button.isLoading, isFalse);
    expect(button.isDisabled, isFalse);
    expect(tester.takeException(), isNull);
  });

  for (final (JustThemePreset preset, InkPaperMode mode) in goldenCombos) {
    testWidgets(
      'icon-button playground applies validated props (${comboName(preset, mode)})',
      (WidgetTester tester) async {
        await pumpScene(
          tester,
          scene: 'icon-button',
          preset: preset,
          mode: mode,
          size: const Size(352, 376),
          props: const <String, Object>{
            'variant': 'destructive',
            'size': 'xl',
            'icon': 'delete',
            'tooltip': 'Delete item',
            'loading': false,
            'disabled': true,
          },
        );
        final JustIconButton button = tester.widget<JustIconButton>(
          find.byType(JustIconButton),
        );
        expect(button.variant.name, 'destructive');
        expect(button.size.name, 'xl');
        expect(button.tooltip, 'Delete item');
        expect(button.isLoading, isFalse);
        expect(button.isDisabled, isTrue);
        expect((button.icon as Icon).icon, Icons.delete_outline);
        expect(tester.takeException(), isNull);
      },
    );

    testWidgets(
      'toggle playground applies validated props (${comboName(preset, mode)})',
      (WidgetTester tester) async {
        await pumpScene(
          tester,
          scene: 'toggle',
          preset: preset,
          mode: mode,
          size: const Size(352, 376),
          props: const <String, Object>{
            'selected': false,
            'size': 'lg',
            'enabled': false,
            'label': 'Format bold',
          },
        );
        final JustToggle toggle = tester.widget<JustToggle>(
          find.byType(JustToggle),
        );
        expect(toggle.selected, isFalse);
        expect(toggle.size.name, 'lg');
        expect(toggle.enabled, isFalse);
        expect(
          tester.widget<Icon>(find.byType(Icon)).semanticLabel,
          'Format bold',
        );
        expect(tester.takeException(), isNull);
      },
    );
  }

  testWidgets('icon-button playground renders loading state without overflow', (
    WidgetTester tester,
  ) async {
    await pumpScene(
      tester,
      scene: 'icon-button',
      preset: .neobrutalism,
      mode: .dark,
      size: const Size(352, 376),
      settle: false,
      props: const <String, Object>{
        'variant': 'primary',
        'size': 'xl',
        'icon': 'refresh',
        'tooltip': 'Refreshing',
        'loading': true,
        'disabled': false,
      },
    );
    await tester.pump();
    final JustIconButton button = tester.widget<JustIconButton>(
      find.byType(JustIconButton),
    );
    expect(button.isLoading, isTrue);
    expect(tester.takeException(), isNull);
  });

  testWidgets('toggle playground toggles state when enabled', (
    WidgetTester tester,
  ) async {
    await pumpScene(
      tester,
      scene: 'toggle',
      preset: .default_,
      mode: .light,
      size: const Size(352, 376),
      props: const <String, Object>{
        'selected': false,
        'size': 'sm',
        'enabled': true,
        'label': 'Strong',
      },
    );
    expect(
      tester.widget<JustToggle>(find.byType(JustToggle)).selected,
      isFalse,
    );
    await tester.tap(find.byType(JustToggle));
    await tester.pumpAndSettle();
    expect(tester.widget<JustToggle>(find.byType(JustToggle)).selected, isTrue);
    expect(tester.takeException(), isNull);
  });
}
