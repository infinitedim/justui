import 'dart:ui' show Tristate;

import 'package:flutter/semantics.dart' show SemanticsNode;
import 'package:flutter/services.dart' show LogicalKeyboardKey;
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:just_ui_core/just_ui_core.dart';
import 'package:just_ui_core/src/components/breadcrumb/just_breadcrumb.dart';
import 'package:just_ui_core/src/components/shared/_shared_focus_indicator.dart';
import 'package:material_ui/material_ui.dart' show MaterialApp, Scaffold;

Widget _wrapBreadcrumb(
  Widget child, {
  JustThemeData? theme,
  TextDirection textDirection = .ltr,
  Alignment alignment = .topLeft,
}) {
  return MaterialApp(
    home: JustThemeProvider(
      lightTheme: theme ?? .light,
      darkTheme: theme ?? .dark,
      child: Directionality(
        textDirection: textDirection,
        child: Scaffold(
          body: Align(alignment: alignment, child: child),
        ),
      ),
    ),
  );
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  group('JustBreadcrumb collapsed menu regression tests', () {
    testWidgets(
      'trigger exposes expanded state and >=24 hit area; menu has FocusIndicator, arrow nav, Escape restore, and button semantics',
      (WidgetTester tester) async {
        final SemanticsHandle handle = tester.ensureSemantics();
        int tapped = -1;

        await tester.pumpWidget(
          _wrapBreadcrumb(
            JustBreadcrumb(
              maxItems: 2,
              items: <JustBreadcrumbItem>[
                JustBreadcrumbItem(label: 'Root', onTap: () => tapped = 0),
                JustBreadcrumbItem(label: 'Mid 1', onTap: () => tapped = 1),
                JustBreadcrumbItem(label: 'Mid 2', onTap: () => tapped = 2),
                const JustBreadcrumbItem(label: 'Leaf'),
              ],
            ),
          ),
        );
        await tester.pumpAndSettle();

        final Finder triggerFinder = find.bySemanticsLabel(
          'Show collapsed breadcrumbs',
        );
        final Size triggerSize = tester.getSize(triggerFinder);
        expect(triggerSize.width, greaterThanOrEqualTo(24.0));
        expect(triggerSize.height, greaterThanOrEqualTo(24.0));

        expect(
          tester.getSemantics(triggerFinder).flagsCollection.isExpanded,
          equals(Tristate.isFalse),
        );

        await tester.tap(triggerFinder);
        await tester.pumpAndSettle();

        expect(
          tester.getSemantics(triggerFinder).flagsCollection.isExpanded,
          equals(Tristate.isTrue),
        );

        final SemanticsNode mid1 = tester.getSemantics(find.text('Mid 1'));
        expect(mid1.flagsCollection.isButton, isTrue);

        // Menu items wrap FocusIndicator and first enabled item receives focus.
        expect(
          find.ancestor(
            of: find.text('Mid 1'),
            matching: find.byType(FocusIndicator),
          ),
          findsOneWidget,
        );

        // ArrowDown moves focus from Mid 1 to Mid 2; Enter selects Mid 2.
        await tester.sendKeyEvent(LogicalKeyboardKey.arrowDown);
        await tester.pumpAndSettle();
        await tester.sendKeyEvent(LogicalKeyboardKey.enter);
        await tester.pumpAndSettle();
        expect(tapped, equals(2));
        expect(find.text('Mid 1'), findsNothing);

        // Reopen and press Escape -> closes menu and restores trigger focus.
        await tester.tap(triggerFinder);
        await tester.pumpAndSettle();
        await tester.sendKeyEvent(LogicalKeyboardKey.escape);
        await tester.pumpAndSettle();
        expect(find.text('Mid 1'), findsNothing);
        expect(
          tester.getSemantics(triggerFinder).flagsCollection.isExpanded,
          equals(Tristate.isFalse),
        );
        expect(FocusManager.instance.primaryFocus, isNotNull);
        handle.dispose();
      },
    );

    testWidgets(
      'uses presetTokens.resolveShadow, aligns right in RTL, and flips upward near bottom edge',
      (WidgetTester tester) async {
        final JustThemeData neo = .neobrutalismLight;
        await tester.pumpWidget(
          _wrapBreadcrumb(
            theme: neo,
            textDirection: .rtl,
            alignment: .bottomRight,
            JustBreadcrumb(
              maxItems: 2,
              items: <JustBreadcrumbItem>[
                JustBreadcrumbItem(label: 'Root', onTap: () {}),
                JustBreadcrumbItem(label: 'One', onTap: () {}),
                JustBreadcrumbItem(label: 'Two', onTap: () {}),
                const JustBreadcrumbItem(label: 'Leaf'),
              ],
            ),
          ),
        );
        await tester.pumpAndSettle();

        final Finder trigger = find.text('...');
        final Rect triggerRect = tester.getRect(trigger);
        await tester.tap(trigger);
        await tester.pumpAndSettle();

        final Container menuBox = tester.widget<Container>(
          find
              .ancestor(
                of: find.text('One'),
                matching: find.byWidgetPredicate(
                  (Widget w) =>
                      w is Container &&
                      w.decoration is BoxDecoration &&
                      (w.decoration! as BoxDecoration).boxShadow != null,
                ),
              )
              .first,
        );
        final BoxDecoration deco = menuBox.decoration! as BoxDecoration;
        expect(deco.boxShadow, equals(neo.shadows.md));

        final Positioned pos = tester.widget<Positioned>(
          find
              .ancestor(of: find.text('One'), matching: find.byType(Positioned))
              .first,
        );
        expect(pos.left, isNull);
        expect(pos.right, isNotNull);
        expect(pos.bottom, isNotNull);
        expect(pos.top, isNull);

        final Rect menuRect = tester.getRect(find.byWidget(menuBox));
        expect(menuRect.bottom, lessThanOrEqualTo(triggerRect.top));
      },
    );
  });
}
