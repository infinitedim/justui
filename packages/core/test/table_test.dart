import 'dart:ui' show CheckedState;

import 'package:flutter/semantics.dart' show SemanticsData, SemanticsNode;
import 'package:flutter/services.dart' show LogicalKeyboardKey;
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:just_ui_core/just_ui_core.dart';
import 'package:just_ui_core/src/components/shared/_shared_focus_indicator.dart';
import 'package:just_ui_core/src/components/table/just_table.dart';
import 'package:material_ui/material_ui.dart' show Icons, MaterialApp, Scaffold;

Widget _wrapTable(
  Widget child, {
  JustThemeData? theme,
  TextDirection textDirection = .ltr,
  double textScale = 1.0,
}) {
  return MaterialApp(
    home: JustThemeProvider(
      lightTheme: theme ?? .light,
      darkTheme: theme ?? .dark,
      child: Directionality(
        textDirection: textDirection,
        child: MediaQuery(
          data: MediaQueryData(textScaler: .linear(textScale)),
          child: Scaffold(body: child),
        ),
      ),
    ),
  );
}

List<SemanticsData> _collectSemantics(SemanticsNode root) {
  final List<SemanticsData> out = <SemanticsData>[root.getSemanticsData()];
  root.visitChildren((SemanticsNode child) {
    out.addAll(_collectSemantics(child));
    return true;
  });
  return out;
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  group('JustTable regression tests', () {
    testWidgets(
      'stickyHeader true virtualizes rows inside bounded height viewport',
      (WidgetTester tester) async {
        final Set<int> builtIndices = <int>{};
        final List<int> rows = List<int>.generate(200, (int i) => i);

        await tester.pumpWidget(
          _wrapTable(
            SizedBox(
              width: 500.0,
              height: 300.0,
              child: JustTable<int>(
                stickyHeader: true,
                rows: rows,
                columns: <JustTableColumn<int>>[
                  JustTableColumn<int>(
                    header: 'Item',
                    cell: (int value) {
                      builtIndices.add(value);
                      return Text('Row $value');
                    },
                  ),
                ],
              ),
            ),
          ),
        );
        await tester.pumpAndSettle();

        expect(builtIndices.length, lessThan(40));
        final ListView listView = tester.widget<ListView>(
          find.byType(ListView),
        );
        expect(listView.shrinkWrap, isFalse);
      },
    );

    testWidgets(
      'sortable headers are focusable with FocusIndicator and sort semantics',
      (WidgetTester tester) async {
        final SemanticsHandle handle = tester.ensureSemantics();
        int? sorted;
        await tester.pumpWidget(
          _wrapTable(
            SizedBox(
              width: 500.0,
              height: 300.0,
              child: JustTable<String>(
                sortColumnIndex: 0,
                sortAscending: false,
                onSort: (int idx) => sorted = idx,
                rows: const <String>['Alpha'],
                columns: const <JustTableColumn<String>>[
                  JustTableColumn<String>(
                    header: 'Name',
                    sortable: true,
                    cell: Text.new,
                  ),
                ],
              ),
            ),
          ),
        );
        await tester.pumpAndSettle();

        final SemanticsNode nameNode = tester.getSemantics(find.text('Name'));
        expect(nameNode.label, contains('Name'));
        expect(nameNode.label, contains('descending'));
        expect(nameNode.flagsCollection.isButton, isTrue);

        await tester.sendKeyEvent(LogicalKeyboardKey.tab);
        await tester.pumpAndSettle();
        final FocusIndicator ring = tester.widget<FocusIndicator>(
          find
              .ancestor(
                of: find.text('Name'),
                matching: find.byType(FocusIndicator),
              )
              .first,
        );
        expect(ring.isFocused, isTrue);

        await tester.sendKeyEvent(LogicalKeyboardKey.enter);
        await tester.pumpAndSettle();
        expect(sorted, equals(0));
        handle.dispose();
      },
    );

    testWidgets(
      'checkbox exposes Select all, mixed state, >=24 hit area, no duplicate row Tab stop, and unclipped check icon',
      (WidgetTester tester) async {
        final SemanticsHandle handle = tester.ensureSemantics();
        final FocusNode after = FocusNode();
        addTearDown(after.dispose);

        await tester.pumpWidget(
          _wrapTable(
            theme: .neobrutalismLight,
            Column(
              children: <Widget>[
                SizedBox(
                  width: 500.0,
                  height: 300.0,
                  child: JustTable<String>(
                    selectable: true,
                    selectedRows: const <int>{0},
                    onSelectionChanged: (_) {},
                    rows: const <String>['One', 'Two'],
                    columns: const <JustTableColumn<String>>[
                      JustTableColumn<String>(header: 'Name', cell: Text.new),
                    ],
                  ),
                ),
                Focus(focusNode: after, child: const Text('After')),
              ],
            ),
          ),
        );
        await tester.pumpAndSettle();

        final List<SemanticsData> semNodes = _collectSemantics(
          tester.getSemantics(find.byType(JustTable<String>)),
        );
        final SemanticsData selectAll = semNodes.firstWhere(
          (SemanticsData d) => d.label == 'Select all',
        );
        expect(selectAll.flagsCollection.isChecked, equals(CheckedState.mixed));

        final Finder headerCheckbox = find.bySemanticsLabel('Select all');
        final Size headerHit = tester.getSize(headerCheckbox);
        expect(headerHit.width, greaterThanOrEqualTo(24.0));
        expect(headerHit.height, greaterThanOrEqualTo(24.0));

        // Verify check icon fits inside checkbox inner area (boxSize - 2 * 2.5).
        final Finder checkIconFinder = find.byIcon(Icons.check);
        expect(checkIconFinder, findsOneWidget);
        final double iconSize = tester.widget<Icon>(checkIconFinder).size!;
        final Container checkBox = tester.widget<Container>(
          find
              .ancestor(
                of: checkIconFinder,
                matching: find.byWidgetPredicate(
                  (Widget w) =>
                      w is Container &&
                      w.decoration is BoxDecoration &&
                      (w.decoration! as BoxDecoration).border != null,
                ),
              )
              .first,
        );
        final double boxWidth = checkBox.constraints!.minWidth;
        final double borderWidth =
            ((checkBox.decoration! as BoxDecoration).border! as Border)
                .top
                .width;
        expect(boxWidth - 2 * borderWidth, greaterThanOrEqualTo(iconSize));

        // Tab stops: Select all -> Row 1 -> Row 2 -> After (3 stops before After).
        await tester.sendKeyEvent(LogicalKeyboardKey.tab);
        await tester.sendKeyEvent(LogicalKeyboardKey.tab);
        await tester.sendKeyEvent(LogicalKeyboardKey.tab);
        await tester.sendKeyEvent(LogicalKeyboardKey.tab);
        await tester.pumpAndSettle();
        expect(after.hasPrimaryFocus, isTrue);
        handle.dispose();
      },
    );

    testWidgets(
      'resets internal selection when selectedRows changes from non-null to null',
      (WidgetTester tester) async {
        Set<int>? controlled = const <int>{0};
        late StateSetter rebuild;

        await tester.pumpWidget(
          _wrapTable(
            StatefulBuilder(
              builder: (BuildContext context, StateSetter setState) {
                rebuild = setState;
                return SizedBox(
                  width: 500.0,
                  height: 300.0,
                  child: JustTable<String>(
                    selectable: true,
                    selectedRows: controlled,
                    onSelectionChanged: (_) {},
                    rows: const <String>['One', 'Two'],
                    columns: const <JustTableColumn<String>>[
                      JustTableColumn<String>(header: 'Name', cell: Text.new),
                    ],
                  ),
                );
              },
            ),
          ),
        );
        await tester.pumpAndSettle();
        expect(find.byIcon(Icons.check), findsOneWidget);

        rebuild(() => controlled = null);
        await tester.pumpAndSettle();
        expect(find.byIcon(Icons.check), findsNothing);
      },
    );

    testWidgets(
      'fills wider parent, scales row height at 2x textScale, uses neobrutalism divider width, and mirrors selected bar in RTL',
      (WidgetTester tester) async {
        final JustThemeData neo = .neobrutalismLight;
        await tester.pumpWidget(
          _wrapTable(
            theme: neo,
            textDirection: .rtl,
            textScale: 2.0,
            SizedBox(
              width: 700.0,
              height: 400.0,
              child: JustTable<String>(
                selectable: true,
                selectedRows: const <int>{0},
                onSelectionChanged: (_) {},
                rows: const <String>['Alpha'],
                columns: const <JustTableColumn<String>>[
                  JustTableColumn<String>(header: 'Name', cell: Text.new),
                ],
              ),
            ),
          ),
        );
        await tester.pumpAndSettle();
        expect(tester.takeException(), isNull);

        // Table content fills the wider 700px parent (minus outer borders).
        final double expectedInnerWidth =
            700.0 - 2 * neo.presetTokens.borderWidth;
        final Finder contentBox = find
            .descendant(
              of: find.byType(SingleChildScrollView),
              matching: find.byType(SizedBox),
            )
            .first;
        expect(
          tester.getSize(contentBox).width,
          closeTo(expectedInnerWidth, 1.0),
        );

        // Divider uses presetTokens.resolveSeparatorThickness (2.0 in neobrutalism).
        final Finder divider = find.descendant(
          of: find.byType(JustTable<String>),
          matching: find.byWidgetPredicate(
            (Widget w) =>
                w is Container &&
                w.color == neo.colors.borderSubtle &&
                w.constraints?.maxHeight != null,
          ),
        );
        expect(tester.getSize(divider.first).height, equals(2.0));

        // Selected row indicator bar is on the right edge in RTL.
        final Container selectedRow = tester.widget<Container>(
          find
              .descendant(
                of: find.byType(ListView),
                matching: find.byWidgetPredicate(
                  (Widget w) =>
                      w is Container &&
                      w.decoration is BoxDecoration &&
                      (w.decoration! as BoxDecoration).border is Border &&
                      ((w.decoration! as BoxDecoration).border! as Border)
                              .right
                              .width ==
                          neo.presetTokens.emphasizedBorderWidth,
                ),
              )
              .first,
        );
        final Border rowBorder =
            (selectedRow.decoration! as BoxDecoration).border! as Border;
        expect(rowBorder.left.width, equals(0.0));
        expect(
          rowBorder.right.width,
          equals(neo.presetTokens.emphasizedBorderWidth),
        );

        // Row height scales with TextScaler (52 * 2 = 104).
        expect(
          tester.getSize(find.byWidget(selectedRow)).height,
          equals(104.0),
        );
      },
    );
  });
}
