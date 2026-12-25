// ignore_for_file: implementation_imports
import 'package:flutter/widgets.dart';
import 'package:just_ui_core/src/components/checkbox/just_checkbox.dart';
import 'package:just_ui_core/src/components/checkbox/just_checkbox_style.dart';

import '../playground_props.dart';
import '../scene.dart';

/// Part 10, checkbox: "Remember this device", checked, like `KitPart`
/// `checkbox`. It toggles like the React demo's native checkbox.
Widget checkboxScene(BuildContext context, SceneContext scene) {
  if (scene.props.isNotEmpty) return _playgroundCheckbox(scene);
  return _RememberCheckbox(label: scene.strings.text('remember'));
}

Widget _playgroundCheckbox(SceneContext scene) {
  final PlaygroundProps props = PlaygroundProps(scene.props);
  final bool indeterminate = props.flag('indeterminate');
  final bool checked = props.flag('checked', fallback: true);
  return Center(
    child: _RememberCheckbox(
      label: props.text('label', scene.strings.text('remember')),
      initialValue: indeterminate ? null : checked,
      size: props.choice('size', JustCheckboxSize.values, .md),
      isDisabled: props.flag('disabled'),
      constrainLabel: true,
    ),
  );
}

class _RememberCheckbox extends StatefulWidget {
  const _RememberCheckbox({
    required this.label,
    this.initialValue = true,
    this.size = .md,
    this.isDisabled = false,
    this.constrainLabel = false,
  });

  final String label;
  final bool? initialValue;
  final JustCheckboxSize size;
  final bool isDisabled;
  final bool constrainLabel;

  @override
  State<_RememberCheckbox> createState() => _RememberCheckboxState();
}

class _RememberCheckboxState extends State<_RememberCheckbox> {
  late bool? _checked = widget.initialValue;

  @override
  void didUpdateWidget(_RememberCheckbox oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.initialValue != widget.initialValue) {
      _checked = widget.initialValue;
    }
  }

  @override
  Widget build(BuildContext context) {
    final Widget label = widget.constrainLabel
        ? ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 220),
            child: Text(widget.label),
          )
        : Text(widget.label);
    return JustCheckbox(
      value: _checked,
      size: widget.size,
      isDisabled: widget.isDisabled,
      onChanged: (bool? value) => setState(() => _checked = value ?? false),
      label: label,
    );
  }
}
