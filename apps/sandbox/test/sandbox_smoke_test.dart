import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:sandbox/core/just_ui_core.dart';
import 'package:sandbox/main.dart';

void main() {
  testWidgets('CLI sandbox renders both presets in light and dark', (
    WidgetTester tester,
  ) async {
    tester.view.physicalSize = const Size(1200, 2400);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);

    await tester.pumpWidget(const SandboxApp());
    await tester.pump(const Duration(milliseconds: 500));

    expect(find.text('JustUI CLI Sandbox'), findsOneWidget);
    expect(find.text('Primary'), findsOneWidget);
    expect(find.text('Soft'), findsOneWidget);
    expect(find.text('Project name'), findsOneWidget);
    expect(find.text('Flutter'), findsOneWidget);
    expect(find.text('Install progress'), findsOneWidget);

    final gallery = find.byType(ComponentGallery);
    void expectTheme(JustThemePreset preset, Brightness brightness) {
      final BuildContext context = tester.element(gallery);
      expect(context.justPreset, preset);
      expect(Theme.of(context).brightness, brightness);
      expect(tester.takeException(), isNull);
    }

    expectTheme(.neobrutalism, .light);
    await tester.tap(find.text('Dark mode'));
    await tester.pumpAndSettle();
    expectTheme(.neobrutalism, .dark);

    await tester.tap(find.text('Default'));
    await tester.pumpAndSettle();
    expectTheme(.default_, .dark);

    await tester.tap(find.text('Dark mode'));
    await tester.pumpAndSettle();
    expectTheme(.default_, .light);
  });
}
