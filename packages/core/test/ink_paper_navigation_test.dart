import 'package:flutter/services.dart' show LogicalKeyboardKey;
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:just_ui_core/just_ui_core.dart';
import 'package:just_ui_core/src/components/card/just_card.dart';
import 'package:just_ui_core/src/components/progress/just_progress.dart';
import 'package:just_ui_core/src/components/shared/_shared_focus_indicator.dart';
import 'package:just_ui_core/src/components/sidebar/just_sidebar.dart';
import 'package:just_ui_core/src/components/table/just_table.dart';
import 'package:just_ui_core/src/components/tabs/just_tab_indicator.dart';
import 'package:just_ui_core/src/components/tabs/just_tabs.dart';
import 'package:just_ui_core/src/components/toggle/just_toggle.dart';

import 'package:material_ui/material_ui.dart' show MaterialApp;

Widget _host(JustThemeData theme, Widget child) => MaterialApp(
  home: JustThemeProvider(
    lightTheme: theme,
    child: Align(alignment: .topLeft, child: child),
  ),
);

Iterable<BoxDecoration> _decorations(WidgetTester tester, Type component) =>
    tester
        .widgetList<DecoratedBox>(
          find.descendant(
            of: find.byType(component),
            matching: find.byType(DecoratedBox),
          ),
        )
        .map((DecoratedBox box) => box.decoration)
        .whereType<BoxDecoration>();

void main() {
  for (final bool selectable in <bool>[false, true]) {
    testWidgets('table row keyboard focus matches selectable: $selectable', (
      WidgetTester tester,
    ) async {
      final FocusNode afterTable = FocusNode();
      addTearDown(afterTable.dispose);
      await tester.pumpWidget(
        _host(
          JustThemeData.light,
          Column(
            children: <Widget>[
              JustTable<String>(
                selectable: selectable,
                rows: const <String>['First'],
                columns: const <JustTableColumn<String>>[
                  JustTableColumn<String>(header: 'Name', cell: Text.new),
                ],
              ),
              Focus(focusNode: afterTable, child: const Text('After table')),
            ],
          ),
        ),
      );

      await tester.sendKeyEvent(LogicalKeyboardKey.tab);
      if (selectable) await tester.sendKeyEvent(LogicalKeyboardKey.tab);
      await tester.pumpAndSettle();

      if (selectable) {
        final Finder rowRing = find.ancestor(
          of: find.text('First'),
          matching: find.byType(FocusIndicator),
        );
        expect(tester.widget<FocusIndicator>(rowRing).isFocused, isTrue);
      } else {
        expect(afterTable.hasPrimaryFocus, isTrue);
      }
    });
  }

  for (final JustThemePreset preset in JustThemePreset.values) {
    for (final Brightness brightness in Brightness.values) {
      final JustThemeData theme = JustThemeData.inkAndPaper(
        brightness: brightness,
        preset: preset,
      );
      final JustColorScheme colors = theme.colors;

      testWidgets(
        'pill text stays legible on selection ($preset $brightness)',
        (WidgetTester tester) async {
          await tester.pumpWidget(
            _host(
              theme,
              const JustTabs.pill(
                showContent: false,
                tabs: <JustTab>[
                  JustTab(label: 'First', content: SizedBox.shrink()),
                  JustTab(label: 'Second', content: SizedBox.shrink()),
                ],
              ),
            ),
          );
          await tester.pumpAndSettle();
          expect(
            _decorations(tester, JustTabIndicator).single.color,
            colors.inverse,
          );
          expect(
            tester.widget<Text>(find.text('First').last).style?.color,
            colors.onInverse,
          );
          expect(
            tester.widget<Text>(find.text('Second').last).style?.color,
            colors.textSecondary,
          );

          await tester.tap(find.text('Second').last);
          await tester.pump();
          expect(
            _decorations(tester, JustTabIndicator).single.color,
            colors.inverse,
          );
          expect(
            tester.widget<Text>(find.text('Second').last).style?.color,
            colors.onInverse,
          );
          await tester.pumpAndSettle();
        },
      );

      testWidgets(
        'selected controls and sidebar use ink roles ($preset $brightness)',
        (WidgetTester tester) async {
          await tester.pumpWidget(
            _host(
              theme,
              Row(
                children: <Widget>[
                  const JustSidebar(
                    autoCollapse: false,
                    items: <JustSidebarItem>[
                      JustSidebarItem(label: 'Active', icon: SizedBox.shrink()),
                    ],
                  ),
                  JustToggle(
                    selected: true,
                    onPressed: () {},
                    child: const Text('Toggle'),
                  ),
                ],
              ),
            ),
          );
          expect(tester.takeException(), isNull);
          final BoxDecoration toggle = _decorations(tester, JustToggle).single;
          expect(toggle.color, colors.inverse);
          expect(toggle.boxShadow, isNull);
          final BoxDecoration selectedRow = _decorations(tester, JustSidebar)
              .firstWhere(
                (BoxDecoration decoration) =>
                    decoration.color == colors.hoverFill &&
                    decoration.border is Border &&
                    (decoration.border! as Border).left.color == colors.inverse,
              );
          expect(
            (selectedRow.border! as Border).left.width,
            theme.presetTokens.emphasizedBorderWidth,
          );
          expect(
            (selectedRow.borderRadius! as BorderRadius).topLeft,
            Radius.zero,
          );
          expect(
            (selectedRow.borderRadius! as BorderRadius).bottomLeft,
            Radius.zero,
          );
          expect(
            tester.widget<Text>(find.text('Active')).style?.fontWeight,
            FontWeight.w600,
          );
        },
      );

      testWidgets(
        'card and progress have distinct boundaries ($preset $brightness)',
        (WidgetTester tester) async {
          await tester.pumpWidget(
            _host(
              theme,
              const SizedBox(
                width: 200.0,
                child: Column(
                  children: <Widget>[
                    JustCard(child: Text('Card')),
                    JustProgress(value: 0.5),
                  ],
                ),
              ),
            ),
          );
          await tester.pumpAndSettle();
          final Border cardBorder =
              _decorations(tester, JustCard).single.border! as Border;
          expect(
            cardBorder.top.color,
            theme.presetTokens.resolveContainerBorderColor(colors),
          );
          expect(cardBorder.top.width, theme.presetTokens.containerBorderWidth);
          final Iterable<BoxDecoration> progress = _decorations(
            tester,
            JustProgress,
          );
          final BoxDecoration track = progress.singleWhere(
            (BoxDecoration decoration) => decoration.color == colors.sunken,
          );
          expect((track.border! as Border).top.width, 1.0);
          expect(
            progress.any(
              (BoxDecoration decoration) => decoration.color == colors.inverse,
            ),
            isTrue,
          );
        },
      );
    }
  }
}
