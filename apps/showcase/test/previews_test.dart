import 'package:flutter/widget_previews.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart' show MaterialApp;
import 'package:showcase/previews/just_preview.dart';
import 'package:showcase/previews/previews.dart';
import 'package:showcase/scenes/scene_registry.dart';

import 'support/scene_sizes.dart';

void main() {
  test('scenePreviewRegistry covers every slug in sceneRegistry', () {
    expect(
      scenePreviewRegistry.keys.toSet(),
      equals(sceneRegistry.keys.toSet()),
    );
    expect(scenePreviewRegistry, hasLength(33));
  });

  test('JustScenePreview generates light, dark, and neobrutalism previews', () {
    const JustScenePreview annotation = JustScenePreview(
      group: 'Actions',
      name: 'Button',
      size: Size(344, 184),
    );
    final List<Preview> variants = annotation.previews;

    expect(variants, hasLength(4));
    expect(
      variants.map((Preview p) => p.name).toList(),
      equals(<String>[
        'Button (Default Light)',
        'Button (Default Dark)',
        'Button (Neobrutalism Light)',
        'Button (Neobrutalism Dark)',
      ]),
    );
    expect(
      variants.map((Preview p) => p.brightness).toList(),
      equals(<Brightness>[.light, .dark, .light, .dark]),
    );
    expect(
      variants.every((Preview p) => p.theme != null && p.wrapper != null),
      isTrue,
    );
  });

  testWidgets(
    'every scene preview builds cleanly across light and neobrutalism dark',
    (WidgetTester tester) async {
      final List<Preview> modes = const JustScenePreview().previews;
      final List<Preview> testedModes = <Preview>[modes[0], modes[3]];

      for (final MapEntry<String, WidgetBuilder Function()> entry
          in scenePreviewRegistry.entries) {
        final Size baseSize = sceneSizes[entry.key]!;
        final Size previewSize = Size(
          baseSize.width + 24,
          baseSize.height + 24,
        );
        final WidgetBuilder builder = entry.value();

        for (final Preview preview in testedModes) {
          final PreviewThemeData themeData = preview.theme!();
          await tester.pumpWidget(
            MediaQuery(
              data: MediaQueryData(size: previewSize),
              child: MaterialApp(
                debugShowCheckedModeBanner: false,
                home: Builder(
                  builder: (BuildContext context) {
                    return themeData.apply(
                      context,
                      Center(
                        child: SizedBox(
                          width: previewSize.width,
                          height: previewSize.height,
                          child: preview.wrapper!(Builder(builder: builder)),
                        ),
                      ),
                    );
                  },
                ),
              ),
            ),
          );
          await tester.pump(const Duration(milliseconds: 16));
          expect(
            tester.takeException(),
            isNull,
            reason:
                '${entry.key} (${preview.name}) threw during preview render',
          );
        }
      }

      await tester.pumpWidget(const SizedBox.shrink());
      await tester.pump();
    },
  );
}
