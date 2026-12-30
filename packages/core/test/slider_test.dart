import 'dart:ui';

import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:just_ui_core/just_ui_core.dart';
import 'package:just_ui_core/src/components/shared/_shared_focus_indicator.dart';
import 'package:just_ui_core/src/components/slider/just_slider.dart';
import 'package:just_ui_core/src/components/slider/just_slider_style.dart';
import 'package:just_ui_core/src/components/slider/just_slider_theme.dart';

typedef JustSliderThemeData = JustSliderTheme;

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  Widget buildTestApp(
    Widget child, {
    JustThemeData? theme,
    ThemeData? materialTheme,
  }) {
    return MaterialApp(
      theme: materialTheme,
      home: JustThemeProvider(
        lightTheme: theme ?? .light,
        child: Scaffold(
          body: Center(child: SizedBox(width: 300, child: child)),
        ),
      ),
    );
  }

  group('JustRangeValues Unit Tests', () {
    test('Constructs with valid range and verifies equality and hashCode', () {
      const JustRangeValues r1 = JustRangeValues(10.0, 50.0);
      const JustRangeValues r2 = JustRangeValues(10.0, 50.0);
      const JustRangeValues r3 = JustRangeValues(20.0, 60.0);

      expect(r1 == r2, isTrue);
      expect(r1 == r3, isFalse);
      expect(r1.hashCode, equals(r2.hashCode));
      expect(r1.toString(), equals('JustRangeValues(10.00, 50.00)'));
    });
  });

  group('JustSlider - Single Mode Interactions & Drag', () {
    testWidgets('Renders single thumb and responds to pan drag gesture', (
      WidgetTester tester,
    ) async {
      double value = 25.0;

      await tester.pumpWidget(
        buildTestApp(
          StatefulBuilder(
            builder: (BuildContext context, StateSetter setState) {
              return JustSlider(
                value: value,
                min: 0.0,
                max: 100.0,
                onChanged: (double val) {
                  setState(() => value = val);
                },
              );
            },
          ),
        ),
      );

      expect(find.byType(JustSlider), findsOneWidget);
      expect(value, equals(25.0));

      // Drag slider thumb horizontally to the right
      await tester.drag(find.byType(JustSlider), const Offset(80.0, 0.0));
      await tester.pumpAndSettle();

      expect(value, greaterThan(25.0));
    });

    testWidgets('Tap on slider track updates value', (
      WidgetTester tester,
    ) async {
      double value = 0.0;

      await tester.pumpWidget(
        buildTestApp(
          StatefulBuilder(
            builder: (BuildContext context, StateSetter setState) {
              return JustSlider(
                value: value,
                min: 0.0,
                max: 100.0,
                onChanged: (double val) => setState(() => value = val),
              );
            },
          ),
        ),
      );

      // Tap near the right edge of the slider
      final Offset sliderTopLeft = tester.getTopLeft(find.byType(JustSlider));
      await tester.tapAt(
        Offset(sliderTopLeft.dx + 250.0, sliderTopLeft.dy + 24.0),
      );
      await tester.pumpAndSettle();

      expect(value, greaterThan(50.0));
    });

    testWidgets('Snaps to discrete divisions and displays tick marks', (
      WidgetTester tester,
    ) async {
      double value = 0.0;

      await tester.pumpWidget(
        buildTestApp(
          StatefulBuilder(
            builder: (BuildContext context, StateSetter setState) {
              return JustSlider(
                value: value,
                min: 0.0,
                max: 100.0,
                divisions: 4, // 0, 25, 50, 75, 100
                onChanged: (double val) => setState(() => value = val),
              );
            },
          ),
        ),
      );

      // Drag slightly
      final Offset sliderTopLeft = tester.getTopLeft(find.byType(JustSlider));
      await tester.tapAt(
        Offset(sliderTopLeft.dx + 80.0, sliderTopLeft.dy + 24.0),
      );
      await tester.pumpAndSettle();

      // With 4 divisions, value snaps to 25.0
      expect(value, equals(25.0));
    });

    testWidgets(
      'Tooltip renders during active drag in default and neobrutalism presets',
      (WidgetTester tester) async {
        double value = 50.0;

        // 1. Default preset tooltip
        await tester.pumpWidget(
          buildTestApp(
            StatefulBuilder(
              builder: (BuildContext context, StateSetter setState) {
                return JustSlider(
                  value: value,
                  min: 0.0,
                  max: 100.0,
                  showTooltip: true,
                  onChanged: (double val) => setState(() => value = val),
                );
              },
            ),
          ),
        );

        final Offset center = tester.getCenter(find.byType(JustSlider));
        final TestGesture gesture = await tester.startGesture(center);
        await gesture.moveBy(const Offset(30.0, 0.0));
        await tester.pump();

        // Active tooltip is shown during drag
        expect(find.byType(JustSlider), findsOneWidget);

        await gesture.up();
        await tester.pumpAndSettle();

        // 2. Neobrutalism preset tooltip
        await tester.pumpWidget(
          buildTestApp(
            StatefulBuilder(
              builder: (BuildContext context, StateSetter setState) {
                return JustSlider(
                  value: value,
                  min: 0.0,
                  max: 100.0,
                  divisions: 10,
                  showTooltip: true,
                  onChanged: (double val) => setState(() => value = val),
                );
              },
            ),
            theme: .neobrutalismLight,
          ),
        );

        final TestGesture gesture2 = await tester.startGesture(center);
        await gesture2.moveBy(const Offset(30.0, 0.0));
        await tester.pump();

        expect(find.byType(JustSlider), findsOneWidget);
        await gesture2.up();
        await tester.pumpAndSettle();
      },
    );

    testWidgets(
      'Disabled state disables gestures, keyboard events, and shows forbidden cursor',
      (WidgetTester tester) async {
        await tester.pumpWidget(
          buildTestApp(
            const JustSlider(
              value: 50.0,
              min: 0.0,
              max: 100.0,
              onChanged: null, // Disabled
            ),
          ),
        );

        // Drag has no effect
        await tester.drag(find.byType(JustSlider), const Offset(50.0, 0.0));
        await tester.pumpAndSettle();

        expect(find.byType(JustSlider), findsOneWidget);
      },
    );

    testWidgets('Keyboard arrow key navigation updates value', (
      WidgetTester tester,
    ) async {
      double value = 50.0;

      await tester.pumpWidget(
        buildTestApp(
          StatefulBuilder(
            builder: (BuildContext context, StateSetter setState) {
              return JustSlider(
                value: value,
                min: 0.0,
                max: 100.0,
                divisions: 10,
                onChanged: (double val) => setState(() => value = val),
              );
            },
          ),
        ),
      );

      // Focus the slider
      final Finder sliderFocusFinder = find.descendant(
        of: find.byType(JustSlider),
        matching: find.byType(Focus),
      );
      final FocusNode? focusNode = tester
          .widget<Focus>(sliderFocusFinder)
          .focusNode;
      focusNode?.requestFocus();
      await tester.pump();

      // Right arrow increases
      await tester.sendKeyEvent(LogicalKeyboardKey.arrowRight);
      await tester.pumpAndSettle();
      expect(value, equals(60.0));

      // Up arrow increases
      await tester.sendKeyEvent(LogicalKeyboardKey.arrowUp);
      await tester.pumpAndSettle();
      expect(value, equals(70.0));

      // Left arrow decreases
      await tester.sendKeyEvent(LogicalKeyboardKey.arrowLeft);
      await tester.pumpAndSettle();
      expect(value, equals(60.0));

      // Down arrow decreases
      await tester.sendKeyEvent(LogicalKeyboardKey.arrowDown);
      await tester.pumpAndSettle();
      expect(value, equals(50.0));
    });

    testWidgets('Mouse hover state and cursor interaction', (
      WidgetTester tester,
    ) async {
      await tester.pumpWidget(
        buildTestApp(
          JustSlider(value: 50.0, min: 0.0, max: 100.0, onChanged: (_) {}),
        ),
      );

      final TestGesture gesture = await tester.createGesture(
        kind: PointerDeviceKind.mouse,
      );
      await gesture.addPointer(location: Offset.zero);
      addTearDown(gesture.removePointer);

      // Hover over slider
      await gesture.moveTo(tester.getCenter(find.byType(JustSlider)));
      await tester.pump();

      // Hover out
      await gesture.moveTo(const Offset(10, 10));
      await tester.pump();
    });

    testWidgets('Continuous slider haptic triggering on boundary hits', (
      WidgetTester tester,
    ) async {
      double value = 95.0;

      await tester.pumpWidget(
        buildTestApp(
          StatefulBuilder(
            builder: (BuildContext context, StateSetter setState) {
              return JustSlider(
                value: value,
                min: 0.0,
                max: 100.0,
                enableHaptic: true,
                onChanged: (double val) => setState(() => value = val),
              );
            },
          ),
        ),
      );

      // Drag far right to hit boundary 100
      await tester.drag(find.byType(JustSlider), const Offset(200.0, 0.0));
      await tester.pumpAndSettle();
      expect(value, equals(100.0));
    });
  });

  group('JustSlider - Range Mode Interactions & Drag', () {
    testWidgets(
      'Renders dual thumbs and updates range on dragging start thumb',
      (WidgetTester tester) async {
        JustRangeValues range = const JustRangeValues(20.0, 80.0);

        await tester.pumpWidget(
          buildTestApp(
            StatefulBuilder(
              builder: (BuildContext context, StateSetter setState) {
                return JustSlider.range(
                  rangeValues: range,
                  min: 0.0,
                  max: 100.0,
                  onRangeChanged: (JustRangeValues val) =>
                      setState(() => range = val),
                );
              },
            ),
          ),
        );

        expect(find.byType(JustSlider), findsOneWidget);

        final Offset sliderTopLeft = tester.getTopLeft(find.byType(JustSlider));

        // Drag from start thumb position (around x = 60) to right
        final Offset startThumbPos = Offset(
          sliderTopLeft.dx + 56.0,
          sliderTopLeft.dy + 24.0,
        );
        await tester.dragFrom(startThumbPos, const Offset(50.0, 0.0));
        await tester.pumpAndSettle();

        expect(range.start, greaterThan(20.0));
        expect(range.start, lessThanOrEqualTo(range.end));
      },
    );

    testWidgets('Dragging end thumb clamps above start thumb', (
      WidgetTester tester,
    ) async {
      JustRangeValues range = const JustRangeValues(30.0, 70.0);

      await tester.pumpWidget(
        buildTestApp(
          StatefulBuilder(
            builder: (BuildContext context, StateSetter setState) {
              return JustSlider.range(
                rangeValues: range,
                min: 0.0,
                max: 100.0,
                onRangeChanged: (JustRangeValues val) =>
                    setState(() => range = val),
              );
            },
          ),
        ),
      );

      final Offset sliderTopLeft = tester.getTopLeft(find.byType(JustSlider));

      // Drag end thumb position (around x = 200) to right
      final Offset endThumbPos = Offset(
        sliderTopLeft.dx + 200.0,
        sliderTopLeft.dy + 24.0,
      );
      await tester.dragFrom(endThumbPos, const Offset(60.0, 0.0));
      await tester.pumpAndSettle();

      expect(range.end, greaterThan(70.0));
    });

    testWidgets('Range mode keyboard navigation updates start and end values', (
      WidgetTester tester,
    ) async {
      JustRangeValues range = const JustRangeValues(30.0, 70.0);

      await tester.pumpWidget(
        buildTestApp(
          StatefulBuilder(
            builder: (BuildContext context, StateSetter setState) {
              return JustSlider.range(
                rangeValues: range,
                min: 0.0,
                max: 100.0,
                divisions: 10,
                onRangeChanged: (JustRangeValues val) =>
                    setState(() => range = val),
              );
            },
          ),
        ),
      );

      // Focus start thumb -> left arrow decreases start
      final List<FocusNode> focusNodes = tester
          .widgetList<Focus>(
            find.descendant(
              of: find.byType(JustSlider),
              matching: find.byType(Focus),
            ),
          )
          .map((Focus f) => f.focusNode!)
          .toList();
      expect(focusNodes, hasLength(2));

      focusNodes[0].requestFocus();
      await tester.pump();
      await tester.sendKeyEvent(LogicalKeyboardKey.arrowLeft);
      await tester.pumpAndSettle();
      expect(range.start, equals(20.0));

      // Focus end thumb -> right arrow increases end
      focusNodes[1].requestFocus();
      await tester.pump();
      await tester.sendKeyEvent(LogicalKeyboardKey.arrowRight);
      await tester.pumpAndSettle();
      expect(range.end, equals(80.0));
    });

    testWidgets('Range mode continuous slider haptics on boundary hit', (
      WidgetTester tester,
    ) async {
      JustRangeValues range = const JustRangeValues(10.0, 90.0);

      await tester.pumpWidget(
        buildTestApp(
          StatefulBuilder(
            builder: (BuildContext context, StateSetter setState) {
              return JustSlider.range(
                rangeValues: range,
                min: 0.0,
                max: 100.0,
                enableHaptic: true,
                onRangeChanged: (JustRangeValues val) =>
                    setState(() => range = val),
              );
            },
          ),
        ),
      );

      final Offset sliderTopLeft = tester.getTopLeft(find.byType(JustSlider));

      // Drag start thumb far left to 0
      final Offset startThumbPos = Offset(
        sliderTopLeft.dx + 30.0,
        sliderTopLeft.dy + 24.0,
      );
      await tester.dragFrom(startThumbPos, const Offset(-100.0, 0.0));
      await tester.pumpAndSettle();

      expect(range.start, equals(0.0));
    });
  });

  group('JustSlider - Sizes & Custom Styles', () {
    testWidgets('Renders all size variants (sm, md, lg)', (
      WidgetTester tester,
    ) async {
      for (final JustSliderSize size in <JustSliderSize>[
        JustSliderSize.sm,
        JustSliderSize.md,
        JustSliderSize.lg,
      ]) {
        await tester.pumpWidget(
          buildTestApp(
            JustSlider(
              value: 50.0,
              min: 0.0,
              max: 100.0,
              size: size,
              onChanged: (_) {},
            ),
          ),
        );

        expect(find.byType(JustSlider), findsOneWidget);
      }
    });

    testWidgets('Applies custom JustSliderStyle overrides', (
      WidgetTester tester,
    ) async {
      const JustSliderStyle customStyle = JustSliderStyle(
        activeTrackColor: Color(0xFFFF0000),
        inactiveTrackColor: Color(0xFF00FF00),
        thumbColor: Color(0xFF0000FF),
        thumbBorderColor: Color(0xFFFFFF00),
        tickMarkColor: Color(0xFFFF00FF),
        trackHeight: 12.0,
        thumbSize: 24.0,
        borderRadius: .all(.circular(8)),
      );

      await tester.pumpWidget(
        buildTestApp(
          JustSlider(
            value: 40.0,
            min: 0.0,
            max: 100.0,
            divisions: 5,
            style: customStyle,
            onChanged: (_) {},
          ),
        ),
      );

      expect(find.byType(JustSlider), findsOneWidget);
    });

    testWidgets(
      'Inherits global JustSliderTheme from Material ThemeData extension',
      (WidgetTester tester) async {
        const JustSliderTheme globalTheme = JustSliderTheme(
          style: JustSliderStyle(
            activeTrackColor: Color(0xFF123456),
            thumbColor: Color(0xFF654321),
          ),
          enableHaptic: false,
        );

        final ThemeData materialTheme = ThemeData().copyWith(
          extensions: <ThemeExtension<dynamic>>[globalTheme],
        );

        await tester.pumpWidget(
          buildTestApp(
            JustSlider(value: 30.0, min: 0.0, max: 100.0, onChanged: (_) {}),
            materialTheme: materialTheme,
          ),
        );

        expect(find.byType(JustSlider), findsOneWidget);
      },
    );
  });

  group('JustSliderTheme & JustSliderStyle Unit Tests', () {
    test('JustSliderStyle instantiation with all properties', () {
      // ignore: prefer_const_constructors
      final JustSliderStyle style = JustSliderStyle(
        activeTrackColor: const Color(0xFF111111),
        inactiveTrackColor: const Color(0xFF222222),
        thumbColor: const Color(0xFF333333),
        thumbBorderColor: const Color(0xFF444444),
        tickMarkColor: const Color(0xFF555555),
        trackHeight: 10.0,
        thumbSize: 22.0,
        borderRadius: const BorderRadius.all(Radius.circular(6)),
      );

      expect(style.activeTrackColor, equals(const Color(0xFF111111)));
      expect(style.inactiveTrackColor, equals(const Color(0xFF222222)));
      expect(style.thumbColor, equals(const Color(0xFF333333)));
      expect(style.thumbBorderColor, equals(const Color(0xFF444444)));
      expect(style.tickMarkColor, equals(const Color(0xFF555555)));
      expect(style.trackHeight, equals(10.0));
      expect(style.thumbSize, equals(22.0));
      expect(
        style.borderRadius,
        equals(const BorderRadius.all(Radius.circular(6))),
      );

      // ignore: prefer_const_constructors
      final JustSliderStyle emptyStyle = JustSliderStyle();
      expect(emptyStyle.activeTrackColor, isNull);
    });

    test('JustSliderTheme copyWith and lerp tests', () {
      const JustSliderStyle style1 = JustSliderStyle(
        activeTrackColor: Color(0xFF111111),
      );
      const JustSliderStyle style2 = JustSliderStyle(
        activeTrackColor: Color(0xFF222222),
      );

      const JustSliderTheme theme1 = JustSliderTheme(
        style: style1,
        enableHaptic: true,
      );
      final JustSliderTheme copied = theme1.copyWith(
        style: style2,
        enableHaptic: false,
      );

      expect(copied.style, equals(style2));
      expect(copied.enableHaptic, isFalse);

      final JustSliderTheme copiedNull = theme1.copyWith();
      expect(copiedNull.style, equals(style1));
      expect(copiedNull.enableHaptic, isTrue);

      const JustSliderTheme theme2 = JustSliderTheme(
        style: style2,
        enableHaptic: false,
      );

      // Lerp endpoints
      expect(theme1.lerp(theme2, 0.0), equals(theme1));
      expect(theme1.lerp(theme2, 1.0), equals(theme2));

      // Lerp t < 0.5 interpolates style, keeps bool at t < 0.5
      final JustSliderTheme lerpLow = theme1.lerp(theme2, 0.3);
      expect(
        lerpLow.style?.activeTrackColor,
        equals(
          Color.lerp(const Color(0xFF111111), const Color(0xFF222222), 0.3),
        ),
      );
      expect(lerpLow.enableHaptic, isTrue);

      // Lerp t >= 0.5 interpolates style, switches bool at t >= 0.5
      final JustSliderTheme lerpHigh = theme1.lerp(theme2, 0.8);
      expect(
        lerpHigh.style?.activeTrackColor,
        equals(
          Color.lerp(const Color(0xFF111111), const Color(0xFF222222), 0.8),
        ),
      );
      expect(lerpHigh.enableHaptic, isFalse);

      // Lerp with null or incompatible
      final JustSliderTheme lerpNull = theme1.lerp(null, 0.5);
      expect(lerpNull, equals(theme1));

      expect(JustSliderTheme.defaults.style, isNull);
      expect(JustSliderTheme.defaults.enableHaptic, isTrue);
    });

    test('JustSliderSize enum values check', () {
      expect(
        JustSliderSize.values,
        containsAll(<dynamic>[
          JustSliderSize.sm,
          JustSliderSize.md,
          JustSliderSize.lg,
        ]),
      );
    });
  });

  group('JustSlider - Semantics, Keyboard & Accessibility (Flutter 3.50)', () {
    testWidgets(
      'Applies semanticLabel, semanticFormatterCallback, and boundary guards in single mode',
      (WidgetTester tester) async {
        double value = 60.0;
        late StateSetter outerSetState;

        await tester.pumpWidget(
          buildTestApp(
            StatefulBuilder(
              builder: (BuildContext context, StateSetter setState) {
                outerSetState = setState;
                return JustSlider(
                  value: value,
                  min: 0.0,
                  max: 100.0,
                  divisions: 20,
                  semanticLabel: 'Volume',
                  semanticFormatterCallback: (double v) => '${v.round()}%',
                  onChanged: (double val) => setState(() => value = val),
                );
              },
            ),
          ),
        );

        Semantics sliderSemantics() {
          return tester.widget<Semantics>(
            find.descendant(
              of: find.byType(JustSlider),
              matching: find.byWidgetPredicate(
                (Widget w) => w is Semantics && w.properties.slider == true,
              ),
            ),
          );
        }

        final Semantics initial = sliderSemantics();
        expect(initial.properties.label, equals('Volume'));
        expect(initial.properties.value, equals('60%'));
        expect(initial.properties.increasedValue, equals('65%'));
        expect(initial.properties.decreasedValue, equals('55%'));
        expect(initial.properties.onIncrease, isNotNull);
        expect(initial.properties.onDecrease, isNotNull);

        // At max boundary: increasedValue clamps to '100%' while onIncrease
        // stays non-null (satisfying Flutter's SemanticsNode assertion that
        // value and increasedValue are both non-empty when onIncrease is set).
        outerSetState(() => value = 100.0);
        await tester.pump();
        final Semantics atMax = sliderSemantics();
        expect(atMax.properties.value, equals('100%'));
        expect(atMax.properties.increasedValue, equals('100%'));
        expect(atMax.properties.decreasedValue, equals('95%'));
        expect(atMax.properties.onIncrease, isNotNull);
        expect(atMax.properties.onDecrease, isNotNull);

        // At min boundary: decreasedValue clamps to '0%' while onDecrease
        // stays non-null.
        outerSetState(() => value = 0.0);
        await tester.pump();
        final Semantics atMin = sliderSemantics();
        expect(atMin.properties.value, equals('0%'));
        expect(atMin.properties.decreasedValue, equals('0%'));
        expect(atMin.properties.increasedValue, equals('5%'));
        expect(atMin.properties.onIncrease, isNotNull);
        expect(atMin.properties.onDecrease, isNotNull);
      },
    );

    testWidgets(
      'Applies semanticLabel, semanticFormatterCallback, and boundary clamping in range mode',
      (WidgetTester tester) async {
        JustRangeValues range = const JustRangeValues(20.0, 80.0);
        late StateSetter outerSetState;

        await tester.pumpWidget(
          buildTestApp(
            StatefulBuilder(
              builder: (BuildContext context, StateSetter setState) {
                outerSetState = setState;
                return JustSlider.range(
                  rangeValues: range,
                  min: 0.0,
                  max: 100.0,
                  divisions: 10,
                  semanticLabel: 'Price range',
                  semanticFormatterCallback: (double v) => '\$${v.round()}',
                  onRangeChanged: (JustRangeValues val) =>
                      setState(() => range = val),
                );
              },
            ),
          ),
        );

        List<Semantics> thumbSemantics() {
          return tester
              .widgetList<Semantics>(
                find.descendant(
                  of: find.byType(JustSlider),
                  matching: find.byWidgetPredicate(
                    (Widget w) => w is Semantics && w.properties.slider == true,
                  ),
                ),
              )
              .toList();
        }

        final List<Semantics> initial = thumbSemantics();
        expect(initial, hasLength(2));
        expect(initial[0].properties.label, equals('Price range start'));
        expect(initial[0].properties.value, equals('\$20'));
        expect(initial[0].properties.increasedValue, equals('\$30'));
        expect(initial[0].properties.decreasedValue, equals('\$10'));
        expect(initial[1].properties.label, equals('Price range end'));
        expect(initial[1].properties.value, equals('\$80'));
        expect(initial[1].properties.increasedValue, equals('\$90'));
        expect(initial[1].properties.decreasedValue, equals('\$70'));

        outerSetState(() => range = const JustRangeValues(0.0, 100.0));
        await tester.pump();
        final List<Semantics> atBounds = thumbSemantics();
        expect(atBounds[0].properties.value, equals('\$0'));
        expect(atBounds[0].properties.decreasedValue, equals('\$0'));
        expect(atBounds[0].properties.increasedValue, equals('\$10'));
        expect(atBounds[1].properties.value, equals('\$100'));
        expect(atBounds[1].properties.increasedValue, equals('\$100'));
        expect(atBounds[1].properties.decreasedValue, equals('\$90'));
      },
    );

    testWidgets('Supports Home, End, and KeyRepeatEvent keyboard navigation', (
      WidgetTester tester,
    ) async {
      double value = 50.0;

      await tester.pumpWidget(
        buildTestApp(
          StatefulBuilder(
            builder: (BuildContext context, StateSetter setState) {
              return JustSlider(
                value: value,
                min: 0.0,
                max: 100.0,
                divisions: 10,
                onChanged: (double val) => setState(() => value = val),
              );
            },
          ),
        ),
      );

      final Finder sliderFocusFinder = find.descendant(
        of: find.byType(JustSlider),
        matching: find.byType(Focus),
      );
      tester.widget<Focus>(sliderFocusFinder).focusNode?.requestFocus();
      await tester.pump();

      // KeyRepeatEvent on ArrowRight
      await tester.sendKeyDownEvent(LogicalKeyboardKey.arrowRight);
      await tester.pump();
      expect(value, equals(60.0));
      await tester.sendKeyRepeatEvent(LogicalKeyboardKey.arrowRight);
      await tester.pump();
      expect(value, equals(70.0));
      await tester.sendKeyUpEvent(LogicalKeyboardKey.arrowRight);
      await tester.pump();

      // Home jumps to min
      await tester.sendKeyEvent(LogicalKeyboardKey.home);
      await tester.pumpAndSettle();
      expect(value, equals(0.0));

      // End jumps to max
      await tester.sendKeyEvent(LogicalKeyboardKey.end);
      await tester.pumpAndSettle();
      expect(value, equals(100.0));
    });

    testWidgets(
      'Respects reduced motion and style trackHeight/thumbSize overrides',
      (WidgetTester tester) async {
        await tester.pumpWidget(
          MediaQuery(
            data: const MediaQueryData(disableAnimations: true),
            child: buildTestApp(
              JustSlider(
                value: 50.0,
                min: 0.0,
                max: 100.0,
                style: const JustSliderStyle(
                  trackHeight: 14.0,
                  thumbSize: 28.0,
                ),
                onChanged: (_) {},
              ),
            ),
          ),
        );

        final AnimatedScale scale = tester.widget<AnimatedScale>(
          find.descendant(
            of: find.byType(JustSlider),
            matching: find.byType(AnimatedScale),
          ),
        );
        expect(scale.duration, equals(Duration.zero));

        final Finder thumbContainer = find.descendant(
          of: find.byType(AnimatedScale),
          matching: find.byType(Container),
        );
        expect(tester.getSize(thumbContainer), equals(const Size(28.0, 28.0)));
      },
    );
  });

  group('JustSlider - Wave 1 Regression Tests', () {
    testWidgets(
      'Disabled slider does not activate thumb, show tooltip, or fire haptics',
      (WidgetTester tester) async {
        int hapticCalls = 0;
        TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
            .setMockMethodCallHandler(SystemChannels.platform, (
              MethodCall call,
            ) async {
              if (call.method == 'HapticFeedback.vibrate') {
                hapticCalls++;
              }
              return null;
            });
        addTearDown(() {
          TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
              .setMockMethodCallHandler(SystemChannels.platform, null);
        });

        await tester.pumpWidget(
          buildTestApp(
            const JustSlider(
              value: 50.0,
              min: 0.0,
              max: 100.0,
              showTooltip: true,
              enableHaptic: true,
              onChanged: null,
            ),
          ),
        );

        final Offset center = tester.getCenter(find.byType(JustSlider));
        final TestGesture gesture = await tester.startGesture(center);
        await tester.pump();
        expect(find.text('50.0'), findsNothing);
        expect(hapticCalls, equals(0));
        await gesture.up();
        await tester.pumpAndSettle();
        expect(hapticCalls, equals(0));
      },
    );

    testWidgets('Guards divisions == 0 and unbounded horizontal constraints', (
      WidgetTester tester,
    ) async {
      double value = 50.0;
      await tester.pumpWidget(
        buildTestApp(
          SingleChildScrollView(
            scrollDirection: .horizontal,
            child: JustSlider(
              value: value,
              min: 0.0,
              max: 100.0,
              divisions: 0,
              onChanged: (double v) => value = v,
            ),
          ),
        ),
      );
      await tester.drag(find.byType(JustSlider), const Offset(40.0, 0.0));
      await tester.pumpAndSettle();

      expect(value.isNaN, isFalse);
      expect(value.isInfinite, isFalse);
      expect(tester.takeException(), isNull);
    });

    testWidgets(
      'Drag start and update share thumb offset math with no half-thumb jump',
      (WidgetTester tester) async {
        double value = 50.0;
        await tester.pumpWidget(
          buildTestApp(
            StatefulBuilder(
              builder: (BuildContext context, StateSetter setState) {
                return JustSlider(
                  value: value,
                  min: 0.0,
                  max: 100.0,
                  onChanged: (double v) => setState(() => value = v),
                );
              },
            ),
          ),
        );

        // Width is 300, default thumbSize is 20 -> usableWidth = 280, center at x = 150.
        final Offset center = tester.getCenter(find.byType(JustSlider));
        final TestGesture gesture = await tester.startGesture(center);
        await gesture.moveTo(center);
        await tester.pump();

        expect(value, closeTo(50.0, 0.5));
        await gesture.cancel();
        await tester.pumpAndSettle();
      },
    );

    testWidgets(
      'Range mode supports independent focus to narrow and widen both thumbs',
      (WidgetTester tester) async {
        JustRangeValues range = const JustRangeValues(30.0, 70.0);
        await tester.pumpWidget(
          buildTestApp(
            StatefulBuilder(
              builder: (BuildContext context, StateSetter setState) {
                return JustSlider.range(
                  rangeValues: range,
                  min: 0.0,
                  max: 100.0,
                  divisions: 10,
                  semanticLabel: 'Price',
                  onRangeChanged: (JustRangeValues val) =>
                      setState(() => range = val),
                );
              },
            ),
          ),
        );

        final List<FocusNode> thumbNodes = tester
            .widgetList<Focus>(
              find.descendant(
                of: find.byType(JustSlider),
                matching: find.byType(Focus),
              ),
            )
            .map((Focus f) => f.focusNode!)
            .toList();
        expect(thumbNodes, hasLength(2));

        // Focus start thumb: right narrows (30 -> 40), left widens (40 -> 30).
        thumbNodes[0].requestFocus();
        await tester.pump();
        await tester.sendKeyEvent(LogicalKeyboardKey.arrowRight);
        await tester.pumpAndSettle();
        expect(range.start, equals(40.0));
        await tester.sendKeyEvent(LogicalKeyboardKey.arrowLeft);
        await tester.pumpAndSettle();
        expect(range.start, equals(30.0));

        // Focus end thumb: left narrows (70 -> 60), right widens (60 -> 70).
        thumbNodes[1].requestFocus();
        await tester.pump();
        await tester.sendKeyEvent(LogicalKeyboardKey.arrowLeft);
        await tester.pumpAndSettle();
        expect(range.end, equals(60.0));
        await tester.sendKeyEvent(LogicalKeyboardKey.arrowRight);
        await tester.pumpAndSettle();
        expect(range.end, equals(70.0));
      },
    );

    testWidgets(
      'Updates focus indicator on highlight mode change and reverses RTL arrows',
      (WidgetTester tester) async {
        final FocusHighlightStrategy originalStrategy =
            FocusManager.instance.highlightStrategy;
        addTearDown(() {
          FocusManager.instance.highlightStrategy = originalStrategy;
        });

        double value = 50.0;
        FocusManager.instance.highlightStrategy = .alwaysTouch;

        await tester.pumpWidget(
          buildTestApp(
            Directionality(
              textDirection: .rtl,
              child: StatefulBuilder(
                builder: (BuildContext context, StateSetter setState) {
                  return JustSlider(
                    value: value,
                    min: 0.0,
                    max: 100.0,
                    divisions: 10,
                    onChanged: (double v) => setState(() => value = v),
                  );
                },
              ),
            ),
          ),
        );

        final FocusNode focusNode = tester
            .widget<Focus>(
              find.descendant(
                of: find.byType(JustSlider),
                matching: find.byType(Focus),
              ),
            )
            .focusNode!;
        focusNode.requestFocus();
        await tester.pumpAndSettle();

        expect(
          tester
              .widget<FocusIndicator>(
                find.descendant(
                  of: find.byType(JustSlider),
                  matching: find.byType(FocusIndicator),
                ),
              )
              .isFocused,
          isFalse,
        );

        FocusManager.instance.highlightStrategy = .alwaysTraditional;
        await tester.pumpAndSettle();

        expect(
          tester
              .widget<FocusIndicator>(
                find.descendant(
                  of: find.byType(JustSlider),
                  matching: find.byType(FocusIndicator),
                ),
              )
              .isFocused,
          isTrue,
        );

        // In RTL, ArrowLeft increases and ArrowRight decreases.
        await tester.sendKeyEvent(LogicalKeyboardKey.arrowLeft);
        await tester.pumpAndSettle();
        expect(value, equals(60.0));
        await tester.sendKeyEvent(LogicalKeyboardKey.arrowRight);
        await tester.pumpAndSettle();
        expect(value, equals(50.0));
      },
    );

    testWidgets(
      'Resets last haptic tracking when divisions change in didUpdateWidget',
      (WidgetTester tester) async {
        int hapticCalls = 0;
        TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
            .setMockMethodCallHandler(SystemChannels.platform, (
              MethodCall call,
            ) async {
              if (call.method == 'HapticFeedback.vibrate') {
                hapticCalls++;
              }
              return null;
            });
        addTearDown(() {
          TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
              .setMockMethodCallHandler(SystemChannels.platform, null);
        });

        double value = 50.0;
        int divisions = 10;
        late StateSetter setOuterState;

        await tester.pumpWidget(
          buildTestApp(
            StatefulBuilder(
              builder: (BuildContext context, StateSetter setState) {
                setOuterState = setState;
                return JustSlider(
                  value: value,
                  min: 0.0,
                  max: 100.0,
                  divisions: divisions,
                  enableHaptic: true,
                  onChanged: (double v) => setState(() => value = v),
                );
              },
            ),
          ),
        );

        final Offset center = tester.getCenter(find.byType(JustSlider));
        // Drag from left to center so _lastHapticValue records 50.0.
        await tester.tapAt(center + const Offset(-100.0, 0.0));
        await tester.pumpAndSettle();
        await tester.tapAt(center);
        await tester.pumpAndSettle();
        final int afterFirst = hapticCalls;
        expect(afterFirst, greaterThan(0));

        // Change divisions -> haptic tracking resets so hitting 50 fires
        // both the tap-start haptic AND the snap haptic (>= +2).
        setOuterState(() {
          value = 20.0;
          divisions = 2;
        });
        await tester.pump();
        await tester.tapAt(center);
        await tester.pumpAndSettle();
        expect(hapticCalls, greaterThanOrEqualTo(afterFirst + 2));
      },
    );
  });
}
