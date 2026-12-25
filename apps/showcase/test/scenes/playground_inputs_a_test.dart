// ignore_for_file: implementation_imports
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:just_ui_core/just_ui_core.dart';
import 'package:just_ui_core/src/components/checkbox/just_checkbox.dart';
import 'package:just_ui_core/src/components/radio/just_radio.dart';
import 'package:just_ui_core/src/components/radio/just_radio_group.dart';
import 'package:just_ui_core/src/components/select/just_select.dart';
import 'package:just_ui_core/src/components/switch/just_switch.dart';
import 'package:showcase/theme/ink_paper_theme.dart';

import '../support/golden_harness.dart';

const Size _hostSize = Size(352, 376);

void _catalogDefaultTests() {
  testWidgets('checkbox empty props preserves the catalog demo', (
    WidgetTester tester,
  ) async {
    await pumpScene(
      tester,
      scene: 'checkbox',
      preset: .default_,
      mode: .light,
      size: _hostSize,
    );
    final JustCheckbox checkbox = tester.widget<JustCheckbox>(
      find.byType(JustCheckbox),
    );
    expect(checkbox.value, isTrue);
    expect(checkbox.size.name, 'md');
    expect(checkbox.isDisabled, isFalse);
    expect(find.text('Remember this device'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('radio and radio-group empty props preserve the catalog demo', (
    WidgetTester tester,
  ) async {
    await pumpScene(
      tester,
      scene: 'radio-group',
      preset: .default_,
      mode: .light,
      size: _hostSize,
    );
    final JustRadioGroup<int> group = tester.widget<JustRadioGroup<int>>(
      find.byType(JustRadioGroup<int>),
    );
    expect(group.value, 0);
    expect(group.direction, Axis.vertical);
    expect(group.isDisabled, isFalse);
    expect(find.text('Weekly'), findsOneWidget);
    expect(find.text('Monthly'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('select empty props preserves the catalog demo', (
    WidgetTester tester,
  ) async {
    await pumpScene(
      tester,
      scene: 'select',
      preset: .default_,
      mode: .light,
      size: _hostSize,
    );
    final JustSelect<String> select = tester.widget<JustSelect<String>>(
      find.byType(JustSelect<String>),
    );
    expect(select.value, 'weekly');
    expect(select.size.name, 'md');
    expect(select.enabled, isTrue);
    expect(select.searchable, isFalse);
    expect(select.errorText, isNull);
    expect(find.text('Frequency'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('switch empty props preserves the catalog demo', (
    WidgetTester tester,
  ) async {
    await pumpScene(
      tester,
      scene: 'switch',
      preset: .default_,
      mode: .light,
      size: _hostSize,
    );
    final JustSwitch toggle = tester.widget<JustSwitch>(
      find.byType(JustSwitch),
    );
    expect(toggle.value, isTrue);
    expect(toggle.size.name, 'md');
    expect(toggle.isDisabled, isFalse);
    expect(find.text('Wi-Fi'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });
}

void _comboTests() {
  for (final (JustThemePreset preset, InkPaperMode mode) in goldenCombos) {
    testWidgets(
      'checkbox playground applies props (${comboName(preset, mode)})',
      (WidgetTester tester) async {
        await pumpScene(
          tester,
          scene: 'checkbox',
          preset: preset,
          mode: mode,
          size: _hostSize,
          props: const <String, Object>{
            'label': 'Accept terms',
            'size': 'lg',
            'checked': false,
            'indeterminate': true,
            'disabled': true,
          },
        );
        final JustCheckbox checkbox = tester.widget<JustCheckbox>(
          find.byType(JustCheckbox),
        );
        expect(checkbox.value, isNull);
        expect(checkbox.size.name, 'lg');
        expect(checkbox.isDisabled, isTrue);
        expect(find.text('Accept terms'), findsOneWidget);
        expect(tester.takeException(), isNull);
      },
    );

    testWidgets(
      'radio playground renders single JustRadio (${comboName(preset, mode)})',
      (WidgetTester tester) async {
        await pumpScene(
          tester,
          scene: 'radio',
          preset: preset,
          mode: mode,
          size: _hostSize,
          props: const <String, Object>{
            'single': true,
            'label': 'Pro plan',
            'size': 'sm',
            'selected': false,
            'disabled': true,
          },
        );
        final JustRadio<bool> radio = tester.widget<JustRadio<bool>>(
          find.byType(JustRadio<bool>),
        );
        expect(radio.groupValue, isNull);
        expect(radio.size.name, 'sm');
        expect(radio.isDisabled, isTrue);
        expect(find.byType(JustRadioGroup<int>), findsNothing);
        expect(find.text('Pro plan'), findsOneWidget);
        expect(tester.takeException(), isNull);
      },
    );

    testWidgets(
      'radio-group playground applies props (${comboName(preset, mode)})',
      (WidgetTester tester) async {
        await pumpScene(
          tester,
          scene: 'radio-group',
          preset: preset,
          mode: mode,
          size: _hostSize,
          props: const <String, Object>{
            'single': false,
            'label': 'Billing',
            'direction': 'horizontal',
            'value': 'monthly',
            'disabled': true,
          },
        );
        final JustRadioGroup<int> group = tester.widget<JustRadioGroup<int>>(
          find.byType(JustRadioGroup<int>),
        );
        expect(group.value, 1);
        expect(group.direction, Axis.horizontal);
        expect(group.isDisabled, isTrue);
        expect(tester.takeException(), isNull);
      },
    );

    testWidgets(
      'select playground applies props (${comboName(preset, mode)})',
      (WidgetTester tester) async {
        await pumpScene(
          tester,
          scene: 'select',
          preset: preset,
          mode: mode,
          size: _hostSize,
          props: const <String, Object>{
            'label': 'Plan',
            'placeholder': 'Pick a plan',
            'size': 'lg',
            'value': 'none',
            'searchable': true,
            'disabled': false,
            'error': true,
          },
        );
        final JustSelect<String> select = tester.widget<JustSelect<String>>(
          find.byType(JustSelect<String>),
        );
        expect(select.value, isNull);
        expect(select.placeholder, 'Pick a plan');
        expect(select.size.name, 'lg');
        expect(select.searchable, isTrue);
        expect(select.enabled, isTrue);
        expect(select.errorText, 'Select a frequency.');
        expect(find.text('Pick a plan'), findsOneWidget);
        expect(tester.takeException(), isNull);
      },
    );

    testWidgets(
      'switch playground applies props (${comboName(preset, mode)})',
      (WidgetTester tester) async {
        await pumpScene(
          tester,
          scene: 'switch',
          preset: preset,
          mode: mode,
          size: _hostSize,
          props: const <String, Object>{
            'label': 'Auto sync',
            'size': 'lg',
            'checked': false,
            'disabled': true,
          },
        );
        final JustSwitch toggle = tester.widget<JustSwitch>(
          find.byType(JustSwitch),
        );
        expect(toggle.value, isFalse);
        expect(toggle.size.name, 'lg');
        expect(toggle.isDisabled, isTrue);
        expect(find.text('Auto sync'), findsOneWidget);
        expect(tester.takeException(), isNull);
      },
    );
  }
}

void _edgeAndInteractionTests() {
  for (final (String scene, Map<String, Object> extra)
      in <(String, Map<String, Object>)>[
        ('checkbox', <String, Object>{'size': 'lg'}),
        ('radio', <String, Object>{'single': true, 'size': 'lg'}),
        ('switch', <String, Object>{'size': 'lg'}),
      ]) {
    testWidgets('$scene long label fits 320 x 344 without overflow', (
      WidgetTester tester,
    ) async {
      await pumpScene(
        tester,
        scene: scene,
        preset: .neobrutalism,
        mode: .light,
        size: _hostSize,
        props: <String, Object>{'label': 'W' * 40, ...extra},
      );
      expect(tester.takeException(), isNull, reason: scene);
    });
  }

  testWidgets('open searchable select with error stays bounded', (
    WidgetTester tester,
  ) async {
    await pumpScene(
      tester,
      scene: 'select',
      preset: .neobrutalism,
      mode: .dark,
      size: _hostSize,
      props: const <String, Object>{
        'label': 'Frequency',
        'placeholder': 'Pick a plan',
        'size': 'lg',
        'value': 'none',
        'searchable': true,
        'disabled': false,
        'error': true,
      },
    );
    await tester.tap(find.text('Pick a plan'));
    await tester.pumpAndSettle();
    expect(find.text('Monthly'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('invalid props fall back safely', (WidgetTester tester) async {
    await pumpScene(
      tester,
      scene: 'select',
      preset: .default_,
      mode: .light,
      size: _hostSize,
      props: const <String, Object>{
        'label': 'Bad\n',
        'size': 'huge',
        'value': 'unknown',
        'searchable': 'yes',
        'disabled': 'yes',
        'error': 'yes',
      },
    );
    final JustSelect<String> select = tester.widget<JustSelect<String>>(
      find.byType(JustSelect<String>),
    );
    expect(select.label, 'Frequency');
    expect(select.size.name, 'md');
    expect(select.value, 'weekly');
    expect(select.searchable, isFalse);
    expect(select.enabled, isTrue);
    expect(select.errorText, isNull);
    expect(tester.takeException(), isNull);
  });

  testWidgets('interactive checkbox clears indeterminate on tap', (
    WidgetTester tester,
  ) async {
    await pumpScene(
      tester,
      scene: 'checkbox',
      preset: .default_,
      mode: .light,
      size: _hostSize,
      props: const <String, Object>{'indeterminate': true},
    );
    expect(
      tester.widget<JustCheckbox>(find.byType(JustCheckbox)).value,
      isNull,
    );
    await tester.tap(find.byType(JustCheckbox));
    await tester.pumpAndSettle();
    expect(
      tester.widget<JustCheckbox>(find.byType(JustCheckbox)).value,
      isTrue,
    );
    expect(tester.takeException(), isNull);
  });
}

void main() {
  _catalogDefaultTests();
  _comboTests();
  _edgeAndInteractionTests();
}
