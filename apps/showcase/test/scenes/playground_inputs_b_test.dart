// ignore_for_file: implementation_imports
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:just_ui_core/just_ui_core.dart';
import 'package:just_ui_core/src/components/date_picker/just_date_picker.dart';
import 'package:just_ui_core/src/components/date_picker/just_date_range_picker.dart';
import 'package:just_ui_core/src/components/slider/just_slider.dart';
import 'package:just_ui_core/src/components/time_picker/just_time_picker.dart';
import 'package:showcase/theme/ink_paper_theme.dart';

import '../support/golden_harness.dart';

void main() {
  testWidgets('date-picker empty props preserves the catalog demo', (
    WidgetTester tester,
  ) async {
    await pumpScene(
      tester,
      scene: 'date-picker',
      preset: .default_,
      mode: .light,
      size: const Size(372, 400),
    );
    final JustDatePicker picker = tester.widget<JustDatePicker>(
      find.byType(JustDatePicker),
    );
    expect(picker.variant, JustDatePickerVariant.inline);
    expect(picker.value, DateTime(2025, 10, 17));
    expect(tester.takeException(), isNull);
  });

  testWidgets('date-range-picker empty props preserves the catalog demo', (
    WidgetTester tester,
  ) async {
    await pumpScene(
      tester,
      scene: 'date-range-picker',
      preset: .default_,
      mode: .light,
      size: const Size(372, 400),
    );
    final JustDateRangePicker picker = tester.widget<JustDateRangePicker>(
      find.byType(JustDateRangePicker),
    );
    expect(picker.value?.start, DateTime(2025, 10, 16));
    expect(picker.value?.end, DateTime(2025, 10, 18));
    expect(picker.presets, isNull);
    expect(tester.takeException(), isNull);
  });

  testWidgets('slider empty props preserves the catalog demo', (
    WidgetTester tester,
  ) async {
    await pumpScene(
      tester,
      scene: 'slider',
      preset: .default_,
      mode: .light,
      size: const Size(352, 376),
    );
    final JustSlider slider = tester.widget<JustSlider>(
      find.byType(JustSlider),
    );
    expect(slider.value, 60);
    expect(slider.rangeValues, isNull);
    expect(find.text('60%'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('time-picker empty props preserves the catalog demo', (
    WidgetTester tester,
  ) async {
    await pumpScene(
      tester,
      scene: 'time-picker',
      preset: .default_,
      mode: .light,
      size: const Size(352, 376),
    );
    final JustTimePicker picker = tester.widget<JustTimePicker>(
      find.byType(JustTimePicker),
    );
    expect(picker.mode, JustTimePickerMode.spinner);
    expect(picker.timeFormat, JustTimeFormat.twelveHour);
    expect(picker.allowModeSwitch, isFalse);
    expect(picker.value, const JustTimeOfDay(hour: 9, minute: 41));
    expect(tester.takeException(), isNull);
  });

  for (final (JustThemePreset preset, InkPaperMode mode) in goldenCombos) {
    testWidgets(
      'date-picker playground fits at 352x376 (${comboName(preset, mode)})',
      (WidgetTester tester) async {
        await pumpScene(
          tester,
          scene: 'date-picker',
          preset: preset,
          mode: mode,
          size: const Size(352, 376),
          props: const <String, Object>{
            'variant': 'inline',
            'initialView': 'day',
            'showContainer': false,
          },
        );
        final JustDatePicker picker = tester.widget<JustDatePicker>(
          find.byType(JustDatePicker),
        );
        expect(picker.showContainer, isFalse);
        expect(tester.takeException(), isNull);
      },
    );

    testWidgets(
      'date-range-picker playground with presets fits (${comboName(preset, mode)})',
      (WidgetTester tester) async {
        await pumpScene(
          tester,
          scene: 'date-range-picker',
          preset: preset,
          mode: mode,
          size: const Size(352, 376),
          props: const <String, Object>{
            'showPresets': true,
            'rangeDays': 5,
            'firstDayOfWeek': 1,
          },
        );
        final JustDateRangePicker picker = tester.widget<JustDateRangePicker>(
          find.byType(JustDateRangePicker),
        );
        expect(picker.presets, isNotEmpty);
        expect(picker.firstDayOfWeek, 1);
        expect(picker.value?.end, DateTime(2025, 10, 20));
        expect(tester.takeException(), isNull);
      },
    );

    testWidgets(
      'slider playground range mode fits (${comboName(preset, mode)})',
      (WidgetTester tester) async {
        await pumpScene(
          tester,
          scene: 'slider',
          preset: preset,
          mode: mode,
          size: const Size(352, 376),
          props: const <String, Object>{
            'mode': 'range',
            'size': 'lg',
            'label': 'Price',
            'value': 80,
            'divisions': 5,
            'showTooltip': true,
            'disabled': true,
          },
        );
        final JustSlider slider = tester.widget<JustSlider>(
          find.byType(JustSlider),
        );
        expect(slider.rangeValues, const JustRangeValues(20, 80));
        expect(slider.divisions, 5);
        expect(slider.showTooltip, isTrue);
        expect(slider.size, JustSliderSize.lg);
        expect(slider.onRangeChanged, isNull);
        expect(tester.takeException(), isNull);
      },
    );

    testWidgets(
      'time-picker playground dial mode fits (${comboName(preset, mode)})',
      (WidgetTester tester) async {
        await pumpScene(
          tester,
          scene: 'time-picker',
          preset: preset,
          mode: mode,
          size: const Size(352, 376),
          props: const <String, Object>{
            'variant': 'inline',
            'mode': 'dial',
            'timeFormat': 'twentyFourHour',
            'allowModeSwitch': true,
            'showContainer': true,
          },
        );
        final JustTimePicker picker = tester.widget<JustTimePicker>(
          find.byType(JustTimePicker),
        );
        expect(picker.mode, JustTimePickerMode.dial);
        expect(picker.timeFormat, JustTimeFormat.twentyFourHour);
        expect(picker.allowModeSwitch, isTrue);
        expect(tester.takeException(), isNull);
      },
    );
  }

  testWidgets('date-picker dropdown variant renders trigger and opens', (
    WidgetTester tester,
  ) async {
    await pumpScene(
      tester,
      scene: 'date-picker',
      preset: .neobrutalism,
      mode: .light,
      size: const Size(352, 376),
      props: const <String, Object>{
        'variant': 'dropdown',
        'label': 'Start date',
        'placeholder': 'Pick a day',
      },
    );
    expect(find.text('Start date'), findsOneWidget);
    expect(find.text('Pick a day'), findsOneWidget);
    await tester.tap(find.text('Pick a day'));
    await tester.pumpAndSettle();
    expect(tester.takeException(), isNull);
  });

  testWidgets('time-picker input mode fits without overflow', (
    WidgetTester tester,
  ) async {
    await pumpScene(
      tester,
      scene: 'time-picker',
      preset: .neobrutalism,
      mode: .dark,
      size: const Size(352, 376),
      props: const <String, Object>{
        'variant': 'inline',
        'mode': 'input',
        'timeFormat': 'twelveHour',
        'allowModeSwitch': true,
      },
    );
    expect(tester.takeException(), isNull);
  });
}
