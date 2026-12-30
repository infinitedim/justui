import 'package:flutter/semantics.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:just_ui_core/just_ui_core.dart';
import 'package:just_ui_core/src/components/card/just_card.dart';
import 'package:just_ui_core/src/components/progress/just_progress.dart';
import 'package:just_ui_core/src/components/separator/just_separator.dart';
import 'package:just_ui_core/src/components/skeleton/just_skeleton.dart';
import 'package:just_ui_core/src/components/skeleton/just_skeleton_style.dart';
import 'package:material_ui/material_ui.dart';

Widget _app(
  Widget child, {
  JustThemeData? theme,
  TextDirection textDirection = .ltr,
  bool disableAnimations = false,
}) {
  return JustThemeProvider(
    lightTheme: theme ?? .light,
    darkTheme: theme ?? .dark,
    initialThemeMode: .light,
    child: MaterialApp(
      home: Directionality(
        textDirection: textDirection,
        child: MediaQuery(
          data: MediaQueryData(
            size: const Size(400, 800),
            disableAnimations: disableAnimations,
          ),
          child: Scaffold(body: Center(child: child)),
        ),
      ),
    ),
  );
}

void main() {
  group('JustCard regression tests', () {
    testWidgets(
      'Neobrutalism press offset aligns with shadow depth and outlined stays flat',
      (WidgetTester tester) async {
        final JustThemeData neo = JustThemeData.neobrutalismLight;
        await tester.pumpWidget(
          _app(
            theme: neo,
            Column(
              mainAxisSize: .min,
              children: <Widget>[
                JustCard.elevated(
                  key: const ValueKey<String>('elevated'),
                  onTap: () {},
                  child: const Text('Elevated'),
                ),
                JustCard.outlined(
                  key: const ValueKey<String>('outlined'),
                  onTap: () {},
                  child: const Text('Outlined'),
                ),
              ],
            ),
          ),
        );

        final TestGesture g1 = await tester.startGesture(
          tester.getCenter(find.text('Elevated')),
        );
        await tester.pumpAndSettle();
        final AnimatedContainer elevatedAnim = tester.widget<AnimatedContainer>(
          find
              .descendant(
                of: find.byKey(const ValueKey<String>('elevated')),
                matching: find.byType(AnimatedContainer),
              )
              .first,
        );
        expect(
          elevatedAnim.transform,
          Matrix4.translationValues(6.0, 6.0, 0.0),
        );
        await g1.up();
        await tester.pumpAndSettle();

        final TestGesture g2 = await tester.startGesture(
          tester.getCenter(find.text('Outlined')),
        );
        await tester.pumpAndSettle();
        final AnimatedContainer outlinedAnim = tester.widget<AnimatedContainer>(
          find
              .descendant(
                of: find.byKey(const ValueKey<String>('outlined')),
                matching: find.byType(AnimatedContainer),
              )
              .first,
        );
        expect(
          outlinedAnim.transform,
          Matrix4.translationValues(0.0, 0.0, 0.0),
        );
        await g2.up();
        await tester.pumpAndSettle();
      },
    );

    testWidgets(
      'Neobrutalism card dividers use resolveSeparatorThickness(1.0)',
      (WidgetTester tester) async {
        final JustThemeData neo = JustThemeData.neobrutalismLight;
        await tester.pumpWidget(
          _app(
            theme: neo,
            const JustCard(
              header: Text('Header'),
              footer: Text('Footer'),
              child: Text('Body'),
            ),
          ),
        );

        final Finder dividers = find.descendant(
          of: find.byType(JustCard),
          matching: find.byWidgetPredicate(
            (Widget w) =>
                w is Container &&
                w.constraints?.minHeight == 2.0 &&
                w.color == neo.colors.borderSubtle,
          ),
        );
        expect(dividers, findsNWidgets(2));
      },
    );
  });

  group('JustProgress regression tests', () {
    testWidgets(
      'Indeterminate progress stops ticking under disableAnimations',
      (WidgetTester tester) async {
        await tester.pumpWidget(
          _app(disableAnimations: true, const JustProgress(value: null)),
        );
        await tester.pumpAndSettle();
        expect(tester.binding.transientCallbackCount, 0);
      },
    );

    testWidgets('Small circular progress keeps label outside circle', (
      WidgetTester tester,
    ) async {
      await tester.pumpWidget(
        _app(
          const JustProgress.circular(value: 0.75, size: .sm, showLabel: true),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('75%'), findsOneWidget);
      expect(
        find.descendant(
          of: find.byType(JustProgress),
          matching: find.byType(Row),
        ),
        findsOneWidget,
      );
      expect(
        find.ancestor(
          of: find.text('75%'),
          matching: find.descendant(
            of: find.byType(JustProgress),
            matching: find.byType(Stack),
          ),
        ),
        findsNothing,
      );
    });
  });

  group('JustSkeleton regression tests', () {
    testWidgets(
      'Honors disableAnimations even with explicit duration and exposes Loading semantics',
      (WidgetTester tester) async {
        final SemanticsHandle semantics = tester.ensureSemantics();
        try {
          await tester.pumpWidget(
            _app(
              disableAnimations: true,
              const JustSkeleton(
                loading: true,
                style: JustSkeletonStyle(duration: Duration(seconds: 2)),
                child: Text('Loaded Content'),
              ),
            ),
          );
          await tester.pumpAndSettle();
          expect(tester.binding.transientCallbackCount, 0);
          expect(find.bySemanticsLabel('Loading'), findsOneWidget);
          expect(
            find.descendant(
              of: find.byType(JustSkeleton),
              matching: find.byType(ExcludeFocus),
            ),
            findsOneWidget,
          );
        } finally {
          semantics.dispose();
        }
      },
    );
  });

  group('JustSeparator regression tests', () {
    testWidgets('Horizontal separator flips indent and endIndent in RTL', (
      WidgetTester tester,
    ) async {
      await tester.pumpWidget(
        _app(
          textDirection: .rtl,
          const JustSeparator(indent: 16.0, endIndent: 4.0),
        ),
      );

      final Padding padding = tester.widget<Padding>(
        find.descendant(
          of: find.byType(JustSeparator),
          matching: find.byType(Padding),
        ),
      );
      expect(
        padding.padding.resolve(.rtl),
        const EdgeInsets.only(right: 16.0, left: 4.0),
      );
    });
  });

  group('JustThemeProvider.toggleTheme regression tests', () {
    testWidgets('toggleTheme switches from system dark mode to light', (
      WidgetTester tester,
    ) async {
      final GlobalKey<JustThemeProviderState> key =
          GlobalKey<JustThemeProviderState>();
      tester.platformDispatcher.platformBrightnessTestValue = .dark;
      addTearDown(tester.platformDispatcher.clearPlatformBrightnessTestValue);

      await tester.pumpWidget(
        JustThemeProvider(
          key: key,
          initialThemeMode: .system,
          child: const SizedBox.shrink(),
        ),
      );

      key.currentState!.toggleTheme();
      expect(key.currentState!.themeMode, JustThemeMode.light);
    });

    testWidgets('toggleTheme switches from system light mode to dark', (
      WidgetTester tester,
    ) async {
      final GlobalKey<JustThemeProviderState> key =
          GlobalKey<JustThemeProviderState>();
      tester.platformDispatcher.platformBrightnessTestValue = .light;
      addTearDown(tester.platformDispatcher.clearPlatformBrightnessTestValue);

      await tester.pumpWidget(
        JustThemeProvider(
          key: key,
          initialThemeMode: .system,
          child: const SizedBox.shrink(),
        ),
      );

      key.currentState!.toggleTheme();
      expect(key.currentState!.themeMode, JustThemeMode.dark);
    });
  });
}
