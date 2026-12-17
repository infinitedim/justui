import 'package:flutter/widget_previews.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart' show MaterialApp, Slider;
import 'package:showcase/previews/just_preview.dart';
import 'package:showcase/previews/previews.dart';
import 'package:showcase/previews/tokens_preview.dart';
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

  testWidgets('every scene preview builds cleanly in all four combinations', (
    WidgetTester tester,
  ) async {
    final List<Preview> modes = const JustScenePreview().previews;
    for (final MapEntry<String, WidgetBuilder Function()> entry
        in scenePreviewRegistry.entries) {
      final Size baseSize = sceneSizes[entry.key]!;
      final Size previewSize = Size(baseSize.width + 24, baseSize.height + 24);
      final WidgetBuilder builder = entry.value();

      for (final Preview preview in modes) {
        await _pumpPreview(tester, preview, previewSize, builder);
        expect(
          tester.takeException(),
          isNull,
          reason: '${entry.key} (${preview.name}) threw during preview render',
        );
      }
    }

    await tester.pumpWidget(const SizedBox.shrink());
    await tester.pump();
  });

  testWidgets('token preview shows warm colors and updates the tint', (
    WidgetTester tester,
  ) async {
    const Size previewSize = Size(620, 580);
    for (final Preview preview in const JustScenePreview().previews) {
      await _pumpPreview(
        tester,
        preview,
        previewSize,
        (BuildContext context) => inkPaperTokensPreview(),
      );

      final String warmCanvas = preview.brightness == .dark
          ? '#0d0c0a'
          : '#fbfaf8';
      expect(find.text(warmCanvas), findsWidgets);
      expect(find.textContaining('Lowest text contrast on canvas'), findsOne);

      final Finder hue = find.byType(Slider).first;
      final Finder chroma = find.byType(Slider).last;
      tester.widget<Slider>(hue).onChanged!(260);
      tester.widget<Slider>(chroma).onChanged!(0.010);
      await tester.pump();

      expect(find.text('Hue: 260 degrees'), findsOne);
      expect(find.text('Chroma: 0.0100'), findsOne);
      expect(find.text(warmCanvas), findsNothing);
      expect(tester.takeException(), isNull);

      await tester.pumpWidget(const SizedBox.shrink());
    }
  });
}

Future<void> _pumpPreview(
  WidgetTester tester,
  Preview preview,
  Size size,
  WidgetBuilder builder,
) async {
  final PreviewThemeData theme = preview.theme!();
  await tester.pumpWidget(
    MaterialApp(
      debugShowCheckedModeBanner: false,
      home: Builder(
        builder: (BuildContext context) => theme.apply(
          context,
          Center(
            child: SizedBox.fromSize(
              size: size,
              child: MediaQuery(
                data: MediaQueryData(size: size),
                child: preview.wrapper!(Builder(builder: builder)),
              ),
            ),
          ),
        ),
      ),
    ),
  );
  await tester.pump(const Duration(milliseconds: 16));
}
