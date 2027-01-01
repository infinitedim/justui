// ignore_for_file: implementation_imports
import 'package:flutter/widgets.dart';
import 'package:just_ui_core/src/components/badge/just_badge.dart';
import 'package:just_ui_core/src/components/badge/just_badge_style.dart';
import 'package:just_ui_core/src/components/badge/just_badge_variants.dart';
import 'package:material_ui/material_ui.dart' show Icons;

import '../playground_props.dart';
import '../scene.dart';
import 'display_look.dart';

/// Part 04, badge: two neutral pills, like `KitPart` `badge`.
///
/// Status colors never go on badges (design spec 5.3), so both use the
/// neutral pill: sunken fill and subtle outline in default, surface fill in
/// neobrutalism, where core adds the ink outline itself. Core has no badge
/// theme extension, so the look comes in per instance.
Widget badgeScene(BuildContext context, SceneContext scene) {
  final DisplayLook look = .of(context);
  if (scene.props.isEmpty) {
    return Row(
      mainAxisSize: .min,
      children: <Widget>[
        _pill(look, scene.strings.text('draft')),
        const SizedBox(width: 8),
        _pill(look, 'v2'),
      ],
    );
  }
  return _playgroundBadge(scene);
}

Widget _playgroundBadge(SceneContext scene) {
  final PlaygroundProps props = PlaygroundProps(scene.props);
  final String label = props.text('label', scene.strings.text('draft'));
  final JustBadgeVariant variant = props.choice(
    'variant',
    JustBadgeVariant.values,
    .outline,
  );
  final JustBadgeSize size = props.choice('size', JustBadgeSize.values, .md);
  final bool icon = props.flag('icon');
  final bool dismissible = props.flag('dismissible');
  final bool animated = props.flag('animated');
  final bool isDot = variant == .dot;
  return JustBadge(
    label: isDot ? null : label,
    color: .primary,
    variant: variant,
    size: size,
    leading: !isDot && icon ? const Icon(Icons.label_outline) : null,
    onDismiss: !isDot && dismissible ? () {} : null,
    maxWidth: 200,
    pulse: isDot && animated,
  );
}

JustBadge _pill(DisplayLook look, String label) {
  return JustBadge(
    label: label,
    color: .neutral,
    variant: .outline,
    style: JustBadgeStyle(
      backgroundColor: look.bold ? look.roles.surface : look.roles.sunken,
      foregroundColor: look.roles.textPrimary,
      borderColor: look.roles.borderSubtle,
      borderRadius: const .all(.circular(999)),
      padding: const .symmetric(horizontal: 10),
      textStyle: TextStyle(
        fontSize: 12,
        fontWeight: look.strongWeight,
        color: look.roles.textPrimary,
      ),
    ),
  );
}
