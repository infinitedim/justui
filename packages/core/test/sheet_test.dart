import 'dart:async';

import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:just_ui_core/just_ui_core.dart';
import 'package:just_ui_core/src/components/shared/_shared_focus_indicator.dart';
import 'package:just_ui_core/src/components/shared/_shared_overlay_transition.dart';
import 'package:just_ui_core/src/components/shared/_shared_pressable.dart';
import 'package:just_ui_core/src/components/sheet/just_sheet.dart';
import 'package:material_ui/material_ui.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  Widget buildSheetApp({
    required JustSheetController controller,
    required Widget child,
    JustThemeData? theme,
    JustThemeMode themeMode = .light,
    MediaQueryData? mediaQuery,
  }) {
    final Widget scoped = JustSheetScope(
      controller: controller,
      child: Scaffold(body: child),
    );
    Widget app = MaterialApp(home: scoped);
    if (mediaQuery != null) {
      app = MediaQuery(data: mediaQuery, child: app);
    }
    return JustThemeProvider(
      lightTheme: theme ?? .light,
      darkTheme: theme ?? .dark,
      initialThemeMode: themeMode,
      child: app,
    );
  }

  group('JustSheet regression tests', () {
    testWidgets(
      'Escape dismisses sheet even when content has no focusable widgets',
      (WidgetTester tester) async {
        final JustSheetController controller = JustSheetController();
        await tester.pumpWidget(
          buildSheetApp(controller: controller, child: const SizedBox.shrink()),
        );

        unawaited(controller.show<void>(content: const Text('Static Sheet')));
        await tester.pumpAndSettle();
        expect(controller.isVisible, isTrue);

        await tester.sendKeyEvent(LogicalKeyboardKey.escape);
        await tester.pumpAndSettle();
        expect(controller.isVisible, isFalse);
        expect(find.text('Static Sheet'), findsNothing);
      },
    );

    testWidgets('Backdrop barrier uses BlockSemantics and ModalBarrier', (
      WidgetTester tester,
    ) async {
      final JustSheetController controller = JustSheetController();
      await tester.pumpWidget(
        buildSheetApp(
          controller: controller,
          child: const Text('Behind Sheet'),
        ),
      );

      unawaited(controller.show<void>(content: const Text('Active Sheet')));
      await tester.pumpAndSettle();

      expect(
        find.ancestor(
          of: find.byType(ModalBarrier),
          matching: find.byType(BlockSemantics),
        ),
        findsWidgets,
      );
      expect(find.byType(ModalBarrier), findsWidgets);
      final FocusScopeNode scopeNode = FocusScope.of(
        tester.element(find.text('Active Sheet')),
      );
      expect(scopeNode.traversalEdgeBehavior, TraversalEdgeBehavior.closedLoop);

      controller.forceDismissAll();
      await tester.pumpAndSettle();
    });

    testWidgets('Neobrutalism dark mode preserves 2.5px textPrimary border', (
      WidgetTester tester,
    ) async {
      final JustThemeData neoDark = JustThemeData.neobrutalismDark;
      await tester.pumpWidget(
        JustThemeProvider(
          darkTheme: neoDark,
          initialThemeMode: .dark,
          child: const MaterialApp(
            home: Scaffold(
              body: Center(
                child: JustSheetSurface(child: Text('Dark Neo Sheet')),
              ),
            ),
          ),
        ),
      );

      final BoxDecoration deco =
          tester
                  .widget<Container>(
                    find
                        .descendant(
                          of: find.byType(JustSheetSurface),
                          matching: find.byType(Container),
                        )
                        .first,
                  )
                  .decoration!
              as BoxDecoration;
      expect(
        deco.border,
        Border.all(
          color: neoDark.colors.textPrimary,
          width: neoDark.presetTokens.containerBorderWidth,
        ),
      );
    });

    testWidgets('Bottom sheet does not double viewInsets and SafeArea bottom', (
      WidgetTester tester,
    ) async {
      final JustSheetController controller = JustSheetController();
      await tester.pumpWidget(
        buildSheetApp(
          controller: controller,
          mediaQuery: const MediaQueryData(
            size: Size(400, 800),
            padding: EdgeInsets.only(bottom: 34.0),
            viewInsets: EdgeInsets.only(bottom: 300.0),
          ),
          child: const SizedBox.shrink(),
        ),
      );

      unawaited(controller.show<void>(content: const Text('Keyboard Sheet')));
      await tester.pumpAndSettle();

      final SafeArea safeArea = tester.widget<SafeArea>(
        find
            .descendant(
              of: find.byType(JustSheetSurface),
              matching: find.byType(SafeArea),
            )
            .first,
      );
      expect(safeArea.bottom, isFalse);

      final Finder insetBox = find.descendant(
        of: find.byType(JustSheetSurface),
        matching: find.byWidgetPredicate(
          (Widget w) => w is SizedBox && w.height == 300.0,
        ),
      );
      expect(insetBox, findsOneWidget);

      controller.forceDismissAll();
      await tester.pumpAndSettle();
    });

    testWidgets('Fast downward fling dismisses draggable bottom sheet', (
      WidgetTester tester,
    ) async {
      final JustSheetController controller = JustSheetController();
      await tester.pumpWidget(
        buildSheetApp(controller: controller, child: const SizedBox.shrink()),
      );

      unawaited(
        controller.show<void>(
          draggable: true,
          content: const SizedBox(height: 200, child: Text('Draggable')),
        ),
      );
      await tester.pumpAndSettle();
      expect(controller.isVisible, isTrue);

      await tester.fling(find.text('Draggable'), const Offset(0, 60), 1200.0);
      await tester.pumpAndSettle();
      expect(controller.isVisible, isFalse);
    });

    testWidgets('JustSheetController.dispose synchronously cleans up entries', (
      WidgetTester tester,
    ) async {
      final JustSheetController controller = JustSheetController();
      await tester.pumpWidget(
        buildSheetApp(controller: controller, child: const SizedBox.shrink()),
      );

      unawaited(controller.show<void>(content: const Text('Disposed Sheet')));
      await tester.pumpAndSettle();
      expect(controller.isVisible, isTrue);

      controller.dispose();
      expect(controller.isVisible, isFalse);
      await tester.pump();
      expect(find.text('Disposed Sheet'), findsNothing);
    });
  });

  group('Shared overlay/pressable/focus regressions', () {
    testWidgets('JustOverlayTransition reacts to disableAnimations change', (
      WidgetTester tester,
    ) async {
      bool disableAnimations = false;
      int exitCalls = 0;

      await tester.pumpWidget(
        JustThemeProvider(
          lightTheme: .light,
          child: Directionality(
            textDirection: .ltr,
            child: StatefulBuilder(
              builder: (BuildContext context, StateSetter setState) {
                return MediaQuery(
                  data: MediaQueryData(disableAnimations: disableAnimations),
                  child: Column(
                    children: <Widget>[
                      GestureDetector(
                        onTap: () => setState(() => disableAnimations = true),
                        child: const Text('Reduce'),
                      ),
                      JustOverlayTransition(
                        isVisible: true,
                        onExitComplete: () => exitCalls++,
                        child: const Text('Overlay Body'),
                      ),
                    ],
                  ),
                );
              },
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();

      await tester.tap(find.text('Reduce'));
      await tester.pump();
      expect(find.text('Overlay Body'), findsOneWidget);
      expect(find.byType(FadeTransition), findsNothing);
      expect(exitCalls, 0);
    });

    testWidgets('JustPressable syncs focus state when focusNode is replaced', (
      WidgetTester tester,
    ) async {
      final FocusNode nodeA = FocusNode();
      final FocusNode nodeB = FocusNode();
      addTearDown(nodeA.dispose);
      addTearDown(nodeB.dispose);

      late JustInteractionState lastState;
      Widget buildWith(FocusNode node) => Directionality(
        textDirection: .ltr,
        child: JustPressable(
          focusNode: node,
          builder: (BuildContext context, JustInteractionState state) {
            lastState = state;
            return const SizedBox(width: 48, height: 48);
          },
        ),
      );

      await tester.pumpWidget(buildWith(nodeA));
      nodeA.requestFocus();
      await tester.pumpAndSettle();
      expect(lastState.isFocused, isTrue);

      await tester.pumpWidget(buildWith(nodeB));
      await tester.pumpAndSettle();
      expect(lastState.isFocused, isFalse);
    });

    testWidgets('FocusIndicator works without MediaQuery ancestor', (
      WidgetTester tester,
    ) async {
      await tester.pumpWidget(
        JustThemeProvider(
          lightTheme: .light,
          child: const Directionality(
            textDirection: .ltr,
            child: FocusIndicator(
              isFocused: true,
              borderRadius: .zero,
              child: SizedBox(width: 24, height: 24),
            ),
          ),
        ),
      );
      expect(tester.takeException(), isNull);
    });
  });
}
