// ignore_for_file: implementation_imports
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:just_ui_core/just_ui_core.dart';
import 'package:just_ui_core/src/components/button/just_button.dart';
import 'package:just_ui_core/src/components/dialog/just_dialog.dart';
import 'package:just_ui_core/src/components/input/just_input.dart';
import 'package:showcase/scenes/playground_props.dart';
import 'package:showcase/theme/ink_paper_theme.dart';

import '../support/golden_harness.dart';

void main() {
  test('playground props keep defaults for invalid values', () {
    const PlaygroundProps props = PlaygroundProps(<String, Object>{
      'label': 'Bad\n',
      'disabled': 'true',
      'size': 'unknown',
      'ratio': 9.0,
      'nan': double.nan,
      'badNum': '5',
      'count': 2.6,
    });
    expect(props.text('label', 'Save'), 'Save');
    expect(props.flag('disabled'), isFalse);
    expect(props.number('ratio', 0.5, min: 0.2, max: 0.8), 0.8);
    expect(props.number('nan', 0.5, min: 0.0, max: 1.0), 0.5);
    expect(props.number('badNum', 0.5, min: 0.0, max: 1.0), 0.5);
    expect(props.integer('count', 1, min: 1, max: 5), 3);
    expect(props.integer('nan', 2, min: 1, max: 5), 2);
  });

  for (final bool fullWidth in <bool>[false, true]) {
    testWidgets(
      'long button labels fit the fixed preview (fullWidth: $fullWidth)',
      (WidgetTester tester) async {
        await pumpScene(
          tester,
          scene: 'button',
          preset: .neobrutalism,
          mode: .light,
          size: const Size(352, 376),
          props: <String, Object>{
            'label': 'W' * 40,
            'size': 'xl',
            'leading': 'add',
            'trailing': 'arrowForward',
            'fullWidth': fullWidth,
          },
        );
        expect(tester.takeException(), isNull);
      },
    );
  }

  for (final (JustThemePreset preset, InkPaperMode mode) in goldenCombos) {
    testWidgets(
      'Button playground applies validated props (${comboName(preset, mode)})',
      (WidgetTester tester) async {
        await pumpScene(
          tester,
          scene: 'button',
          preset: preset,
          mode: mode,
          size: const Size(352, 376),
          props: const <String, Object>{
            'label': 'Delete item',
            'variant': 'destructive',
            'size': 'lg',
            'fullWidth': true,
            'disabled': true,
            'leading': 'add',
          },
        );
        final JustButton button = tester.widget<JustButton>(
          find.byType(JustButton),
        );
        expect(button.label, 'Delete item');
        expect(button.variant.name, 'destructive');
        expect(button.size.name, 'lg');
        expect(button.isDisabled, isTrue);
        expect(button.isFullWidth, isTrue);
        expect(button.leading, isNotNull);
        expect(tester.takeException(), isNull);
      },
    );

    testWidgets(
      'Input playground validates editable text (${comboName(preset, mode)})',
      (WidgetTester tester) async {
        await pumpScene(
          tester,
          scene: 'input',
          preset: preset,
          mode: mode,
          size: const Size(352, 376),
          props: const <String, Object>{
            'label': 'Project',
            'hint': 'my_project',
            'initialValue': 'just_ui',
            'validation': true,
          },
        );
        expect(
          tester.widget<JustInput>(find.byType(JustInput)).controller?.text,
          'just_ui',
        );
        await tester.enterText(find.byType(EditableText), 'Bad name');
        await tester.pumpAndSettle();
        expect(
          find.text('Use lowercase letters, numbers and underscores.'),
          findsOneWidget,
        );
        expect(tester.takeException(), isNull);
      },
    );

    testWidgets(
      'Dialog playground opens and dismisses (${comboName(preset, mode)})',
      (WidgetTester tester) async {
        await pumpScene(
          tester,
          scene: 'dialog',
          preset: preset,
          mode: mode,
          size: const Size(352, 376),
          props: const <String, Object>{
            'title': 'Delete draft?',
            'position': 'center',
            'barrierDismissable': false,
          },
        );
        await tester.tap(find.text('Discard'));
        await tester.pumpAndSettle();
        expect(find.text('Delete draft?'), findsOneWidget);
        if (preset == .neobrutalism) {
          final JustDialogSurface surface = tester.widget<JustDialogSurface>(
            find.byType(JustDialogSurface),
          );
          expect(surface.style?.borderWidth, 2.5);
          expect(
            surface.style?.borderColor,
            InkPaperTheme.roles(mode).textPrimary,
          );
        }
        await tester.sendKeyEvent(LogicalKeyboardKey.escape);
        await tester.pumpAndSettle();
        expect(find.text('Delete draft?'), findsNothing);
        expect(tester.takeException(), isNull);
      },
    );
  }
}
