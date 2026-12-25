// ignore_for_file: implementation_imports
import 'package:flutter/widgets.dart';
import 'package:just_ui_core/src/components/toggle/just_toggle.dart';
import 'package:just_ui_core/src/components/toggle/just_toggle_variants.dart';
import 'package:material_ui/material_ui.dart' show Icons;

import '../playground_props.dart';
import '../scene.dart';

/// Part 09, toggle: one icon toggle for bold text, pressed by default, like
/// `KitPart` `toggle` (`KitToggle`, `defaultPressed = true`).
///
/// The Row keeps the toggle at its content width: core's toggle centers its
/// child in any bounded width it is given.
Widget toggleScene(BuildContext context, SceneContext scene) {
  if (scene.props.isNotEmpty) return _playgroundToggle(scene);
  return Row(
    mainAxisSize: .min,
    children: <Widget>[_BoldToggle(label: scene.strings.text('bold'))],
  );
}

Widget _playgroundToggle(SceneContext scene) {
  final PlaygroundProps props = PlaygroundProps(scene.props);
  return Center(
    child: Row(
      mainAxisSize: .min,
      children: <Widget>[
        _BoldToggle(
          label: props.text('label', scene.strings.text('bold')),
          initialSelected: props.flag('selected', fallback: true),
          size: props.choice('size', JustToggleSize.values, .md),
          enabled: props.flag('enabled', fallback: true),
        ),
      ],
    ),
  );
}

/// The toggle keeps its own pressed state, as the React demo does.
class _BoldToggle extends StatefulWidget {
  const _BoldToggle({
    required this.label,
    this.initialSelected = true,
    this.size = .md,
    this.enabled = true,
  });

  final String label;
  final bool initialSelected;
  final JustToggleSize size;
  final bool enabled;

  @override
  State<_BoldToggle> createState() => _BoldToggleState();
}

class _BoldToggleState extends State<_BoldToggle> {
  late bool _pressed = widget.initialSelected;

  @override
  void didUpdateWidget(_BoldToggle oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.initialSelected != widget.initialSelected) {
      _pressed = widget.initialSelected;
    }
  }

  @override
  Widget build(BuildContext context) {
    return JustToggle(
      selected: _pressed,
      enabled: widget.enabled,
      size: widget.size,
      onPressed: () => setState(() => _pressed = !_pressed),
      // The icon supplies the name to the toggle's own semantics node and
      // reads its text color to follow the pressed state.
      child: Builder(
        builder: (BuildContext context) => Icon(
          Icons.format_bold,
          size: 16,
          color: DefaultTextStyle.of(context).style.color,
          semanticLabel: widget.label,
        ),
      ),
    );
  }
}
