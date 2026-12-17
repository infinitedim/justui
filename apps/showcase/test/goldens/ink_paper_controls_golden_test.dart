@Tags(<String>['golden'])
library;

import 'package:flutter/services.dart' show LogicalKeyboardKey;
import 'package:flutter_test/flutter_test.dart';
import 'package:just_ui_core/just_ui_core.dart';
import 'package:just_ui_core/src/components/badge/just_badge.dart';
import 'package:just_ui_core/src/components/button/just_button.dart';
import 'package:just_ui_core/src/components/checkbox/just_checkbox.dart';
import 'package:just_ui_core/src/components/date_picker/just_date_picker.dart';
import 'package:just_ui_core/src/components/input/just_input.dart';
import 'package:just_ui_core/src/components/select/just_select.dart';
import 'package:just_ui_core/src/components/switch/just_switch.dart';
import 'package:just_ui_core/src/components/toast/just_toast.dart';
import 'package:material_ui/material_ui.dart';

enum _Scene {
  button(112),
  errorInput(166),
  openSelect(246),
  checkbox(114),
  switchControl(124),
  toast(134),
  datePicker(460),
  badge(108),
  status(172);

  const _Scene(this.height);

  final double height;
}

const Key _canvas = ValueKey<String>('golden-canvas');

void main() {
  for (final JustThemePreset preset in JustThemePreset.values) {
    for (final Brightness brightness in Brightness.values) {
      final JustThemeData theme = JustThemeData.inkAndPaper(
        preset: preset,
        brightness: brightness,
      );
      final String mode =
          '${preset.name.replaceAll('_', '')}_${brightness.name}';
      for (final _Scene scene in _Scene.values) {
        testWidgets('${scene.name} $mode', (WidgetTester tester) async {
          await _pumpScene(tester, scene, theme);
          if (scene == .openSelect) {
            await tester.sendKeyEvent(LogicalKeyboardKey.tab);
            await tester.sendKeyEvent(LogicalKeyboardKey.enter);
            await tester.pumpAndSettle();
            expect(find.text('Weekly'), findsOneWidget);
          }
          expect(tester.takeException(), isNull);
          await expectLater(
            find.byKey(_canvas),
            matchesGoldenFile('controls/${scene.name}_$mode.png'),
          );
        });
      }
    }
  }
}

Future<void> _pumpScene(
  WidgetTester tester,
  _Scene scene,
  JustThemeData theme,
) async {
  tester.view.devicePixelRatio = 1.0;
  tester.view.physicalSize = Size(380, scene.height);
  addTearDown(tester.view.reset);
  await tester.pumpWidget(
    JustThemeProvider(
      lightTheme: theme,
      initialThemeMode: .light,
      child: MaterialApp(
        theme: theme.toThemeData(),
        builder: (BuildContext context, Widget? child) => RepaintBoundary(
          key: _canvas,
          child: MediaQuery(
            data: MediaQuery.of(context).copyWith(disableAnimations: true),
            child: child!,
          ),
        ),
        home: Scaffold(
          body: Align(
            alignment: .topCenter,
            child: Padding(padding: const .all(24), child: _sceneWidget(scene)),
          ),
        ),
      ),
    ),
  );
  await tester.pumpAndSettle();
}

Widget _sceneWidget(_Scene scene) => switch (scene) {
  .button => Row(
    children: <Widget>[
      Expanded(
        child: JustButton(label: 'Save', onPressed: () {}),
      ),
      const SizedBox(width: 12),
      Expanded(
        child: JustButton(
          label: 'Cancel',
          variant: .secondary,
          onPressed: () {},
        ),
      ),
      const SizedBox(width: 12),
      const Expanded(child: JustButton(label: 'Disabled', onPressed: null)),
    ],
  ),
  .errorInput => const JustInput(
    label: 'Email address',
    hint: 'name@example.com',
    errorText: 'Enter a valid email address.',
  ),
  .openSelect => JustSelect<int>(
    label: 'Frequency',
    value: 1,
    onChanged: (int value) {},
    options: const <JustSelectOption<int>>[
      JustSelectOption<int>(value: 1, label: 'Daily'),
      JustSelectOption<int>(value: 2, label: 'Weekly'),
      JustSelectOption<int>(value: 3, label: 'Monthly', enabled: false),
    ],
  ),
  .checkbox => Wrap(
    spacing: 16,
    children: <Widget>[
      JustCheckbox(
        value: true,
        onChanged: (bool? value) {},
        label: const Text('Selected'),
      ),
      JustCheckbox(
        value: false,
        onChanged: (bool? value) {},
        label: const Text('Empty'),
      ),
      const JustCheckbox(value: true, onChanged: null, label: Text('Disabled')),
    ],
  ),
  .switchControl => Wrap(
    spacing: 16,
    children: <Widget>[
      JustSwitch(
        value: true,
        onChanged: (bool value) {},
        label: const Text('On'),
      ),
      JustSwitch(
        value: false,
        onChanged: (bool value) {},
        label: const Text('Off'),
      ),
      const JustSwitch(value: false, onChanged: null, label: Text('Disabled')),
    ],
  ),
  .toast => const JustToastSurface(
    message: 'Unable to sync',
    description: 'Check your connection and try again.',
    variant: .error,
    showCloseButton: false,
  ),
  .datePicker => JustDatePicker.inline(
    value: DateTime(2099, 8, 15),
    firstDate: DateTime(2099, 8, 4),
    lastDate: DateTime(2099, 8, 28),
    onChanged: (DateTime value) {},
  ),
  .badge => const Wrap(
    spacing: 12,
    children: <Widget>[
      JustBadge(label: 'New'),
      JustBadge(label: 'Pending', variant: .outline),
      JustBadge(
        label: 'Verified',
        variant: .soft,
        color: .neutral,
        leading: Icon(Icons.check, size: 12),
      ),
    ],
  ),
  .status => Column(
    mainAxisSize: .min,
    children: <Widget>[
      JustButton.destructive(label: 'Delete item', onPressed: () {}),
      const SizedBox(height: 12),
      const Wrap(
        spacing: 8,
        runSpacing: 8,
        children: <Widget>[
          // ignore: deprecated_member_use, legacy status variant under review
          JustBadge.dot(color: .success),
          // ignore: deprecated_member_use, legacy status variant under review
          JustBadge.dot(color: .warning),
          // ignore: deprecated_member_use, legacy status variant under review
          JustBadge.dot(color: .error),
        ],
      ),
    ],
  ),
};
