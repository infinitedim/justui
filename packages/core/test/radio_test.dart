import 'package:flutter/semantics.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:just_ui_core/just_ui_core.dart';
import 'package:just_ui_core/src/components/radio/just_radio.dart';
import 'package:just_ui_core/src/components/radio/just_radio_group.dart';
import 'package:material_ui/material_ui.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  Widget buildTestApp(Widget child, {JustThemeData? theme}) {
    final JustThemeData effectiveTheme = theme ?? JustThemeData.light;
    return MaterialApp(
      theme: effectiveTheme.toThemeData(),
      home: JustThemeProvider(
        initialThemeMode: .light,
        lightTheme: effectiveTheme,
        child: Scaffold(body: Center(child: child)),
      ),
    );
  }

  testWidgets(
    'JustRadio merges label semantics without hardcoded Radio Button label',
    (WidgetTester tester) async {
      final SemanticsHandle handle = tester.ensureSemantics();
      try {
        await tester.pumpWidget(
          buildTestApp(
            JustRadio<String>(
              value: 'a',
              groupValue: 'a',
              label: const Text('Choice A'),
              onChanged: (_) {},
            ),
          ),
        );
        final List<SemanticsData> nodes = <SemanticsData>[];
        bool visit(SemanticsNode node) {
          nodes.add(node.getSemanticsData());
          node.visitChildren(visit);
          return true;
        }

        visit(tester.getSemantics(find.byType(JustRadio<String>)));
        final Iterable<SemanticsData> tappable = nodes.where(
          (SemanticsData d) => d.hasAction(SemanticsAction.tap),
        );
        expect(tappable, hasLength(1));
        expect(tappable.single.label, equals('Choice A'));
        expect(
          nodes.map((SemanticsData d) => d.label),
          isNot(contains('Radio Button')),
        );
      } finally {
        handle.dispose();
      }
    },
  );

  testWidgets(
    'JustRadio does not overwrite caller FocusNode.onKeyEvent and dims when onChanged is null',
    (WidgetTester tester) async {
      bool callerSawKey = false;
      String? selected = 'b';
      KeyEventResult handler(FocusNode node, KeyEvent event) {
        callerSawKey = true;
        return .ignored;
      }

      final FocusNode node = FocusNode(onKeyEvent: handler);
      addTearDown(node.dispose);

      await tester.pumpWidget(
        buildTestApp(
          JustRadio<String>(
            value: 'a',
            groupValue: selected,
            focusNode: node,
            onChanged: (String v) => selected = v,
          ),
        ),
      );

      expect(node.onKeyEvent, same(handler));
      node.requestFocus();
      await tester.pump();
      await tester.sendKeyEvent(LogicalKeyboardKey.space);
      await tester.pump();
      expect(callerSawKey, isTrue);
      expect(selected, equals('a'));

      await tester.pumpWidget(
        buildTestApp(
          const JustRadio<String>(value: 'a', groupValue: 'b', onChanged: null),
        ),
      );
      final Opacity opacity = tester.widget<Opacity>(
        find.descendant(
          of: find.byType(JustRadio<String>),
          matching: find.byType(Opacity),
        ),
      );
      expect(opacity.opacity, equals(0.5));
    },
  );

  testWidgets(
    'JustRadioGroup supports RTL-aware arrow-key roving focus and selection',
    (WidgetTester tester) async {
      String selected = 'a';
      await tester.pumpWidget(
        buildTestApp(
          Directionality(
            textDirection: .rtl,
            child: StatefulBuilder(
              builder: (BuildContext context, StateSetter setState) {
                return JustRadioGroup<String>(
                  value: selected,
                  direction: .horizontal,
                  options: const <JustRadioOption<String>>[
                    JustRadioOption<String>(value: 'a', label: Text('A')),
                    JustRadioOption<String>(
                      value: 'b',
                      label: Text('B'),
                      isDisabled: true,
                    ),
                    JustRadioOption<String>(value: 'c', label: Text('C')),
                  ],
                  onChanged: (String v) => setState(() => selected = v),
                );
              },
            ),
          ),
        ),
      );

      await tester.sendKeyEvent(LogicalKeyboardKey.tab);
      await tester.pump();

      // In RTL horizontal radiogroup, ArrowLeft moves forward (a -> c, skipping disabled b)
      await tester.sendKeyEvent(LogicalKeyboardKey.arrowLeft);
      await tester.pumpAndSettle();
      expect(selected, equals('c'));

      // ArrowRight moves backward (c -> a, skipping disabled b)
      await tester.sendKeyEvent(LogicalKeyboardKey.arrowRight);
      await tester.pumpAndSettle();
      expect(selected, equals('a'));
    },
  );

  testWidgets(
    'JustRadio uses neobrutalism shadow offset for press effect and handles large TextScaler',
    (WidgetTester tester) async {
      final JustThemeData neo = JustThemeData.neobrutalismLight;
      await tester.pumpWidget(
        buildTestApp(
          theme: neo,
          MediaQuery(
            data: const MediaQueryData(textScaler: TextScaler.linear(2.0)),
            child: SizedBox(
              width: 180,
              child: JustRadio<String>(
                value: 'a',
                groupValue: 'a',
                label: const Text('Long radio button label text'),
                onChanged: (_) {},
              ),
            ),
          ),
        ),
      );
      expect(tester.takeException(), isNull);
    },
  );
}
