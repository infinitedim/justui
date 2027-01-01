// ignore_for_file: implementation_imports
import 'package:flutter/widgets.dart';
import 'package:just_ui_core/src/components/time_picker/just_time_picker.dart';

import '../playground_props.dart';
import '../scene.dart';

/// Part time-picker: inline spinner starting at 09:41 AM, like `KitPart`
/// `time-picker`.
Widget timePickerScene(BuildContext context, SceneContext scene) {
  if (scene.props.isNotEmpty) return _playgroundTimePicker(scene);
  return _TimePickerDemo(scene: scene);
}

JustTimePickerLocale _buildTimeLocale(SceneContext scene) {
  return JustTimePickerLocale(
    hourLabel: scene.strings.text('hourLabel'),
    minuteLabel: scene.strings.text('minuteLabel'),
    periodLabel: scene.strings.text('periodLabel'),
    amLabel: scene.strings.text('amLabel'),
    pmLabel: scene.strings.text('pmLabel'),
    cancelLabel: scene.strings.text('cancel'),
    confirmLabel: scene.strings.text('save'),
    dialModeTooltip: scene.strings.text('dialModeTooltip'),
    inputModeTooltip: scene.strings.text('inputModeTooltip'),
    spinnerModeTooltip: scene.strings.text('spinnerModeTooltip'),
    nextValueLabel: scene.strings.text('nextValueLabel'),
    previousValueLabel: scene.strings.text('previousValueLabel'),
  );
}

Widget _playgroundTimePicker(SceneContext scene) {
  final PlaygroundProps props = PlaygroundProps(scene.props);
  final JustTimePickerMode mode = props.choice(
    'mode',
    JustTimePickerMode.values,
    .spinner,
  );
  final JustTimePickerVariant variant = props.choice(
    'variant',
    JustTimePickerVariant.values,
    .inline,
  );
  final JustTimeFormat format = props.choice(
    'timeFormat',
    JustTimeFormat.values,
    .twelveHour,
  );
  return _PlaygroundTimePickerDemo(
    key: ValueKey<String>('${variant.name}-${mode.name}-${format.name}'),
    scene: scene,
    mode: mode,
    variant: variant,
    timeFormat: format,
    allowModeSwitch: props.flag('allowModeSwitch'),
    showContainer: props.flag('showContainer', fallback: true),
    label: props.text('label', 'Meeting time'),
    placeholder: props.text('placeholder', 'Select time'),
  );
}

class const _TimePickerDemo({required final SceneContext scene})
    extends StatefulWidget {
  @override
  State<_TimePickerDemo> createState() => _TimePickerDemoState();
}

class _TimePickerDemoState extends State<_TimePickerDemo> {
  JustTimeOfDay _selected = const JustTimeOfDay(hour: 9, minute: 41);

  @override
  Widget build(BuildContext context) {
    return ConstrainedBox(
      constraints: const BoxConstraints(maxWidth: 280),
      child: JustTimePicker.inline(
        mode: .spinner,
        style: const JustTimePickerStyle(spinnerRowHeight: 34),
        value: _selected,
        onChanged: (JustTimeOfDay time) => setState(() => _selected = time),
        timeFormat: .twelveHour,
        allowModeSwitch: false,
        semanticsLabel: widget.scene.strings.text('timePickerLabel'),
        locale: _buildTimeLocale(widget.scene),
      ),
    );
  }
}

class _PlaygroundTimePickerDemo extends StatefulWidget {
  const _PlaygroundTimePickerDemo({
    super.key,
    required this.scene,
    required this.mode,
    required this.variant,
    required this.timeFormat,
    required this.allowModeSwitch,
    required this.showContainer,
    required this.label,
    required this.placeholder,
  });

  final SceneContext scene;
  final JustTimePickerMode mode;
  final JustTimePickerVariant variant;
  final JustTimeFormat timeFormat;
  final bool allowModeSwitch;
  final bool showContainer;
  final String label;
  final String placeholder;

  @override
  State<_PlaygroundTimePickerDemo> createState() =>
      _PlaygroundTimePickerDemoState();
}

class _PlaygroundTimePickerDemoState extends State<_PlaygroundTimePickerDemo> {
  JustTimeOfDay _inlineTime = const JustTimeOfDay(hour: 9, minute: 41);
  JustTimeOfDay? _triggerTime;

  JustTimePickerStyle _resolveStyle() => switch (widget.mode) {
    .spinner => const JustTimePickerStyle(spinnerRowHeight: 34),
    .dial => const JustTimePickerStyle(dialSize: 184, padding: .all(12)),
    .input => const JustTimePickerStyle(padding: .all(12)),
  };

  @override
  Widget build(BuildContext context) {
    if (widget.variant != .inline) {
      return Center(
        child: JustTimePicker(
          variant: widget.variant,
          mode: widget.mode,
          timeFormat: widget.timeFormat,
          allowModeSwitch: widget.allowModeSwitch,
          value: _triggerTime,
          label: widget.label,
          placeholder: widget.placeholder,
          style: _resolveStyle(),
          semanticsLabel: widget.scene.strings.text('timePickerLabel'),
          locale: _buildTimeLocale(widget.scene),
          onChanged: (JustTimeOfDay time) =>
              setState(() => _triggerTime = time),
        ),
      );
    }
    return ConstrainedBox(
      constraints: const BoxConstraints(maxWidth: 280, maxHeight: 328),
      child: FittedBox(
        fit: .scaleDown,
        alignment: .center,
        child: SizedBox(
          width: widget.mode == .input ? 316 : 280,
          child: JustTimePicker.inline(
            mode: widget.mode,
            timeFormat: widget.timeFormat,
            allowModeSwitch: widget.allowModeSwitch,
            showContainer: widget.showContainer,
            style: _resolveStyle(),
            value: _inlineTime,
            semanticsLabel: widget.scene.strings.text('timePickerLabel'),
            locale: _buildTimeLocale(widget.scene),
            onChanged: (JustTimeOfDay time) =>
                setState(() => _inlineTime = time),
          ),
        ),
      ),
    );
  }
}
