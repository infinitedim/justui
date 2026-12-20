// ignore_for_file: implementation_imports
import 'package:material_ui/material_ui.dart' show Icons;
import 'package:flutter/widgets.dart';
import 'package:just_ui_core/src/components/button/just_icon_button.dart';
import 'package:just_ui_core/src/components/tooltip/just_tooltip.dart';

import '../scene.dart';

/// Part 32, tooltip: an interactive icon button wrapped in [JustTooltip] so
/// the tooltip appears on hover, focus, or long-press instead of sitting open.
Widget tooltipScene(BuildContext context, SceneContext scene) {
  final String label = scene.strings.text('copy');
  return JustTooltip(
    message: label,
    preferredPosition: .right,
    child: JustIconButton(
      icon: const Icon(Icons.copy, size: 16),
      tooltip: label,
      variant: .secondary,
      onPressed: () {},
    ),
  );
}
