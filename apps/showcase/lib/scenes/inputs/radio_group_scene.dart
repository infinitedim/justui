// ignore_for_file: implementation_imports
import 'package:flutter/widgets.dart';
import 'package:just_ui_core/src/components/radio/just_radio.dart';
import 'package:just_ui_core/src/components/radio/just_radio_group.dart';
import 'package:just_ui_core/src/components/radio/just_radio_style.dart';

import '../playground_props.dart';
import '../scene.dart';

/// Parts 17 and 18, radio and radio-group: the frequency choice, like the shared
/// `radios` renderer of `KitPart` (weekly selected).
///
/// The outer [Semantics] is the React demo's `role="radiogroup"` with its
/// `aria-label`; core's group adds no label of its own.
Widget radioGroupScene(BuildContext context, SceneContext scene) {
  if (scene.props.isNotEmpty) {
    final PlaygroundProps props = PlaygroundProps(scene.props);
    if (props.flag('single')) return _playgroundRadio(scene, props);
    return _playgroundRadioGroup(scene, props);
  }
  return Semantics(
    container: true,
    label: scene.strings.text('frequency'),
    child: _FrequencyGroup(
      options: <String>[
        scene.strings.text('weekly'),
        scene.strings.text('monthly'),
      ],
    ),
  );
}

Widget _playgroundRadio(SceneContext scene, PlaygroundProps props) {
  return Center(
    child: _SingleRadio(
      label: props.text('label', scene.strings.text('weekly')),
      initialSelected: props.flag('selected', fallback: true),
      size: props.choice('size', JustRadioSize.values, .md),
      isDisabled: props.flag('disabled'),
    ),
  );
}

Widget _playgroundRadioGroup(SceneContext scene, PlaygroundProps props) {
  final String selectedValue = props.text('value', 'weekly');
  final int initialIndex = selectedValue == 'monthly' ? 1 : 0;
  return Semantics(
    container: true,
    label: props.text('label', scene.strings.text('frequency')),
    child: Center(
      child: FittedBox(
        fit: .scaleDown,
        child: _FrequencyGroup(
          options: <String>[
            scene.strings.text('weekly'),
            scene.strings.text('monthly'),
          ],
          initialSelected: initialIndex,
          direction: props.choice('direction', Axis.values, .vertical),
          isDisabled: props.flag('disabled'),
        ),
      ),
    ),
  );
}

class _SingleRadio extends StatefulWidget {
  const _SingleRadio({
    required this.label,
    required this.initialSelected,
    required this.size,
    required this.isDisabled,
  });

  final String label;
  final bool initialSelected;
  final JustRadioSize size;
  final bool isDisabled;

  @override
  State<_SingleRadio> createState() => _SingleRadioState();
}

class _SingleRadioState extends State<_SingleRadio> {
  late bool _selected = widget.initialSelected;

  @override
  void didUpdateWidget(_SingleRadio oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.initialSelected != widget.initialSelected) {
      _selected = widget.initialSelected;
    }
  }

  @override
  Widget build(BuildContext context) {
    return JustRadio<bool>(
      value: true,
      groupValue: _selected ? true : null,
      size: widget.size,
      isDisabled: widget.isDisabled,
      onChanged: (bool value) => setState(() => _selected = value),
      label: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 220),
        child: Text(widget.label),
      ),
    );
  }
}

class _FrequencyGroup extends StatefulWidget {
  const _FrequencyGroup({
    required this.options,
    this.initialSelected = 0,
    this.direction = .vertical,
    this.isDisabled = false,
  });

  final List<String> options;
  final int initialSelected;
  final Axis direction;
  final bool isDisabled;

  @override
  State<_FrequencyGroup> createState() => _FrequencyGroupState();
}

class _FrequencyGroupState extends State<_FrequencyGroup> {
  late int _selected = widget.initialSelected;

  @override
  void didUpdateWidget(_FrequencyGroup oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.initialSelected != widget.initialSelected) {
      _selected = widget.initialSelected;
    }
  }

  @override
  Widget build(BuildContext context) {
    return JustRadioGroup<int>(
      value: _selected,
      direction: widget.direction,
      isDisabled: widget.isDisabled,
      onChanged: (int index) => setState(() => _selected = index),
      options: <JustRadioOption<int>>[
        for (int i = 0; i < widget.options.length; i++)
          JustRadioOption<int>(value: i, label: Text(widget.options[i])),
      ],
    );
  }
}
