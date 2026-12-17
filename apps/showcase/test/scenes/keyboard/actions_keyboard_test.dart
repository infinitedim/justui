import 'dart:ui' show Tristate;

import 'package:flutter/semantics.dart' show SemanticsNode;
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
// ignore: implementation_imports, previews exercise the same component as the bridge
import 'package:just_ui_core/src/components/toggle/just_toggle.dart';

import '../../support/golden_harness.dart';
import '../../support/keyboard.dart';

/// AC12 for the Actions scenes: Tab in, Tab out, activate.
void main() {
  testWidgets('button: one stop, Enter activates', (WidgetTester tester) async {
    await pumpDefault(tester, 'button');
    final List<FocusNode> stops = await tabStops(tester);
    expect(stops, hasLength(1));
    expect(await activate(tester, stops.single), isTrue);
  });

  testWidgets('icon-button: one stop, Enter activates', (
    WidgetTester tester,
  ) async {
    await pumpDefault(tester, 'icon-button');
    final List<FocusNode> stops = await tabStops(tester);
    expect(stops, hasLength(1));
    expect(await activate(tester, stops.single), isTrue);
    expect(find.bySemanticsLabel('Add'), findsOneWidget);
  });

  testWidgets('bold toggle exposes its name on the interactive node', (
    WidgetTester tester,
  ) async {
    final SemanticsHandle semantics = tester.ensureSemantics();
    try {
      await pumpDefault(tester, 'toggle');
      final SemanticsNode node = tester.getSemantics(find.byType(JustToggle));
      expect(node.label, 'Bold');
      expect(node.flagsCollection.isToggled, Tristate.isTrue);
      expect(node.debugListChildrenInOrder(.traversalOrder), isEmpty);
    } finally {
      semantics.dispose();
    }
  });
}
