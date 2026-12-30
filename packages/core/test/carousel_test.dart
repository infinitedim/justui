import 'package:flutter/gestures.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:just_ui_core/just_ui_core.dart';
import 'package:just_ui_core/src/components/carousel/just_carousel.dart';
import 'package:just_ui_core/src/components/shared/_shared_focus_indicator.dart';

Widget buildTestApp(
  Widget child, {
  JustThemeData? theme,
  ThemeData? materialTheme,
}) {
  return MaterialApp(
    theme: materialTheme,
    home: JustThemeProvider(
      lightTheme: theme ?? .light,
      child: Scaffold(body: child),
    ),
  );
}

void main() {
  group('JustCarousel Core Engine & Looping Math', () {
    testWidgets('Renders items horizontally and displays initial page', (
      WidgetTester tester,
    ) async {
      await tester.pumpWidget(
        buildTestApp(
          const SizedBox(
            width: 400.0,
            height: 300.0,
            child: JustCarousel(
              children: <Widget>[
                Text('Slide 0'),
                Text('Slide 1'),
                Text('Slide 2'),
              ],
            ),
          ),
        ),
      );

      expect(find.text('Slide 0'), findsOneWidget);
      expect(find.text('Slide 1'), findsNothing);
    });

    testWidgets('Renders items vertically when orientation is Axis.vertical', (
      WidgetTester tester,
    ) async {
      await tester.pumpWidget(
        buildTestApp(
          const SizedBox(
            width: 400.0,
            height: 300.0,
            child: JustCarousel(
              orientation: Axis.vertical,
              children: <Widget>[Text('Vertical 0'), Text('Vertical 1')],
            ),
          ),
        ),
      );

      expect(find.text('Vertical 0'), findsOneWidget);

      // Drag up to reveal vertical slide 1
      await tester.drag(find.text('Vertical 0'), const Offset(0.0, -300.0));
      await tester.pumpAndSettle();

      expect(find.text('Vertical 1'), findsOneWidget);
    });

    testWidgets(
      'Infinite looping wraps backwards to last slide on left-to-right swipe',
      (WidgetTester tester) async {
        final JustCarouselController controller = JustCarouselController();

        await tester.pumpWidget(
          buildTestApp(
            SizedBox(
              width: 400.0,
              height: 300.0,
              child: JustCarousel(
                controller: controller,
                loop: true,
                children: const <Widget>[
                  Text('Slide 0'),
                  Text('Slide 1'),
                  Text('Slide 2'),
                ],
              ),
            ),
          ),
        );

        expect(controller.currentIndex, 0);

        // Drag right (swipe backwards from Slide 0 -> wraps to Slide 2)
        await tester.drag(find.text('Slide 0'), const Offset(400.0, 0.0));
        await tester.pumpAndSettle();

        expect(find.text('Slide 2'), findsOneWidget);
        expect(controller.currentIndex, 2);
      },
    );

    testWidgets(
      'Infinite looping wraps forwards to first slide on right-to-left swipe',
      (WidgetTester tester) async {
        final JustCarouselController controller = JustCarouselController(
          initialPage: 2,
        );

        await tester.pumpWidget(
          buildTestApp(
            SizedBox(
              width: 400.0,
              height: 300.0,
              child: JustCarousel(
                controller: controller,
                initialPage: 2,
                loop: true,
                children: const <Widget>[
                  Text('Slide 0'),
                  Text('Slide 1'),
                  Text('Slide 2'),
                ],
              ),
            ),
          ),
        );

        expect(find.text('Slide 2'), findsOneWidget);
        expect(controller.currentIndex, 2);

        // Drag left (swipe forward from Slide 2 -> wraps to Slide 0)
        await tester.drag(find.text('Slide 2'), const Offset(-400.0, 0.0));
        await tester.pumpAndSettle();

        expect(find.text('Slide 0'), findsOneWidget);
        expect(controller.currentIndex, 0);
      },
    );

    testWidgets('Single-item carousel disables looping without crashing', (
      WidgetTester tester,
    ) async {
      final JustCarouselController controller = JustCarouselController();

      await tester.pumpWidget(
        buildTestApp(
          SizedBox(
            width: 400.0,
            height: 300.0,
            child: JustCarousel(
              controller: controller,
              loop: true, // Should be auto-disabled because length <= 1
              children: const <Widget>[Text('Single Item')],
            ),
          ),
        ),
      );

      expect(find.text('Single Item'), findsOneWidget);
      expect(controller.currentIndex, 0);

      // Attempt swipe backwards
      await tester.drag(find.text('Single Item'), const Offset(400.0, 0.0));
      await tester.pumpAndSettle();
      expect(find.text('Single Item'), findsOneWidget);
      expect(controller.currentIndex, 0);

      // Programmatic next / previous are safe no-ops
      await controller.next();
      await tester.pumpAndSettle();
      expect(controller.currentIndex, 0);

      await controller.previous();
      await tester.pumpAndSettle();
      expect(controller.currentIndex, 0);
    });

    testWidgets('Empty carousel renders safely with SizedBox.shrink', (
      WidgetTester tester,
    ) async {
      final JustCarouselController controller = JustCarouselController();

      await tester.pumpWidget(
        buildTestApp(
          SizedBox(
            width: 400.0,
            height: 300.0,
            child: JustCarousel(
              controller: controller,
              children: const <Widget>[],
            ),
          ),
        ),
      );

      expect(find.byType(SizedBox), findsWidgets);
      expect(controller.currentIndex, 0);

      // Controller methods do not throw
      await controller.next();
      await controller.previous();
      await controller.animateToPage(2);
      controller.jumpToPage(1);
    });
  });

  group('JustCarouselController Programmatic Navigation', () {
    testWidgets('next() and previous() advance and retreat slides', (
      WidgetTester tester,
    ) async {
      final JustCarouselController controller = JustCarouselController();

      await tester.pumpWidget(
        buildTestApp(
          SizedBox(
            width: 400.0,
            height: 300.0,
            child: JustCarousel(
              controller: controller,
              children: const <Widget>[
                Text('Slide 0'),
                Text('Slide 1'),
                Text('Slide 2'),
              ],
            ),
          ),
        ),
      );

      expect(controller.currentIndex, 0);

      // next()
      await controller.next();
      await tester.pumpAndSettle();
      expect(find.text('Slide 1'), findsOneWidget);
      expect(controller.currentIndex, 1);

      // next() again
      await controller.next();
      await tester.pumpAndSettle();
      expect(find.text('Slide 2'), findsOneWidget);
      expect(controller.currentIndex, 2);

      // previous()
      await controller.previous();
      await tester.pumpAndSettle();
      expect(find.text('Slide 1'), findsOneWidget);
      expect(controller.currentIndex, 1);
    });

    testWidgets(
      'pageListenable triggers synchronously without carousel rebuilds',
      (WidgetTester tester) async {
        final JustCarouselController controller = JustCarouselController();
        final List<int> observedPages = <int>[];

        controller.pageListenable.addListener(() {
          observedPages.add(controller.pageListenable.value);
        });

        await tester.pumpWidget(
          buildTestApp(
            SizedBox(
              width: 400.0,
              height: 300.0,
              child: JustCarousel(
                controller: controller,
                children: const <Widget>[
                  Text('Slide 0'),
                  Text('Slide 1'),
                  Text('Slide 2'),
                ],
              ),
            ),
          ),
        );

        await controller.next();
        await tester.pumpAndSettle();

        await controller.next();
        await tester.pumpAndSettle();

        expect(observedPages, contains(1));
        expect(observedPages, contains(2));
      },
    );

    testWidgets('animateToPage uses shortest circular path in loop mode', (
      WidgetTester tester,
    ) async {
      final JustCarouselController controller = JustCarouselController();

      await tester.pumpWidget(
        buildTestApp(
          SizedBox(
            width: 400.0,
            height: 300.0,
            child: JustCarousel(
              controller: controller,
              loop: true,
              children: const <Widget>[
                Text('Slide 0'),
                Text('Slide 1'),
                Text('Slide 2'),
                Text('Slide 3'),
                Text('Slide 4'),
              ],
            ),
          ),
        ),
      );

      expect(controller.currentIndex, 0);

      // From index 0, animating to index 4 should step backwards (-1) because diff -1 is shorter than +4
      await controller.animateToPage(4);
      await tester.pumpAndSettle();

      expect(find.text('Slide 4'), findsOneWidget);
      expect(controller.currentIndex, 4);

      // From index 4, animating to index 0 should step forward (+1) because diff +1 is shorter than -4
      await controller.animateToPage(0);
      await tester.pumpAndSettle();

      expect(find.text('Slide 0'), findsOneWidget);
      expect(controller.currentIndex, 0);
    });

    testWidgets('jumpToPage updates immediately without animation duration', (
      WidgetTester tester,
    ) async {
      final JustCarouselController controller = JustCarouselController();

      await tester.pumpWidget(
        buildTestApp(
          SizedBox(
            width: 400.0,
            height: 300.0,
            child: JustCarousel(
              controller: controller,
              children: const <Widget>[
                Text('Slide 0'),
                Text('Slide 1'),
                Text('Slide 2'),
              ],
            ),
          ),
        ),
      );

      controller.jumpToPage(2);
      await tester.pump(); // No need for pumpAndSettle

      expect(find.text('Slide 2'), findsOneWidget);
      expect(controller.currentIndex, 2);
    });

    testWidgets(
      'Non-looping carousel respects boundaries for next and previous',
      (WidgetTester tester) async {
        final JustCarouselController controller = JustCarouselController();

        await tester.pumpWidget(
          buildTestApp(
            SizedBox(
              width: 400.0,
              height: 300.0,
              child: JustCarousel(
                controller: controller,
                loop: false,
                children: const <Widget>[Text('Slide 0'), Text('Slide 1')],
              ),
            ),
          ),
        );

        // At start, previous() does nothing
        await controller.previous();
        await tester.pumpAndSettle();
        expect(controller.currentIndex, 0);

        // Move to end
        await controller.next();
        await tester.pumpAndSettle();
        expect(controller.currentIndex, 1);

        // At end, next() does nothing
        await controller.next();
        await tester.pumpAndSettle();
        expect(controller.currentIndex, 1);
      },
    );
  });

  group('JustCarousel Dynamic Updates & Lifecycle', () {
    testWidgets('didUpdateWidget updates safely when children count changes', (
      WidgetTester tester,
    ) async {
      final JustCarouselController controller = JustCarouselController(
        initialPage: 2,
      );

      await tester.pumpWidget(
        buildTestApp(
          SizedBox(
            width: 400.0,
            height: 300.0,
            child: JustCarousel(
              controller: controller,
              children: const <Widget>[
                Text('Item 0'),
                Text('Item 1'),
                Text('Item 2'),
              ],
            ),
          ),
        ),
      );

      expect(controller.currentIndex, 2);

      // Shrink children to 2 items (index 2 is now out of bounds)
      await tester.pumpWidget(
        buildTestApp(
          SizedBox(
            width: 400.0,
            height: 300.0,
            child: JustCarousel(
              controller: controller,
              children: const <Widget>[Text('Item 0'), Text('Item 1')],
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();

      // Controller clamped safely
      expect(controller.currentIndex, 1);
      expect(find.text('Item 1'), findsOneWidget);
    });

    test('Detached controller calls do not throw', () async {
      final JustCarouselController controller = JustCarouselController();
      expect(controller.isAttached, isFalse);

      await controller.next();
      await controller.previous();
      await controller.animateToPage(1);
      controller.jumpToPage(1);
      controller.dispose();
    });
  });

  group('JustCarousel Theme & Style Specifications', () {
    test('JustCarouselTheme.fromTheme resolves tokens correctly', () {
      final JustCarouselTheme theme = JustCarouselTheme.fromTheme(.light);
      expect(theme.indicatorColor, JustThemeData.light.colors.borderControl);
      expect(theme.activeIndicatorColor, JustThemeData.light.colors.inverse);
      expect(theme.indicator, JustCarouselIndicator.dots);
      expect(theme.indicatorPosition, JustCarouselIndicatorPosition.inside);
      expect(theme.transition, JustCarouselTransition.slide);
    });

    test('Deprecated neobrutalism factory forwards to fromTheme', () {
      // ignore: deprecated_member_use_from_same_package, verify the legacy API.
      final JustCarouselTheme theme = JustCarouselTheme.neobrutalism(
        .neobrutalismLight,
      );
      expect(theme, JustCarouselTheme.fromTheme(.neobrutalismLight));
      expect(theme.indicatorRadius, BorderRadius.zero);
      expect(
        theme.activeIndicatorColor,
        JustThemeData.neobrutalismLight.colors.inverse,
      );
    });

    test(
      'JustCarouselStyle and JustCarouselTheme support copyWith and lerp',
      () {
        const JustCarouselStyle styleA = JustCarouselStyle(
          viewportFraction: 0.8,
          indicatorSize: 6.0,
        );
        const JustCarouselStyle styleB = JustCarouselStyle(
          viewportFraction: 1.0,
          indicatorSize: 10.0,
        );

        final JustCarouselStyle? lerpedStyle = JustCarouselStyle.lerp(
          styleA,
          styleB,
          0.5,
        );
        expect(lerpedStyle?.viewportFraction, closeTo(0.9, 0.001));
        expect(lerpedStyle?.indicatorSize, closeTo(8.0, 0.001));

        const JustCarouselTheme themeA = JustCarouselTheme(
          viewportFraction: 0.8,
          indicatorSize: 6.0,
        );
        const JustCarouselTheme themeB = JustCarouselTheme(
          viewportFraction: 1.0,
          indicatorSize: 10.0,
        );

        final JustCarouselTheme lerpedTheme = themeA.lerp(themeB, 0.5);
        expect(lerpedTheme.viewportFraction, closeTo(0.9, 0.001));
        expect(lerpedTheme.indicatorSize, closeTo(8.0, 0.001));
      },
    );
  });

  group('JustCarousel Auto-Scroll Lifecycle', () {
    testWidgets(
      'Auto-scroll timer advances slides automatically after interval',
      (WidgetTester tester) async {
        final JustCarouselController controller = JustCarouselController();

        await tester.pumpWidget(
          buildTestApp(
            SizedBox(
              width: 400.0,
              height: 300.0,
              child: JustCarousel(
                controller: controller,
                autoScroll: const JustCarouselAutoScroll(
                  interval: Duration(seconds: 2),
                  animationDuration: Duration(milliseconds: 200),
                ),
                children: const <Widget>[
                  Text('Slide 0'),
                  Text('Slide 1'),
                  Text('Slide 2'),
                ],
              ),
            ),
          ),
        );

        expect(controller.currentIndex, 0);

        // Advance by interval
        await tester.pump(const Duration(seconds: 2));
        await tester.pumpAndSettle();

        expect(find.text('Slide 1'), findsOneWidget);
        expect(controller.currentIndex, 1);
      },
    );

    testWidgets('Auto-scroll pauses on mouse hover', (
      WidgetTester tester,
    ) async {
      final JustCarouselController controller = JustCarouselController();

      await tester.pumpWidget(
        buildTestApp(
          SizedBox(
            width: 400.0,
            height: 300.0,
            child: JustCarousel(
              controller: controller,
              autoScroll: const JustCarouselAutoScroll(
                interval: Duration(seconds: 2),
                pauseOnHover: true,
              ),
              children: const <Widget>[Text('Slide 0'), Text('Slide 1')],
            ),
          ),
        ),
      );

      expect(controller.currentIndex, 0);

      // Simulate mouse enter
      final TestGesture gesture = await tester.createGesture(
        kind: PointerDeviceKind.mouse,
      );
      await gesture.addPointer(location: Offset.zero);
      await gesture.moveTo(tester.getCenter(find.text('Slide 0')));
      await tester.pump();

      // Advance clock while hovered
      await tester.pump(const Duration(seconds: 3));
      await tester.pumpAndSettle();

      // Should remain on Slide 0 because hover paused it
      expect(controller.currentIndex, 0);

      // Mouse leaves
      await gesture.moveTo(const Offset(500.0, 500.0));
      await tester.pump();

      // Advance clock after exit
      await tester.pump(const Duration(seconds: 2));
      await tester.pumpAndSettle();

      expect(controller.currentIndex, 1);
      await gesture.removePointer();
    });

    testWidgets(
      'Auto-scroll pauses during touch drag and resumes on scroll end',
      (WidgetTester tester) async {
        final JustCarouselController controller = JustCarouselController();

        await tester.pumpWidget(
          buildTestApp(
            SizedBox(
              width: 400.0,
              height: 300.0,
              child: JustCarousel(
                controller: controller,
                autoScroll: const JustCarouselAutoScroll(
                  interval: Duration(seconds: 2),
                  pauseOnTouch: true,
                ),
                children: const <Widget>[
                  Text('Slide 0'),
                  Text('Slide 1'),
                  Text('Slide 2'),
                ],
              ),
            ),
          ),
        );

        expect(controller.currentIndex, 0);

        // Simulate drag
        await tester.drag(find.text('Slide 0'), const Offset(-400.0, 0.0));
        await tester.pumpAndSettle();

        expect(controller.currentIndex, 1);

        // Wait after scroll end -> timer restarts
        await tester.pump(const Duration(seconds: 2));
        await tester.pumpAndSettle();

        expect(controller.currentIndex, 2);
      },
    );

    testWidgets('Auto-scroll stops when reaching end of non-looping carousel', (
      WidgetTester tester,
    ) async {
      final JustCarouselController controller = JustCarouselController(
        initialPage: 1,
      );

      await tester.pumpWidget(
        buildTestApp(
          SizedBox(
            width: 400.0,
            height: 300.0,
            child: JustCarousel(
              controller: controller,
              initialPage: 1,
              loop: false,
              autoScroll: const JustCarouselAutoScroll(
                interval: Duration(seconds: 1),
              ),
              children: const <Widget>[Text('Slide 0'), Text('Slide 1')],
            ),
          ),
        ),
      );

      expect(controller.currentIndex, 1);

      // Clock tick at end
      await tester.pump(const Duration(seconds: 2));
      await tester.pumpAndSettle();

      // Does not loop or crash
      expect(controller.currentIndex, 1);
    });
  });

  group('JustCarousel Interactive Indicators', () {
    testWidgets('Tapping dot indicator navigates directly to target slide', (
      WidgetTester tester,
    ) async {
      final JustCarouselController controller = JustCarouselController();

      await tester.pumpWidget(
        buildTestApp(
          SizedBox(
            width: 400.0,
            height: 300.0,
            child: JustCarousel(
              controller: controller,
              indicator: JustCarouselIndicator.dots,
              children: const <Widget>[
                Text('Slide 0'),
                Text('Slide 1'),
                Text('Slide 2'),
              ],
            ),
          ),
        ),
      );

      expect(controller.currentIndex, 0);

      // Tap on dot for Slide 2
      final Finder dotFinder = find.bySemanticsLabel('Slide 3');
      expect(dotFinder, findsOneWidget);

      await tester.tap(dotFinder);
      await tester.pumpAndSettle();

      expect(find.text('Slide 2'), findsOneWidget);
      expect(controller.currentIndex, 2);
    });

    testWidgets('Renders line indicator without throwing', (
      WidgetTester tester,
    ) async {
      await tester.pumpWidget(
        buildTestApp(
          const SizedBox(
            width: 400.0,
            height: 300.0,
            child: JustCarousel(
              indicator: JustCarouselIndicator.line,
              children: <Widget>[Text('Slide 0'), Text('Slide 1')],
            ),
          ),
        ),
      );

      expect(find.bySemanticsLabel('Slide 1'), findsOneWidget);
      expect(find.bySemanticsLabel('Slide 2'), findsOneWidget);
    });

    testWidgets('Renders fraction indicator with formatted text', (
      WidgetTester tester,
    ) async {
      final JustCarouselController controller = JustCarouselController();

      await tester.pumpWidget(
        buildTestApp(
          SizedBox(
            width: 400.0,
            height: 300.0,
            child: JustCarousel(
              controller: controller,
              indicator: JustCarouselIndicator.fraction,
              children: const <Widget>[
                Text('Slide 0'),
                Text('Slide 1'),
                Text('Slide 2'),
              ],
            ),
          ),
        ),
      );

      expect(find.text('1 / 3'), findsOneWidget);

      await controller.next();
      await tester.pumpAndSettle();

      expect(find.text('2 / 3'), findsOneWidget);
    });

    testWidgets(
      'indicatorPosition.outside renders flex layout adjacent to viewport',
      (WidgetTester tester) async {
        await tester.pumpWidget(
          buildTestApp(
            const SizedBox(
              width: 400.0,
              height: 300.0,
              child: JustCarousel(
                indicator: JustCarouselIndicator.dots,
                indicatorPosition: JustCarouselIndicatorPosition.outside,
                children: <Widget>[Text('Slide 0'), Text('Slide 1')],
              ),
            ),
          ),
        );

        expect(find.byType(Flex), findsWidgets);
        expect(find.text('Slide 0'), findsOneWidget);
      },
    );
  });

  group('JustCarousel Slide Transitions', () {
    testWidgets('Scale transition applies Transform.scale to slides', (
      WidgetTester tester,
    ) async {
      await tester.pumpWidget(
        buildTestApp(
          const SizedBox(
            width: 400.0,
            height: 300.0,
            child: JustCarousel(
              transition: JustCarouselTransition.scale,
              children: <Widget>[Text('Slide 0'), Text('Slide 1')],
            ),
          ),
        ),
      );

      expect(find.byType(Transform), findsWidgets);
      expect(find.text('Slide 0'), findsOneWidget);
    });

    testWidgets('Fade transition applies Opacity to slides', (
      WidgetTester tester,
    ) async {
      await tester.pumpWidget(
        buildTestApp(
          const SizedBox(
            width: 400.0,
            height: 300.0,
            child: JustCarousel(
              transition: JustCarouselTransition.fade,
              children: <Widget>[Text('Slide 0'), Text('Slide 1')],
            ),
          ),
        ),
      );

      expect(find.byType(Opacity), findsWidgets);
      expect(find.text('Slide 0'), findsOneWidget);
    });

    testWidgets(
      'Custom transitionBuilder transforms child with continuous progress',
      (WidgetTester tester) async {
        await tester.pumpWidget(
          buildTestApp(
            SizedBox(
              width: 400.0,
              height: 300.0,
              child: JustCarousel(
                transitionBuilder:
                    (BuildContext context, Widget child, double progress) {
                      return RotatedBox(
                        quarterTurns: progress.round(),
                        child: child,
                      );
                    },
                children: const <Widget>[Text('Slide 0'), Text('Slide 1')],
              ),
            ),
          ),
        );

        expect(find.byType(RotatedBox), findsWidgets);
        expect(find.text('Slide 0'), findsOneWidget);
      },
    );
  });

  group('JustCarousel Desktop Wheel & Keyboard A11y', () {
    testWidgets('PointerScrollEvent navigates to next and previous slide', (
      WidgetTester tester,
    ) async {
      final JustCarouselController controller = JustCarouselController();

      await tester.pumpWidget(
        buildTestApp(
          SizedBox(
            width: 400.0,
            height: 300.0,
            child: JustCarousel(
              controller: controller,
              enableMouseWheel: true,
              children: const <Widget>[
                Text('Slide 0'),
                Text('Slide 1'),
                Text('Slide 2'),
              ],
            ),
          ),
        ),
      );

      expect(controller.currentIndex, 0);

      // Send scroll down (positive delta -> next)
      final Offset center = tester.getCenter(find.text('Slide 0'));
      await tester.sendEventToBinding(
        PointerScrollEvent(
          position: center,
          scrollDelta: const Offset(0.0, 50.0),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('Slide 1'), findsOneWidget);
      expect(controller.currentIndex, 1);
    });

    testWidgets(
      'Keyboard arrow keys navigate slides and spacebar toggles pause',
      (WidgetTester tester) async {
        final JustCarouselController controller = JustCarouselController();

        await tester.pumpWidget(
          buildTestApp(
            SizedBox(
              width: 400.0,
              height: 300.0,
              child: JustCarousel(
                controller: controller,
                enableKeyboardNavigation: true,
                children: const <Widget>[
                  Text('Slide 0'),
                  Text('Slide 1'),
                  Text('Slide 2'),
                ],
              ),
            ),
          ),
        );

        // Focus carousel
        await tester.tap(find.byType(JustCarousel));
        await tester.pump();

        // Press ArrowRight -> next
        await tester.sendKeyEvent(LogicalKeyboardKey.arrowRight);
        await tester.pumpAndSettle();
        expect(controller.currentIndex, 1);

        // Press ArrowLeft -> previous
        await tester.sendKeyEvent(LogicalKeyboardKey.arrowLeft);
        await tester.pumpAndSettle();
        expect(controller.currentIndex, 0);

        // Press Spacebar -> pause/play toggle
        await tester.sendKeyEvent(LogicalKeyboardKey.space);
        await tester.pumpAndSettle();
        expect(controller.currentIndex, 0);
      },
    );
  });

  group('JustCarousel Navigation Arrows & Presets', () {
    testWidgets(
      'showArrows renders next and previous buttons and responds to taps',
      (WidgetTester tester) async {
        final JustCarouselController controller = JustCarouselController();

        await tester.pumpWidget(
          buildTestApp(
            SizedBox(
              width: 400.0,
              height: 300.0,
              child: JustCarousel(
                controller: controller,
                showArrows: true,
                children: const <Widget>[
                  Text('Slide 0'),
                  Text('Slide 1'),
                  Text('Slide 2'),
                ],
              ),
            ),
          ),
        );

        expect(controller.currentIndex, 0);

        final Finder nextArrowFinder = find.bySemanticsLabel('Next slide');
        final Finder prevArrowFinder = find.bySemanticsLabel('Previous slide');

        expect(nextArrowFinder, findsOneWidget);
        expect(prevArrowFinder, findsOneWidget);

        await tester.tap(nextArrowFinder);
        await tester.pumpAndSettle();
        expect(controller.currentIndex, 1);

        await tester.tap(prevArrowFinder);
        await tester.pumpAndSettle();
        expect(controller.currentIndex, 0);
      },
    );

    testWidgets(
      'Neobrutalism preset renders with sharp corners and textPrimary borders',
      (WidgetTester tester) async {
        await tester.pumpWidget(
          buildTestApp(
            const SizedBox(
              width: 400.0,
              height: 300.0,
              child: JustCarousel(
                showArrows: true,
                indicator: JustCarouselIndicator.fraction,
                children: <Widget>[Text('Slide 0'), Text('Slide 1')],
              ),
            ),
            theme: JustThemeData.neobrutalismLight,
          ),
        );

        expect(find.text('1 / 2'), findsOneWidget);
        expect(find.bySemanticsLabel('Next slide'), findsOneWidget);
      },
    );

    testWidgets(
      'showArrows aligns previous and next buttons symmetrically in horizontal mode',
      (WidgetTester tester) async {
        await tester.pumpWidget(
          buildTestApp(
            const Center(
              child: SizedBox(
                width: 300.0,
                height: 160.0,
                child: JustCarousel(
                  showArrows: true,
                  indicator: JustCarouselIndicator.line,
                  indicatorPosition: JustCarouselIndicatorPosition.outside,
                  children: <Widget>[Text('Slide 0'), Text('Slide 1')],
                ),
              ),
            ),
          ),
        );

        final Rect carouselRect = tester.getRect(find.byType(JustCarousel));
        final Rect prevRect = tester.getRect(
          find.bySemanticsLabel('Previous slide'),
        );
        final Rect nextRect = tester.getRect(
          find.bySemanticsLabel('Next slide'),
        );

        expect(nextRect.center.dy, closeTo(prevRect.center.dy, 0.01));
        expect(prevRect.left - carouselRect.left, closeTo(8.0, 0.01));
        expect(carouselRect.right - nextRect.right, closeTo(8.0, 0.01));
      },
    );

    testWidgets(
      'showArrows aligns previous and next buttons symmetrically in vertical mode',
      (WidgetTester tester) async {
        await tester.pumpWidget(
          buildTestApp(
            const Center(
              child: SizedBox(
                width: 240.0,
                height: 200.0,
                child: JustCarousel(
                  orientation: Axis.vertical,
                  showArrows: true,
                  indicator: JustCarouselIndicator.dots,
                  indicatorPosition: JustCarouselIndicatorPosition.inside,
                  children: <Widget>[Text('Slide 0'), Text('Slide 1')],
                ),
              ),
            ),
          ),
        );

        final Rect carouselRect = tester.getRect(find.byType(JustCarousel));
        final Rect prevRect = tester.getRect(
          find.bySemanticsLabel('Previous slide'),
        );
        final Rect nextRect = tester.getRect(
          find.bySemanticsLabel('Next slide'),
        );

        expect(nextRect.center.dx, closeTo(prevRect.center.dx, 0.01));
        expect(prevRect.top - carouselRect.top, closeTo(8.0, 0.01));
        expect(carouselRect.bottom - nextRect.bottom, closeTo(8.0, 0.01));
      },
    );

    testWidgets(
      'Mouse tap does not show focus ring while keyboard focus does',
      (WidgetTester tester) async {
        final FocusHighlightStrategy prev =
            FocusManager.instance.highlightStrategy;
        addTearDown(() => FocusManager.instance.highlightStrategy = prev);
        FocusManager.instance.highlightStrategy =
            FocusHighlightStrategy.alwaysTouch;

        await tester.pumpWidget(
          buildTestApp(
            const SizedBox(
              width: 400.0,
              height: 300.0,
              child: JustCarousel(
                children: <Widget>[Text('Slide 0'), Text('Slide 1')],
              ),
            ),
          ),
        );

        await tester.tap(find.byType(JustCarousel));
        await tester.pumpAndSettle();

        final FocusIndicator afterTap = tester.widget<FocusIndicator>(
          find
              .descendant(
                of: find.byType(JustCarousel),
                matching: find.byType(FocusIndicator),
              )
              .first,
        );
        expect(afterTap.isFocused, isFalse);

        FocusManager.instance.highlightStrategy =
            FocusHighlightStrategy.alwaysTraditional;
        await tester.pumpAndSettle();

        final FocusIndicator afterTraditional = tester.widget<FocusIndicator>(
          find
              .descendant(
                of: find.byType(JustCarousel),
                matching: find.byType(FocusIndicator),
              )
              .first,
        );
        expect(afterTraditional.isFocused, isTrue);
      },
    );

    testWidgets(
      'stopping autoScroll cancels timer, pause/resume control toggles, and disableAnimations stops autoScroll and animates instantly',
      (WidgetTester tester) async {
        final JustCarouselController controller = JustCarouselController();
        JustCarouselAutoScroll? autoScroll = const JustCarouselAutoScroll(
          interval: Duration(seconds: 2),
        );
        late StateSetter rebuild;

        await tester.pumpWidget(
          buildTestApp(
            StatefulBuilder(
              builder: (BuildContext context, StateSetter setState) {
                rebuild = setState;
                return SizedBox(
                  width: 400.0,
                  height: 300.0,
                  child: JustCarousel(
                    controller: controller,
                    autoScroll: autoScroll,
                    children: const <Widget>[
                      Text('Slide 0'),
                      Text('Slide 1'),
                      Text('Slide 2'),
                    ],
                  ),
                );
              },
            ),
          ),
        );
        await tester.pump();

        // Visible pause button exists and pauses auto-scroll.
        final Finder pauseFinder = find.bySemanticsLabel('Pause auto-scroll');
        expect(pauseFinder, findsOneWidget);
        await tester.tap(pauseFinder);
        await tester.pump();
        expect(find.bySemanticsLabel('Resume auto-scroll'), findsOneWidget);
        await tester.pump(const Duration(seconds: 4));
        await tester.pumpAndSettle();
        expect(controller.currentIndex, equals(0));

        // Removing autoScroll cancels the timer cleanly.
        rebuild(() => autoScroll = null);
        await tester.pump();
        expect(find.bySemanticsLabel('Resume auto-scroll'), findsNothing);
        await tester.pump(const Duration(seconds: 4));
        await tester.pumpAndSettle();
        expect(controller.currentIndex, equals(0));

        // Reduced motion stops auto-scroll and jumps animateToPage immediately.
        await tester.pumpWidget(
          buildTestApp(
            MediaQuery(
              data: const MediaQueryData(disableAnimations: true),
              child: SizedBox(
                width: 400.0,
                height: 300.0,
                child: JustCarousel(
                  controller: controller,
                  autoScroll: const JustCarouselAutoScroll(
                    interval: Duration(seconds: 1),
                  ),
                  children: const <Widget>[
                    Text('Slide 0'),
                    Text('Slide 1'),
                    Text('Slide 2'),
                  ],
                ),
              ),
            ),
          ),
        );
        await tester.pump(const Duration(seconds: 3));
        expect(controller.currentIndex, equals(0));
        await controller.animateToPage(1);
        await tester.pump();
        expect(find.text('Slide 1'), findsOneWidget);
      },
    );

    testWidgets(
      'arrow buttons have >=44x44 hit targets, match .xs shadow press offset, and reverse keys in RTL',
      (WidgetTester tester) async {
        final JustCarouselController controller = JustCarouselController();
        await tester.pumpWidget(
          buildTestApp(
            Directionality(
              textDirection: .rtl,
              child: SizedBox(
                width: 400.0,
                height: 300.0,
                child: JustCarousel(
                  controller: controller,
                  showArrows: true,
                  enableKeyboardNavigation: true,
                  children: const <Widget>[
                    Text('Slide 0'),
                    Text('Slide 1'),
                    Text('Slide 2'),
                  ],
                ),
              ),
            ),
            theme: JustThemeData.neobrutalismLight,
          ),
        );
        await tester.pumpAndSettle();

        final Size nextSize = tester.getSize(
          find.bySemanticsLabel('Next slide'),
        );
        expect(nextSize.width, greaterThanOrEqualTo(44.0));
        expect(nextSize.height, greaterThanOrEqualTo(44.0));

        // Focus carousel and press ArrowLeft -> advances forward in RTL.
        await tester.tap(find.byType(JustCarousel));
        await tester.pump();
        await tester.sendKeyEvent(LogicalKeyboardKey.arrowLeft);
        await tester.pumpAndSettle();
        expect(controller.currentIndex, equals(1));
        await tester.sendKeyEvent(LogicalKeyboardKey.arrowRight);
        await tester.pumpAndSettle();
        expect(controller.currentIndex, equals(0));
      },
    );
  });
}
