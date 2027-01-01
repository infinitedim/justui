// ignore_for_file: implementation_imports
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:just_ui_core/just_ui_core.dart';
import 'package:just_ui_core/src/components/card/just_card.dart';
import 'package:just_ui_core/src/components/carousel/just_carousel.dart';
import 'package:just_ui_core/src/components/progress/just_progress.dart';
import 'package:just_ui_core/src/components/progress/just_progress_variants.dart';
import 'package:just_ui_core/src/components/skeleton/just_skeleton.dart';
import 'package:just_ui_core/src/components/table/just_table.dart';
import 'package:just_ui_core/src/components/table/just_table_variants.dart';
import 'package:showcase/theme/ink_paper_theme.dart';

import '../support/golden_harness.dart';

void main() {
  for (final (JustThemePreset preset, InkPaperMode mode) in goldenCombos) {
    final String combo = comboName(preset, mode);

    testWidgets(
      'carousel preserves catalog demo when props are empty ($combo)',
      (WidgetTester tester) async {
        await pumpScene(
          tester,
          scene: 'carousel',
          preset: preset,
          mode: mode,
          size: const Size(352, 376),
        );
        final JustCarousel carousel = tester.widget<JustCarousel>(
          find.byType(JustCarousel),
        );
        expect(carousel.loop, isFalse);
        expect(carousel.indicator, JustCarouselIndicator.dots);
        expect(
          carousel.indicatorPosition,
          JustCarouselIndicatorPosition.outside,
        );
        expect(carousel.transition, JustCarouselTransition.none);
        expect(carousel.showArrows, isNull);
        expect(find.text('Slide 1 of 3'), findsOneWidget);
        expect(tester.takeException(), isNull);
      },
    );

    testWidgets('carousel applies playground props ($combo)', (
      WidgetTester tester,
    ) async {
      await pumpScene(
        tester,
        scene: 'carousel',
        preset: preset,
        mode: mode,
        size: const Size(352, 376),
        props: const <String, Object>{
          'indicator': 'fraction',
          'indicatorPosition': 'inside',
          'transition': 'fade',
          'showArrows': true,
          'loop': true,
          'count': 4,
        },
      );
      final JustCarousel carousel = tester.widget<JustCarousel>(
        find.byType(JustCarousel),
      );
      expect(carousel.loop, isTrue);
      expect(carousel.indicator, JustCarouselIndicator.fraction);
      expect(carousel.indicatorPosition, JustCarouselIndicatorPosition.inside);
      expect(carousel.transition, JustCarouselTransition.fade);
      expect(carousel.showArrows, isTrue);
      expect(find.text('1 / 4'), findsOneWidget);
      expect(tester.takeException(), isNull);
    });

    testWidgets(
      'carousel inside dots keep clear spacing from card border ($combo)',
      (WidgetTester tester) async {
        await pumpScene(
          tester,
          scene: 'carousel',
          preset: preset,
          mode: mode,
          size: const Size(352, 376),
          props: const <String, Object>{
            'indicator': 'dots',
            'indicatorPosition': 'inside',
            'count': 3,
          },
        );
        final Rect cardRect = tester.getRect(find.byType(JustCard));
        final Rect indicatorRect = tester.getRect(find.byType(Wrap));
        expect(
          cardRect.bottom - indicatorRect.bottom,
          greaterThanOrEqualTo(12.0),
        );
      },
    );

    testWidgets(
      'carousel inside fraction keeps clear spacing from card border ($combo)',
      (WidgetTester tester) async {
        await pumpScene(
          tester,
          scene: 'carousel',
          preset: preset,
          mode: mode,
          size: const Size(352, 376),
          props: const <String, Object>{
            'indicator': 'fraction',
            'indicatorPosition': 'inside',
            'count': 3,
          },
        );
        final Rect cardRect = tester.getRect(find.byType(JustCard));
        final Rect indicatorRect = tester.getRect(
          find
              .ancestor(
                of: find.text('1 / 3'),
                matching: find.byType(Container),
              )
              .first,
        );
        expect(
          cardRect.bottom - indicatorRect.bottom,
          greaterThanOrEqualTo(12.0),
        );
      },
    );

    testWidgets(
      'progress preserves catalog demo when props are empty ($combo)',
      (WidgetTester tester) async {
        await pumpScene(
          tester,
          scene: 'progress',
          preset: preset,
          mode: mode,
          size: const Size(352, 376),
        );
        final JustProgress progress = tester.widget<JustProgress>(
          find.byType(JustProgress),
        );
        expect(progress.value, closeTo(0.65, 0.001));
        expect(progress.variant, JustProgressVariant.linear);
        expect(
          progress.size,
          preset == .neobrutalism ? JustProgressSize.lg : JustProgressSize.md,
        );
        expect(find.text('Uploading'), findsOneWidget);
        expect(find.text('65%'), findsOneWidget);
        expect(tester.takeException(), isNull);
      },
    );

    testWidgets('progress applies circular and long label props ($combo)', (
      WidgetTester tester,
    ) async {
      await pumpScene(
        tester,
        scene: 'progress',
        preset: preset,
        mode: mode,
        size: const Size(352, 376),
        props: <String, Object>{
          'variant': 'circular',
          'size': 'sm',
          'value': 100,
          'showLabel': true,
          'label': 'W' * 40,
        },
      );
      final JustProgress progress = tester.widget<JustProgress>(
        find.byType(JustProgress),
      );
      expect(progress.variant, JustProgressVariant.circular);
      expect(progress.size, JustProgressSize.sm);
      expect(progress.value, 1.0);
      expect(tester.takeException(), isNull);
    });

    testWidgets('progress handles indeterminate loop safely ($combo)', (
      WidgetTester tester,
    ) async {
      await pumpScene(
        tester,
        scene: 'progress',
        preset: preset,
        mode: mode,
        size: const Size(352, 376),
        settle: false,
        props: const <String, Object>{
          'variant': 'linear',
          'size': 'lg',
          'indeterminate': true,
          'showLabel': false,
        },
      );
      await tester.pump(const Duration(milliseconds: 200));
      final JustProgress progress = tester.widget<JustProgress>(
        find.byType(JustProgress),
      );
      expect(progress.value, isNull);
      expect(tester.takeException(), isNull);
    });

    testWidgets(
      'skeleton preserves catalog demo when props are empty ($combo)',
      (WidgetTester tester) async {
        await pumpScene(
          tester,
          scene: 'skeleton',
          preset: preset,
          mode: mode,
          size: const Size(352, 376),
        );
        expect(find.byType(JustSkeleton), findsNWidgets(3));
        expect(tester.takeException(), isNull);
      },
    );

    testWidgets('skeleton renders loaded state safely ($combo)', (
      WidgetTester tester,
    ) async {
      await pumpScene(
        tester,
        scene: 'skeleton',
        preset: preset,
        mode: mode,
        size: const Size(352, 376),
        props: const <String, Object>{
          'shape': 'rect',
          'size': 'lg',
          'loading': false,
        },
      );
      expect(find.text('Files'), findsOneWidget);
      expect(tester.takeException(), isNull);
    });

    testWidgets('skeleton animates text placeholders safely ($combo)', (
      WidgetTester tester,
    ) async {
      await pumpScene(
        tester,
        scene: 'skeleton',
        preset: preset,
        mode: mode,
        size: const Size(352, 376),
        settle: false,
        props: const <String, Object>{
          'shape': 'text',
          'size': 'sm',
          'count': 4,
          'loading': true,
          'animated': true,
        },
      );
      await tester.pump(const Duration(milliseconds: 120));
      expect(find.byType(JustSkeleton), findsNWidgets(4));
      expect(tester.takeException(), isNull);
    });

    testWidgets('table preserves catalog demo when props are empty ($combo)', (
      WidgetTester tester,
    ) async {
      await pumpScene(
        tester,
        scene: 'table',
        preset: preset,
        mode: mode,
        size: const Size(352, 376),
      );
      final JustTable<List<String>> table = tester
          .widget<JustTable<List<String>>>(
            find.byType(JustTable<List<String>>),
          );
      expect(table.variant, JustTableVariant.minimal);
      expect(table.selectable, isFalse);
      expect(table.stickyHeader, isFalse);
      expect(table.rows, hasLength(2));
      expect(tester.takeException(), isNull);
    });

    testWidgets('table applies interactive props safely ($combo)', (
      WidgetTester tester,
    ) async {
      await pumpScene(
        tester,
        scene: 'table',
        preset: preset,
        mode: mode,
        size: const Size(352, 376),
        props: const <String, Object>{
          'variant': 'striped',
          'count': 5,
          'selectable': true,
          'sortable': true,
          'stickyHeader': true,
        },
      );
      final JustTable<List<String>> table = tester
          .widget<JustTable<List<String>>>(
            find.byType(JustTable<List<String>>),
          );
      expect(table.variant, JustTableVariant.striped);
      expect(table.selectable, isTrue);
      expect(table.stickyHeader, isTrue);
      expect(table.rows, hasLength(5));
      expect(tester.takeException(), isNull);
    });
  }
}
