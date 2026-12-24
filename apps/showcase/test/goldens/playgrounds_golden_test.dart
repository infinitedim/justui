@Tags(<String>['golden'])
library;

import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:just_ui_core/just_ui_core.dart';
import 'package:showcase/theme/ink_paper_theme.dart';

import '../support/golden_harness.dart';

void main() {
  for (final (JustThemePreset preset, InkPaperMode mode) in goldenCombos) {
    final String suffix = comboName(preset, mode);
    for (final (String scene, Map<String, Object> props)
        in <(String, Map<String, Object>)>[
          (
            'button',
            const <String, Object>{
              'label': 'Delete item',
              'variant': 'destructive',
              'size': 'lg',
              'leading': 'add',
            },
          ),
          (
            'input',
            const <String, Object>{
              'label': 'Project name',
              'initialValue': 'Bad name',
              'hint': 'my_project',
              'validation': true,
            },
          ),
          (
            'dialog',
            const <String, Object>{
              'title': 'Discard changes?',
              'position': 'center',
              'barrierDismissable': true,
            },
          ),
        ]) {
      testWidgets('$scene playground $suffix', (WidgetTester tester) async {
        await pumpScene(
          tester,
          scene: scene,
          preset: preset,
          mode: mode,
          size: const Size(352, 376),
          props: props,
        );
        if (scene == 'dialog') {
          await tester.tap(find.text('Discard'));
          await tester.pumpAndSettle();
        }
        await expectLater(
          find.byType(View).first,
          matchesGoldenFile('goldens/playground_${scene}_$suffix.png'),
        );
        expect(tester.takeException(), isNull);
      });
    }
  }
}
