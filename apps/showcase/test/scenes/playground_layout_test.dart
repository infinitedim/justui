// ignore_for_file: implementation_imports
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:just_ui_core/just_ui_core.dart';
import 'package:just_ui_core/src/components/resizable/just_resizable.dart';
import 'package:just_ui_core/src/components/scroll/just_scroll_area.dart';
import 'package:just_ui_core/src/components/scroll/just_scroll_area_style.dart';
import 'package:just_ui_core/src/components/separator/just_separator.dart';
import 'package:showcase/scenes/layout/control_box.dart';
import 'package:showcase/theme/ink_paper_theme.dart';

import '../support/golden_harness.dart';
import '../support/keyboard.dart';

void main() {
  for (final (JustThemePreset preset, InkPaperMode mode) in goldenCombos) {
    final String combo = comboName(preset, mode);

    testWidgets(
      'resizable preserves catalog demo when props are empty ($combo)',
      (WidgetTester tester) async {
        await pumpScene(
          tester,
          scene: 'resizable',
          preset: preset,
          mode: mode,
          size: const Size(352, 376),
        );
        final ControlBox box = tester.widget<ControlBox>(
          find.byType(ControlBox),
        );
        expect(box.width, 220);
        expect(box.height, 72);
        final JustResizable widget = tester.widget<JustResizable>(
          find.byType(JustResizable),
        );
        expect(widget.direction, Axis.horizontal);
        expect(widget.handleVariant, JustResizableHandleVariant.grip);
        expect(find.text('Files'), findsOneWidget);
        expect(find.text('Editor'), findsOneWidget);
        expect(tester.takeException(), isNull);
      },
    );

    testWidgets('resizable applies vertical line props ($combo)', (
      WidgetTester tester,
    ) async {
      await pumpScene(
        tester,
        scene: 'resizable',
        preset: preset,
        mode: mode,
        size: const Size(352, 376),
        props: const <String, Object>{
          'direction': 'vertical',
          'handleVariant': 'line',
          'ratio': 0.2,
          'collapsible': true,
        },
      );
      final JustResizable vertical = tester.widget<JustResizable>(
        find.byType(JustResizable),
      );
      expect(vertical.direction, Axis.vertical);
      expect(vertical.handleVariant, JustResizableHandleVariant.line);
      expect(vertical.doubleTapBehavior, JustResizableDoubleTapBehavior.toggle);
      expect(tester.takeException(), isNull);
    });

    testWidgets('resizable applies horizontal none props ($combo)', (
      WidgetTester tester,
    ) async {
      await pumpScene(
        tester,
        scene: 'resizable',
        preset: preset,
        mode: mode,
        size: const Size(352, 376),
        props: const <String, Object>{
          'direction': 'horizontal',
          'handleVariant': 'none',
          'ratio': 0.8,
          'collapsible': true,
        },
      );
      final JustResizable horizontal = tester.widget<JustResizable>(
        find.byType(JustResizable),
      );
      expect(horizontal.direction, Axis.horizontal);
      expect(horizontal.handleVariant, JustResizableHandleVariant.none);
      expect(tester.takeException(), isNull);
    });

    testWidgets(
      'scroll-area preserves catalog demo when props are empty ($combo)',
      (WidgetTester tester) async {
        await pumpScene(
          tester,
          scene: 'scroll-area',
          preset: preset,
          mode: mode,
          size: const Size(352, 376),
        );
        final JustScrollArea area = tester.widget<JustScrollArea>(
          find.byType(JustScrollArea),
        );
        expect(area.direction, Axis.vertical);
        expect(area.showScrollbar, isTrue);
        expect(area.thumbVisibility, isTrue);
        expect(area.trackVisibility, isTrue);
        expect(area.fadeEdges, isFalse);
        expect(find.text('lib/widgets/button/'), findsOneWidget);
        expect(find.text('lib/widgets/toast/'), findsOneWidget);
        expect(find.text('lib/widgets/badge/'), findsNothing);
        expect(tester.takeException(), isNull);
      },
    );

    testWidgets('scroll-area applies horizontal mask props ($combo)', (
      WidgetTester tester,
    ) async {
      await pumpScene(
        tester,
        scene: 'scroll-area',
        preset: preset,
        mode: mode,
        size: const Size(352, 376),
        props: const <String, Object>{
          'direction': 'horizontal',
          'showScrollbar': false,
          'fadeEdges': true,
          'fadeMode': 'mask',
          'count': 16,
        },
      );
      final JustScrollArea maskArea = tester.widget<JustScrollArea>(
        find.byType(JustScrollArea),
      );
      expect(maskArea.direction, Axis.horizontal);
      expect(maskArea.showScrollbar, isFalse);
      expect(maskArea.fadeEdges, isTrue);
      expect(maskArea.fadeMode, JustScrollFadeMode.mask);
      expect(find.text('lib/widgets/accordion/'), findsOneWidget);
      expect(tester.takeException(), isNull);
    });

    testWidgets('scroll-area applies vertical overlay props ($combo)', (
      WidgetTester tester,
    ) async {
      await pumpScene(
        tester,
        scene: 'scroll-area',
        preset: preset,
        mode: mode,
        size: const Size(352, 376),
        props: const <String, Object>{
          'direction': 'vertical',
          'showScrollbar': true,
          'fadeEdges': true,
          'fadeMode': 'overlay',
          'count': 10,
        },
      );
      final JustScrollArea overlayArea = tester.widget<JustScrollArea>(
        find.byType(JustScrollArea),
      );
      expect(overlayArea.direction, Axis.vertical);
      expect(overlayArea.showScrollbar, isTrue);
      expect(overlayArea.fadeEdges, isTrue);
      expect(overlayArea.fadeMode, JustScrollFadeMode.overlay);
      expect(tester.takeException(), isNull);
    });

    testWidgets(
      'separator preserves catalog demo when props are empty ($combo)',
      (WidgetTester tester) async {
        await pumpScene(
          tester,
          scene: 'separator',
          preset: preset,
          mode: mode,
          size: const Size(352, 376),
        );
        final JustSeparator separator = tester.widget<JustSeparator>(
          find.byType(JustSeparator),
        );
        expect(separator.direction, Axis.vertical);
        expect(separator.height, 20);
        expect(separator.label, isNull);
        expect(find.text('Account'), findsOneWidget);
        expect(find.text('Billing'), findsOneWidget);
        expect(tester.takeException(), isNull);
      },
    );

    testWidgets('separator applies horizontal long label safely ($combo)', (
      WidgetTester tester,
    ) async {
      await pumpScene(
        tester,
        scene: 'separator',
        preset: preset,
        mode: mode,
        size: const Size(352, 376),
        props: <String, Object>{
          'direction': 'horizontal',
          'thickness': 4.0,
          'showLabel': true,
          'label': 'W' * 40,
        },
      );
      final JustSeparator horizontal = tester.widget<JustSeparator>(
        find.byType(JustSeparator),
      );
      expect(horizontal.direction, Axis.horizontal);
      expect(horizontal.thickness, 4.0);
      expect(horizontal.label, 'W' * 40);
      expect(tester.takeException(), isNull);
    });

    testWidgets('separator applies vertical long label safely ($combo)', (
      WidgetTester tester,
    ) async {
      await pumpScene(
        tester,
        scene: 'separator',
        preset: preset,
        mode: mode,
        size: const Size(352, 376),
        props: <String, Object>{
          'direction': 'vertical',
          'thickness': 2.5,
          'showLabel': true,
          'label': 'W' * 40,
        },
      );
      final JustSeparator vertical = tester.widget<JustSeparator>(
        find.byType(JustSeparator),
      );
      expect(vertical.direction, Axis.vertical);
      expect(vertical.thickness, 2.5);
      expect(vertical.label, 'W' * 40);
      expect(tester.takeException(), isNull);
    });
  }

  testWidgets('resizable playground splitter toggles collapse on Enter', (
    WidgetTester tester,
  ) async {
    await pumpScene(
      tester,
      scene: 'resizable',
      preset: .default_,
      mode: .light,
      size: const Size(352, 376),
      props: const <String, Object>{
        'direction': 'horizontal',
        'handleVariant': 'grip',
        'ratio': 0.4,
        'collapsible': true,
      },
    );
    Focus.of(tester.element(find.byType(Overlay))).requestFocus();
    await tester.pumpAndSettle();
    final List<FocusNode> stops = await tabStops(tester);
    expect(stops, hasLength(1));
    stops.single.requestFocus();
    await tester.pump();
    await press(tester, LogicalKeyboardKey.enter);
    expect(find.text('Files'), findsNothing);
    expect(tester.takeException(), isNull);
  });
}
