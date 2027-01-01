// ignore_for_file: implementation_imports
import 'package:flutter/gestures.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:just_ui_core/just_ui_core.dart';
import 'package:just_ui_core/src/components/button/just_button.dart';
import 'package:just_ui_core/src/components/button/just_icon_button.dart';
import 'package:just_ui_core/src/components/sheet/just_sheet.dart';
import 'package:just_ui_core/src/components/toast/just_toast.dart';
import 'package:just_ui_core/src/components/tooltip/just_tooltip.dart';
import 'package:showcase/theme/ink_paper_theme.dart';

import '../support/golden_harness.dart';

void main() {
  for (final (JustThemePreset preset, InkPaperMode mode) in goldenCombos) {
    final String combo = comboName(preset, mode);

    testWidgets('sheet preserves catalog demo when props are empty ($combo)', (
      WidgetTester tester,
    ) async {
      await pumpScene(
        tester,
        scene: 'sheet',
        preset: preset,
        mode: mode,
        size: const Size(352, 376),
      );
      expect(find.byType(JustSheetSurface), findsOneWidget);
      expect(find.byType(JustButton), findsNothing);
      expect(find.text('Share project'), findsOneWidget);
      expect(tester.takeException(), isNull);
    });

    testWidgets('sheet playground opens and dismisses ($combo)', (
      WidgetTester tester,
    ) async {
      await pumpScene(
        tester,
        scene: 'sheet',
        preset: preset,
        mode: mode,
        size: const Size(352, 376),
        props: const <String, Object>{
          'title': 'Share draft?',
          'direction': 'bottom',
          'barrierDismissable': false,
        },
      );
      await tester.tap(find.text('Share project'));
      await tester.pumpAndSettle();
      expect(find.text('Share draft?'), findsOneWidget);
      if (preset == .neobrutalism) {
        final JustSheetSurface surface = tester.widget<JustSheetSurface>(
          find.byType(JustSheetSurface),
        );
        expect(surface.style?.borderWidth, 2.5);
        expect(
          surface.style?.borderColor,
          InkPaperTheme.roles(mode).textPrimary,
        );
      }
      await tester.sendKeyEvent(LogicalKeyboardKey.escape);
      await tester.pumpAndSettle();
      expect(find.text('Share draft?'), findsNothing);
      expect(tester.takeException(), isNull);
    });

    testWidgets('toast preserves catalog demo when props are empty ($combo)', (
      WidgetTester tester,
    ) async {
      await pumpScene(
        tester,
        scene: 'toast',
        preset: preset,
        mode: mode,
        size: const Size(352, 376),
      );
      expect(find.byType(JustToastSurface), findsOneWidget);
      expect(find.byType(JustButton), findsNothing);
      expect(find.text('Saved'), findsOneWidget);
      expect(tester.takeException(), isNull);
    });

    testWidgets('toast playground opens and dismisses ($combo)', (
      WidgetTester tester,
    ) async {
      await pumpScene(
        tester,
        scene: 'toast',
        preset: preset,
        mode: mode,
        size: const Size(352, 376),
        props: const <String, Object>{
          'title': 'Saved draft',
          'description': 'All changes stored.',
          'variant': 'warning',
          'position': 'topRight',
        },
      );
      await tester.tap(find.text('Save'));
      await tester.pumpAndSettle();
      expect(find.text('Saved draft'), findsOneWidget);
      expect(find.text('All changes stored.'), findsOneWidget);
      await tester.tap(find.bySemanticsLabel('Dismiss'));
      await tester.pumpAndSettle();
      expect(find.text('Saved draft'), findsNothing);
      expect(tester.takeException(), isNull);
    });

    testWidgets(
      'tooltip preserves catalog demo when props are empty ($combo)',
      (WidgetTester tester) async {
        await pumpScene(
          tester,
          scene: 'tooltip',
          preset: preset,
          mode: mode,
          size: const Size(352, 376),
        );
        final JustTooltip tooltip = tester.widget<JustTooltip>(
          find.byType(JustTooltip),
        );
        expect(tooltip.preferredPosition.name, 'right');
        expect(find.byType(JustIconButton), findsOneWidget);
        expect(tester.takeException(), isNull);
      },
    );

    testWidgets(
      'tooltip playground applies props and shows on hover ($combo)',
      (WidgetTester tester) async {
        await pumpScene(
          tester,
          scene: 'tooltip',
          preset: preset,
          mode: mode,
          size: const Size(352, 376),
          props: const <String, Object>{
            'message': 'Copy link',
            'preferredPosition': 'left',
          },
        );
        final JustTooltip tooltip = tester.widget<JustTooltip>(
          find.byType(JustTooltip),
        );
        expect(tooltip.message, 'Copy link');
        expect(tooltip.preferredPosition.name, 'left');
        final TestGesture gesture = await tester.createGesture(
          kind: PointerDeviceKind.mouse,
        );
        await gesture.addPointer(location: Offset.zero);
        addTearDown(gesture.removePointer);
        await gesture.moveTo(tester.getCenter(find.byType(JustIconButton)));
        await tester.pumpAndSettle();
        expect(find.text('Copy link'), findsOneWidget);
        await gesture.moveTo(Offset.zero);
        await tester.pumpAndSettle();
        expect(tester.takeException(), isNull);
      },
    );
  }

  for (final String direction in <String>['bottom', 'top', 'left', 'right']) {
    testWidgets('sheet fits long title for direction $direction', (
      WidgetTester tester,
    ) async {
      await pumpScene(
        tester,
        scene: 'sheet',
        preset: .neobrutalism,
        mode: .light,
        size: const Size(352, 376),
        props: <String, Object>{
          'title': 'W' * 40,
          'direction': direction,
          'barrierDismissable': true,
        },
      );
      await tester.tap(find.text('Share project'));
      await tester.pumpAndSettle();
      expect(find.text('W' * 40), findsOneWidget);
      expect(tester.takeException(), isNull);
    });
  }

  for (final String position in <String>[
    'topLeft',
    'topCenter',
    'topRight',
    'bottomLeft',
    'bottomCenter',
    'bottomRight',
  ]) {
    testWidgets('toast fits long copy for position $position', (
      WidgetTester tester,
    ) async {
      await pumpScene(
        tester,
        scene: 'toast',
        preset: .neobrutalism,
        mode: .dark,
        size: const Size(352, 376),
        props: <String, Object>{
          'title': 'W' * 40,
          'description': 'X' * 40,
          'variant': 'error',
          'position': position,
        },
      );
      await tester.tap(find.text('Save'));
      await tester.pumpAndSettle();
      expect(find.text('W' * 40), findsOneWidget);
      expect(tester.takeException(), isNull);
    });
  }

  for (final String position in <String>[
    'auto',
    'top',
    'bottom',
    'left',
    'right',
  ]) {
    testWidgets('tooltip fits long message for position $position', (
      WidgetTester tester,
    ) async {
      await pumpScene(
        tester,
        scene: 'tooltip',
        preset: .neobrutalism,
        mode: .light,
        size: const Size(352, 376),
        props: <String, Object>{
          'message': 'W' * 40,
          'preferredPosition': position,
        },
      );
      final TestGesture gesture = await tester.createGesture(
        kind: PointerDeviceKind.mouse,
      );
      await gesture.addPointer(location: Offset.zero);
      addTearDown(gesture.removePointer);
      await gesture.moveTo(tester.getCenter(find.byType(JustIconButton)));
      await tester.pumpAndSettle();
      expect(find.text('W' * 40), findsOneWidget);
      expect(tester.takeException(), isNull);
    });
  }
}
