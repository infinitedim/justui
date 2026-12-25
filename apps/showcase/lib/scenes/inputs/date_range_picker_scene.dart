// ignore_for_file: implementation_imports
import 'package:flutter/widgets.dart';
import 'package:just_ui_core/src/components/date_picker/just_date_range_picker.dart';

import '../playground_props.dart';
import '../scene.dart';
import 'date_scene_locale.dart';

/// Part 12, date-range-picker: October with the 16th to the 18th selected,
/// like `KitPart` `date-range-picker`. Core shows the whole month where
/// React shows one week.
Widget dateRangePickerScene(BuildContext context, SceneContext scene) {
  if (scene.props.isNotEmpty) return _playgroundRangePicker(scene);
  return Semantics(
    container: true,
    label: scene.strings.text('daysLabel'),
    child: ConstrainedBox(
      constraints: const BoxConstraints(maxWidth: demoCalendarWidth),
      child: _RangePicker(scene: scene),
    ),
  );
}

Widget _playgroundRangePicker(SceneContext scene) {
  final PlaygroundProps props = PlaygroundProps(scene.props);
  final int rawFirstDay = props.integer('firstDayOfWeek', 7, min: 1, max: 7);
  return _PlaygroundRangePicker(
    scene: scene,
    showPresets: props.flag('showPresets'),
    rangeDays: props.integer('rangeDays', 3, min: 2, max: 7),
    firstDayOfWeek: rawFirstDay == 1 ? 1 : 7,
  );
}

class _RangePicker extends StatefulWidget {
  const _RangePicker({required this.scene});

  final SceneContext scene;

  @override
  State<_RangePicker> createState() => _RangePickerState();
}

class _RangePickerState extends State<_RangePicker> {
  JustDateTimeRange _range = JustDateTimeRange(
    start: demoDay(16),
    end: demoDay(18),
  );

  @override
  Widget build(BuildContext context) {
    return JustDateRangePicker(
      value: _range,
      onChanged: (JustDateTimeRange range) => setState(() => _range = range),
      locale: demoLocale(widget.scene),
      headerBuilder: demoHeader(widget.scene),
      style: demoStyle(context),
    );
  }
}

class _PlaygroundRangePicker extends StatefulWidget {
  const _PlaygroundRangePicker({
    required this.scene,
    required this.showPresets,
    required this.rangeDays,
    required this.firstDayOfWeek,
  });

  final SceneContext scene;
  final bool showPresets;
  final int rangeDays;
  final int firstDayOfWeek;

  @override
  State<_PlaygroundRangePicker> createState() => _PlaygroundRangePickerState();
}

class _PlaygroundRangePickerState extends State<_PlaygroundRangePicker> {
  late JustDateTimeRange _range = _defaultRange();

  JustDateTimeRange _defaultRange() => JustDateTimeRange(
    start: demoDay(16),
    end: demoDay(16 + widget.rangeDays - 1),
  );

  @override
  void didUpdateWidget(covariant _PlaygroundRangePicker oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.rangeDays != widget.rangeDays) {
      _range = _defaultRange();
    }
  }

  @override
  Widget build(BuildContext context) {
    final Widget picker = JustDateRangePicker(
      value: _range,
      presets: widget.showPresets ? JustDateRangePicker.defaultPresets() : null,
      firstDayOfWeek: widget.firstDayOfWeek,
      locale: demoLocale(widget.scene),
      headerBuilder: demoHeader(widget.scene),
      style: demoStyle(context),
      onChanged: (JustDateTimeRange range) => setState(() => _range = range),
    );
    return ConstrainedBox(
      constraints: const BoxConstraints(maxWidth: 300, maxHeight: 336),
      child: FittedBox(
        fit: .scaleDown,
        alignment: .center,
        child: SizedBox(width: demoCalendarWidth, child: picker),
      ),
    );
  }
}
