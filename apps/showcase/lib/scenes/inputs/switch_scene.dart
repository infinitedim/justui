// ignore_for_file: implementation_imports
import 'package:flutter/widgets.dart';
import 'package:just_ui_core/src/components/switch/just_switch.dart';
import 'package:just_ui_core/src/components/switch/just_switch_style.dart';

import '../playground_props.dart';
import '../scene.dart';

/// Part 27, switch: Wi-Fi, on, like `KitPart` `switch`. It toggles like the
/// React demo's native `role="switch"` checkbox.
Widget switchScene(BuildContext context, SceneContext scene) {
  if (scene.props.isNotEmpty) return _playgroundSwitch(scene);
  return _WifiSwitch(label: scene.strings.text('wifi'));
}

Widget _playgroundSwitch(SceneContext scene) {
  final PlaygroundProps props = PlaygroundProps(scene.props);
  return Center(
    child: _WifiSwitch(
      label: props.text('label', scene.strings.text('wifi')),
      initialValue: props.flag('checked', fallback: true),
      size: props.choice('size', JustSwitchSize.values, .md),
      isDisabled: props.flag('disabled'),
      constrainLabel: true,
    ),
  );
}

class _WifiSwitch extends StatefulWidget {
  const _WifiSwitch({
    required this.label,
    this.initialValue = true,
    this.size = .md,
    this.isDisabled = false,
    this.constrainLabel = false,
  });

  final String label;
  final bool initialValue;
  final JustSwitchSize size;
  final bool isDisabled;
  final bool constrainLabel;

  @override
  State<_WifiSwitch> createState() => _WifiSwitchState();
}

class _WifiSwitchState extends State<_WifiSwitch> {
  late bool _on = widget.initialValue;

  @override
  void didUpdateWidget(_WifiSwitch oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.initialValue != widget.initialValue) {
      _on = widget.initialValue;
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
    return JustSwitch(
      value: _on,
      size: widget.size,
      isDisabled: widget.isDisabled,
      onChanged: (bool value) => setState(() => _on = value),
      label: label,
    );
  }
}
