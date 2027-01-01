// ignore_for_file: implementation_imports
import 'package:flutter/widgets.dart';
import 'package:just_ui_core/src/components/date_picker/just_date_picker.dart';
import 'package:just_ui_core/src/components/date_picker/just_date_picker_variants.dart';

import '../playground_props.dart';
import '../scene.dart';
import 'date_scene_locale.dart';

/// Part 11, date-picker: October with the 17th selected, like `KitPart`
/// `date-picker`. Core shows the whole month where React shows one week.
Widget datePickerScene(BuildContext context, SceneContext scene) {
  if (scene.props.isNotEmpty) return _playgroundDatePicker(scene);
  return Semantics(
    container: true,
    label: scene.strings.text('daysLabel'),
    child: ConstrainedBox(
      constraints: const BoxConstraints(maxWidth: demoCalendarWidth),
      child: _DayPicker(scene: scene),
    ),
  );
}

Widget _playgroundDatePicker(SceneContext scene) {
  final PlaygroundProps props = PlaygroundProps(scene.props);
  final JustDatePickerVariant variant = props.choice(
    'variant',
    JustDatePickerVariant.values,
    .inline,
  );
  final JustCalendarView initialView = props.choice(
    'initialView',
    JustCalendarView.values,
    .day,
  );
  return _PlaygroundDayPicker(
    key: ValueKey<String>('${variant.name}-${initialView.name}'),
    scene: scene,
    variant: variant,
    initialView: initialView,
    showContainer: props.flag('showContainer', fallback: true),
    label: props.text('label', 'Event date'),
    placeholder: props.text('placeholder', 'Select date'),
  );
}

class _DayPicker extends StatefulWidget {
  const _DayPicker({required this.scene});

  final SceneContext scene;

  @override
  State<_DayPicker> createState() => _DayPickerState();
}

class _DayPickerState extends State<_DayPicker> {
  DateTime _selected = demoDay(17);

  @override
  Widget build(BuildContext context) {
    return JustDatePicker.inline(
      value: _selected,
      onChanged: (DateTime day) => setState(() => _selected = day),
      locale: demoLocale(widget.scene),
      headerBuilder: demoHeader(widget.scene),
      style: demoStyle(context),
    );
  }
}

class _PlaygroundDayPicker extends StatefulWidget {
  const _PlaygroundDayPicker({
    super.key,
    required this.scene,
    required this.variant,
    required this.initialView,
    required this.showContainer,
    required this.label,
    required this.placeholder,
  });

  final SceneContext scene;
  final JustDatePickerVariant variant;
  final JustCalendarView initialView;
  final bool showContainer;
  final String label;
  final String placeholder;

  @override
  State<_PlaygroundDayPicker> createState() => _PlaygroundDayPickerState();
}

class _PlaygroundDayPickerState extends State<_PlaygroundDayPicker> {
  DateTime _inlineDate = demoDay(17);
  DateTime? _triggerDate;

  @override
  Widget build(BuildContext context) {
    if (widget.variant != .inline) {
      return Center(
        child: JustDatePicker(
          variant: widget.variant,
          value: _triggerDate,
          label: widget.label,
          placeholder: widget.placeholder,
          locale: demoLocale(widget.scene),
          style: demoStyle(context),
          onChanged: (DateTime day) => setState(() => _triggerDate = day),
        ),
      );
    }
    return ConstrainedBox(
      constraints: const BoxConstraints(maxWidth: 280, maxHeight: 328),
      child: FittedBox(
        fit: .scaleDown,
        alignment: .center,
        child: SizedBox(
          width: demoCalendarWidth,
          child: JustDatePicker.inline(
            value: _inlineDate,
            initialView: widget.initialView,
            showContainer: widget.showContainer,
            locale: demoLocale(widget.scene),
            headerBuilder: widget.initialView == .day
                ? demoHeader(widget.scene)
                : null,
            style: demoStyle(context),
            onChanged: (DateTime day) => setState(() => _inlineDate = day),
          ),
        ),
      ),
    );
  }
}
