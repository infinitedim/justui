// ignore_for_file: implementation_imports
import 'dart:ui' show PointerDeviceKind;

import 'package:flutter/semantics.dart' show SemanticsNode;
import 'package:flutter/services.dart' show LogicalKeyboardKey;
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:just_ui_core/src/components/button/just_icon_button.dart';

import '../../support/golden_harness.dart';
import '../../support/keyboard.dart';

/// AC9 for the Overlays scenes: dialog opens from its trigger, visits
/// Cancel/Discard and dismisses via Escape or button; static sheet and toast
/// have no Tab stops; tooltip visits Copy once.
void main() {
  testWidgets(
    'dialog: trigger opens modal dialog, Cancel/Discard/Escape dismiss',
    (WidgetTester tester) async {
      await pumpDefault(tester, 'dialog');
      final List<FocusNode> stops = await tabStops(tester);
      expect(stops, <FocusNode>[nodeOf(tester, find.text('Discard'))]);

      expect(await activate(tester, stops.single), isTrue);
      await tester.pumpAndSettle();
      expect(find.text('Discard changes?'), findsOneWidget);
      expect(find.text('Cancel'), findsOneWidget);

      await press(tester, LogicalKeyboardKey.escape);
      await tester.pumpAndSettle();
      expect(find.text('Discard changes?'), findsNothing);

      // Reopen and dismiss via Cancel.
      expect(await activate(tester, stops.single), isTrue);
      await tester.pumpAndSettle();
      await tester.tap(find.text('Cancel'));
      await tester.pumpAndSettle();
      expect(find.text('Discard changes?'), findsNothing);
    },
  );

  testWidgets('sheet: static surface has no focus stops', (
    WidgetTester tester,
  ) async {
    await pumpDefault(tester, 'sheet');
    await expectNoStops(tester);
  });

  testWidgets('toast: static surface has no focus stops', (
    WidgetTester tester,
  ) async {
    await pumpDefault(tester, 'toast');
    await expectNoStops(tester);
  });

  testWidgets(
    'tooltip: hidden at rest, shows on hover, hides on exit, one Tab stop',
    (WidgetTester tester) async {
      await pumpDefault(tester, 'tooltip');
      expect(find.text('Copy'), findsNothing);

      final TestGesture mouse = await tester.createGesture(
        kind: PointerDeviceKind.mouse,
      );
      await mouse.addPointer(location: Offset.zero);
      addTearDown(mouse.removePointer);

      await mouse.moveTo(tester.getCenter(find.byType(Icon)));
      await tester.pumpAndSettle();
      expect(find.text('Copy'), findsOneWidget);

      await mouse.moveTo(Offset.zero);
      await tester.pump(const Duration(milliseconds: 200));
      await tester.pumpAndSettle();
      expect(find.text('Copy'), findsNothing);

      final List<FocusNode> stops = await tabStops(tester);
      expect(stops, hasLength(1));
      final SemanticsNode semantics = tester.getSemantics(
        find.byType(JustIconButton),
      );
      expect(semantics.label, contains('Copy'));
      expect(await activate(tester, stops.single), isTrue);
    },
  );
}
