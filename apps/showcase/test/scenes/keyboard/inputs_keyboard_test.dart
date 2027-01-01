// ignore_for_file: implementation_imports
import 'package:flutter/services.dart' show LogicalKeyboardKey;
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:just_ui_core/src/components/date_picker/just_date_picker.dart';
import 'package:just_ui_core/src/components/date_picker/just_date_range_picker.dart';
import 'package:just_ui_core/src/components/radio/just_radio_group.dart';
import 'package:just_ui_core/src/components/select/just_select.dart';
import 'package:just_ui_core/src/components/switch/just_switch.dart';
import 'package:just_ui_core/src/components/time_picker/just_time_picker.dart';

import '../../support/golden_harness.dart';
import '../../support/keyboard.dart';

const List<String> _scenes = <String>[
  'input',
  'radio',
  'radio-group',
  'switch',
  'slider',
  'select',
  'date-picker',
  'date-range-picker',
  'time-picker',
];

void _traversalTests() {
  for (final String scene in _scenes) {
    testWidgets('$scene: Tab in, through and out, Shift+Tab back', (
      WidgetTester tester,
    ) async {
      await pumpDefault(tester, scene);
      final List<FocusNode> stops = await tabStops(tester);
      expect(stops.first, isNot(isA<FocusScopeNode>()), reason: 'Tab enters');
      if (stops.length > 1) {
        await shiftTab(tester);
        expect(focused, stops.last);
      }
    });
  }
}

// One scene per test: ViewHost reads its config once, in initState.
void _controlTests() {
  testWidgets('switch toggles with Space', (WidgetTester tester) async {
    await pumpDefault(tester, 'switch');
    await tabTo(tester, nodeOf(tester, find.text('Wi-Fi')));
    await press(tester, LogicalKeyboardKey.space);
    expect(tester.widget<JustSwitch>(find.byType(JustSwitch)).value, false);
  });

  testWidgets(
    'radio group uses roving tabindex and selects Monthly with Down',
    (WidgetTester tester) async {
      await pumpDefault(tester, 'radio-group');
      final List<FocusNode> stops = await tabStops(tester);
      expect(stops, hasLength(1));
      await press(tester, LogicalKeyboardKey.tab);
      await press(tester, LogicalKeyboardKey.arrowDown);
      final JustRadioGroup<int> group = tester.widget<JustRadioGroup<int>>(
        find.byType(JustRadioGroup<int>),
      );
      expect(group.value, 1);
      expect(focused, nodeOf(tester, find.text('Monthly')));
    },
  );

  testWidgets('slider moves with the arrow keys', (WidgetTester tester) async {
    await pumpDefault(tester, 'slider');
    await press(tester, LogicalKeyboardKey.tab);
    await press(tester, LogicalKeyboardKey.arrowRight);
    expect(find.text('65%'), findsOneWidget);
  });

  testWidgets('input shows the rule message for an invalid name', (
    WidgetTester tester,
  ) async {
    await pumpDefault(tester, 'input');
    const String message = 'Use lowercase letters, numbers and underscores.';
    expect(find.text(message), findsNothing);
    await press(tester, LogicalKeyboardKey.tab);
    await tester.enterText(find.byType(EditableText), 'Just UI');
    await tester.pumpAndSettle();
    expect(find.text(message), findsOneWidget);
    await tester.enterText(find.byType(EditableText), 'just_ui_2');
    await tester.pumpAndSettle();
    expect(find.text(message), findsNothing);
  });

  testWidgets(
    'select: one stop closed, Enter opens, Down + Enter picks Monthly',
    (WidgetTester tester) async {
      await pumpDefault(tester, 'select');
      final List<FocusNode> stops = await tabStops(tester);
      expect(stops, hasLength(1));
      stops.single.requestFocus();
      await tester.pump();
      await press(tester, LogicalKeyboardKey.enter);
      expect(find.text('Monthly'), findsOneWidget);
      await press(tester, LogicalKeyboardKey.arrowDown);
      await press(tester, LogicalKeyboardKey.enter);
      final JustSelect<String> select = tester.widget<JustSelect<String>>(
        find.byType(JustSelect<String>),
      );
      expect(select.value, 'monthly');
      expect(find.text('Weekly'), findsNothing);
    },
  );
}

void _pickerTests() {
  testWidgets('date picker picks a day with arrow keys and Enter', (
    WidgetTester tester,
  ) async {
    await pumpDefault(tester, 'date-picker');
    final List<FocusNode> stops = await tabStops(tester);
    expect(stops, hasLength(1));
    await press(tester, LogicalKeyboardKey.tab);
    for (int i = 0; i < 3; i++) {
      await press(tester, LogicalKeyboardKey.arrowRight);
    }
    await press(tester, LogicalKeyboardKey.enter);
    final JustDatePicker picker = tester.widget<JustDatePicker>(
      find.byType(JustDatePicker),
    );
    expect(picker.value?.day, 20);
  });

  testWidgets('date range picker picks two ends with arrow keys and Enter', (
    WidgetTester tester,
  ) async {
    await pumpDefault(tester, 'date-range-picker');
    final List<FocusNode> stops = await tabStops(tester);
    expect(stops, hasLength(1));
    await press(tester, LogicalKeyboardKey.tab);
    for (int i = 0; i < 4; i++) {
      await press(tester, LogicalKeyboardKey.arrowRight);
    }
    await press(tester, LogicalKeyboardKey.enter);
    for (int i = 0; i < 2; i++) {
      await press(tester, LogicalKeyboardKey.arrowRight);
    }
    await press(tester, LogicalKeyboardKey.enter);
    final JustDateTimeRange? range = tester
        .widget<JustDateRangePicker>(find.byType(JustDateRangePicker))
        .value;
    expect(<int?>[range?.start.day, range?.end.day], <int>[20, 22]);
  });

  testWidgets('time picker spinner changes time with arrow keys', (
    WidgetTester tester,
  ) async {
    await pumpDefault(tester, 'time-picker');
    final JustTimeOfDay? before = tester
        .widget<JustTimePicker>(find.byType(JustTimePicker))
        .value;
    expect(before, const JustTimeOfDay(hour: 9, minute: 41));

    await tabTo(tester, nodeOf(tester, find.byType(ListWheelScrollView).first));
    await press(tester, LogicalKeyboardKey.arrowDown);

    final JustTimeOfDay? after = tester
        .widget<JustTimePicker>(find.byType(JustTimePicker))
        .value;
    expect(after, isNot(equals(before)));
  });
}

/// AC12 for the Inputs scenes: Tab in, through and out, and each control
/// works from the keyboard.
void main() {
  _traversalTests();
  _controlTests();
  _pickerTests();
}
