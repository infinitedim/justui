// ignore_for_file: implementation_imports
import 'package:material_ui/material_ui.dart' show Icons;
import 'package:flutter/widgets.dart';
import 'package:just_ui_core/src/components/button/just_icon_button.dart';
import 'package:just_ui_core/src/components/tooltip/just_tooltip.dart';
import 'package:just_ui_core/src/components/tooltip/just_tooltip_style.dart';
import 'package:just_ui_core/src/components/tooltip/just_tooltip_variants.dart';

import '../playground_props.dart';
import '../scene.dart';

/// Part 32, tooltip: an interactive icon button wrapped in [JustTooltip] so
/// the tooltip appears on hover, focus, or long-press instead of sitting open.
Widget tooltipScene(BuildContext context, SceneContext scene) {
  final String defaultLabel = scene.strings.text('copy');
  if (scene.props.isEmpty) {
    return JustTooltip(
      message: defaultLabel,
      preferredPosition: .right,
      child: JustIconButton(
        icon: const Icon(Icons.copy, size: 16),
        tooltip: defaultLabel,
        variant: .secondary,
        onPressed: () {},
      ),
    );
  }
  final PlaygroundProps props = PlaygroundProps(scene.props);
  final String message = props.text('message', defaultLabel);
  final TooltipPosition position = props.choice(
    'preferredPosition',
    TooltipPosition.values,
    .top,
  );
  final double maxWidth = position == .left || position == .right
      ? 120.0
      : 240.0;
  return Center(
    child: JustTooltip(
      message: message,
      preferredPosition: position,
      style: JustTooltipStyle(maxWidth: maxWidth),
      child: JustIconButton(
        icon: const Icon(Icons.copy, size: 16),
        tooltip: message,
        variant: .secondary,
        onPressed: () {},
      ),
    ),
  );
}
