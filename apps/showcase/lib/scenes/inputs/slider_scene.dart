// ignore_for_file: implementation_imports
import 'dart:math' as math;

import 'package:flutter/widgets.dart';
import 'package:just_ui_core/just_ui_core.dart';
import 'package:just_ui_core/src/components/slider/just_slider.dart';

import '../playground_props.dart';
import '../scene.dart';

/// Part slider: the volume control at 60%, like `KitPart` `slider`
/// (the React `KitSlider` default value). The 220 px cap is the demo's
/// `max-w-55`.
Widget sliderScene(BuildContext context, SceneContext scene) {
  if (scene.props.isNotEmpty) return _playgroundSlider(scene);
  return ConstrainedBox(
    constraints: const BoxConstraints(maxWidth: 220),
    child: _VolumeSlider(label: scene.strings.text('volume')),
  );
}

Widget _playgroundSlider(SceneContext scene) {
  final PlaygroundProps props = PlaygroundProps(scene.props);
  final int divisions = props.integer('divisions', 0, min: 0, max: 10);
  return ConstrainedBox(
    constraints: const BoxConstraints(maxWidth: 240),
    child: _PlaygroundSliderWidget(
      label: props.text('label', scene.strings.text('volume')),
      isRange: props.text('mode', 'single') == 'range',
      size: props.choice('size', JustSliderSize.values, .md),
      initialValue: props.number('value', 60, min: 0, max: 100),
      divisions: divisions > 0 ? divisions : null,
      showTooltip: props.flag('showTooltip'),
      disabled: props.flag('disabled'),
    ),
  );
}

class _VolumeSlider extends StatefulWidget {
  const _VolumeSlider({required this.label});

  final String label;

  @override
  State<_VolumeSlider> createState() => _VolumeSliderState();
}

class _VolumeSliderState extends State<_VolumeSlider> {
  double _value = 60;

  @override
  Widget build(BuildContext context) {
    final TextStyle labelStyle = context.justTypo.bodySm.copyWith(
      fontWeight: .w600,
      color: context.justColors.textPrimary,
    );
    final String percent = '${_value.round()}%';
    return Column(
      mainAxisSize: .min,
      crossAxisAlignment: .stretch,
      children: <Widget>[
        // Like the React demo, the visible percentage is not announced on
        // its own: the slider reports the label and formatted value.
        ExcludeSemantics(
          child: Row(
            mainAxisAlignment: .spaceBetween,
            children: <Widget>[
              Text(widget.label, style: labelStyle),
              Text(
                percent,
                style: labelStyle.copyWith(
                  fontFeatures: const <FontFeature>[.tabularFigures()],
                ),
              ),
            ],
          ),
        ),
        JustSlider(
          value: _value,
          min: 0,
          max: 100,
          semanticLabel: widget.label,
          semanticFormatterCallback: (double v) => '${v.round()}%',
          onChanged: (double value) => setState(() => _value = value),
        ),
      ],
    );
  }
}

class _PlaygroundSliderWidget extends StatefulWidget {
  const _PlaygroundSliderWidget({
    required this.label,
    required this.isRange,
    required this.size,
    required this.initialValue,
    required this.divisions,
    required this.showTooltip,
    required this.disabled,
  });

  final String label;
  final bool isRange;
  final JustSliderSize size;
  final double initialValue;
  final int? divisions;
  final bool showTooltip;
  final bool disabled;

  @override
  State<_PlaygroundSliderWidget> createState() =>
      _PlaygroundSliderWidgetState();
}

class _PlaygroundSliderWidgetState extends State<_PlaygroundSliderWidget> {
  late double _value = widget.initialValue;
  late JustRangeValues _range = _defaultRange();

  JustRangeValues _defaultRange() =>
      JustRangeValues(math.min(20.0, widget.initialValue), widget.initialValue);

  @override
  void didUpdateWidget(covariant _PlaygroundSliderWidget oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.initialValue != widget.initialValue ||
        oldWidget.isRange != widget.isRange) {
      _value = widget.initialValue;
      _range = _defaultRange();
    }
  }

  Widget _buildHeader(BuildContext context, String readout) {
    final TextStyle labelStyle = context.justTypo.bodySm.copyWith(
      fontWeight: .w600,
      color: context.justColors.textPrimary,
    );
    return ExcludeSemantics(
      child: Row(
        mainAxisAlignment: .spaceBetween,
        children: <Widget>[
          Flexible(
            child: Text(widget.label, overflow: .ellipsis, style: labelStyle),
          ),
          Text(
            readout,
            style: labelStyle.copyWith(
              fontFeatures: const <FontFeature>[.tabularFigures()],
            ),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final String readout = widget.isRange
        ? '${_range.start.round()}% - ${_range.end.round()}%'
        : '${_value.round()}%';
    final Widget slider = widget.isRange
        ? JustSlider.range(
            rangeValues: _range,
            min: 0,
            max: 100,
            divisions: widget.divisions,
            showTooltip: widget.showTooltip,
            size: widget.size,
            semanticLabel: widget.label,
            semanticFormatterCallback: (double v) => '${v.round()}%',
            onRangeChanged: widget.disabled
                ? null
                : (JustRangeValues values) => setState(() => _range = values),
          )
        : JustSlider(
            value: _value,
            min: 0,
            max: 100,
            divisions: widget.divisions,
            showTooltip: widget.showTooltip,
            size: widget.size,
            semanticLabel: widget.label,
            semanticFormatterCallback: (double v) => '${v.round()}%',
            onChanged: widget.disabled
                ? null
                : (double value) => setState(() => _value = value),
          );
    return Column(
      mainAxisSize: .min,
      crossAxisAlignment: .stretch,
      children: <Widget>[_buildHeader(context, readout), slider],
    );
  }
}
