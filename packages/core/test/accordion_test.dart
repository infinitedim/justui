import 'dart:ui' show Tristate;

import 'package:flutter/semantics.dart' show SemanticsData, SemanticsNode;
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:just_ui_core/just_ui_core.dart';
import 'package:just_ui_core/src/components/accordion/just_accordion.dart';
import 'package:material_ui/material_ui.dart' show MaterialApp, Scaffold;

Widget _wrapAccordion(Widget child, {bool disableAnimations = false}) {
  return MaterialApp(
    home: JustThemeProvider(
      lightTheme: .light,
      darkTheme: .dark,
      child: MediaQuery(
        data: MediaQueryData(disableAnimations: disableAnimations),
        child: Scaffold(body: child),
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

  group('JustAccordion regression tests', () {
    testWidgets(
      'collapsed body excludes focus and semantics and emits single expanded flag',
      (WidgetTester tester) async {
        final SemanticsHandle handle = tester.ensureSemantics();
        await tester.pumpWidget(
          _wrapAccordion(
            const JustAccordion(
              items: <JustAccordionItem>[
                JustAccordionItem(
                  title: 'Section A',
                  content: Text('Hidden body'),
                ),
              ],
            ),
          ),
        );
        await tester.pumpAndSettle();

        final ExcludeFocus excludeFocus = tester.widget<ExcludeFocus>(
          find
              .ancestor(
                of: find.text('Hidden body'),
                matching: find.byType(ExcludeFocus),
              )
              .first,
        );
        expect(excludeFocus.excluding, isTrue);

        final ExcludeSemantics excludeSem = tester.widget<ExcludeSemantics>(
          find
              .ancestor(
                of: find.text('Hidden body'),
                matching: find.byType(ExcludeSemantics),
              )
              .first,
        );
        expect(excludeSem.excluding, isTrue);

        final List<SemanticsData> nodes = _collectSemantics(
          tester.getSemantics(find.byType(JustAccordion)),
        );
        final List<SemanticsData> expandedNodes = nodes
            .where(
              (SemanticsData d) =>
                  d.flagsCollection.isExpanded != Tristate.none,
            )
            .toList();
        expect(expandedNodes, hasLength(1));
        expect(
          expandedNodes.single.flagsCollection.isExpanded,
          Tristate.isFalse,
        );
        handle.dispose();
      },
    );

    testWidgets(
      'switching allowMultiple from true to false collapses extra expanded items',
      (WidgetTester tester) async {
        bool allowMultiple = true;
        late StateSetter rebuild;

        await tester.pumpWidget(
          _wrapAccordion(
            StatefulBuilder(
              builder: (BuildContext context, StateSetter setState) {
                rebuild = setState;
                return JustAccordion(
                  allowMultiple: allowMultiple,
                  initialExpanded: const <int>{0, 1},
                  items: const <JustAccordionItem>[
                    JustAccordionItem(title: 'One', content: Text('Body 1')),
                    JustAccordionItem(title: 'Two', content: Text('Body 2')),
                  ],
                );
              },
            ),
          ),
        );
        await tester.pumpAndSettle();

        final List<SizeTransition> before = tester
            .widgetList<SizeTransition>(find.byType(SizeTransition))
            .toList();
        expect(before[0].sizeFactor.value, equals(1.0));
        expect(before[1].sizeFactor.value, equals(1.0));

        rebuild(() => allowMultiple = false);
        await tester.pumpAndSettle();

        final List<SizeTransition> after = tester
            .widgetList<SizeTransition>(find.byType(SizeTransition))
            .toList();
        expect(after[0].sizeFactor.value, equals(1.0));
        expect(after[1].sizeFactor.value, equals(0.0));
      },
    );

    testWidgets(
      'updating disableAnimations snaps accordion expansion without animating',
      (WidgetTester tester) async {
        bool disableAnimations = false;
        late StateSetter rebuild;

        await tester.pumpWidget(
          MaterialApp(
            home: JustThemeProvider(
              lightTheme: .light,
              child: StatefulBuilder(
                builder: (BuildContext context, StateSetter setState) {
                  rebuild = setState;
                  return MediaQuery(
                    data: MediaQueryData(disableAnimations: disableAnimations),
                    child: const Scaffold(
                      body: JustAccordion(
                        items: <JustAccordionItem>[
                          JustAccordionItem(
                            title: 'Motion',
                            content: Text('Body'),
                          ),
                        ],
                      ),
                    ),
                  );
                },
              ),
            ),
          ),
        );
        await tester.pumpAndSettle();

        rebuild(() => disableAnimations = true);
        await tester.pump();

        await tester.tap(find.text('Motion'));
        await tester.pump();
        expect(
          tester
              .widget<SizeTransition>(find.byType(SizeTransition))
              .sizeFactor
              .value,
          equals(1.0),
        );
      },
    );
  });
}
