// ignore_for_file: implementation_imports
import 'dart:math' as math;

import 'package:flutter/widgets.dart';
import 'package:material_ui/material_ui.dart' show Icons;
import 'package:just_ui_core/just_ui_core.dart';
import 'package:just_ui_core/src/components/button/just_button.dart';
import 'package:just_ui_core/src/components/button/just_button_variants.dart';

import '../playground_props.dart';
import '../scene.dart';

/// Part 07, button: one primary action, like `KitPart` `button`.
///
/// The Row keeps the button at its content width: core's button fills any
/// bounded width it is given, as it would in a user's own Row.
Widget buttonScene(BuildContext context, SceneContext scene) {
  if (scene.props.isNotEmpty) return _playgroundButton(context, scene);
  return Row(
    mainAxisSize: .min,
    children: <Widget>[
      JustButton(label: scene.strings.text('saveChanges'), onPressed: () {}),
    ],
  );
}

const double _contentWidth = 272;

Widget _playgroundButton(BuildContext context, SceneContext scene) {
  final PlaygroundProps props = PlaygroundProps(scene.props);
  final bool fullWidth = props.flag('fullWidth');
  final JustButton button = JustButton(
    label: props.text('label', scene.strings.text('saveChanges')),
    variant: props.choice('variant', JustButtonVariant.values, .primary),
    size: props.choice('size', JustButtonSize.values, .md),
    isLoading: props.flag('loading'),
    isDisabled: props.flag('disabled'),
    isFullWidth: fullWidth,
    leading: _icon(props.text('leading', 'none')),
    trailing: _icon(props.text('trailing', 'none')),
    onPressed: () {},
  );
  return Center(
    child: SizedBox(
      width: 280,
      child: SingleChildScrollView(
        scrollDirection: .horizontal,
        padding: const EdgeInsets.all(4),
        child: ConstrainedBox(
          constraints: const BoxConstraints(minWidth: _contentWidth),
          child: Row(
            mainAxisSize: .min,
            mainAxisAlignment: .center,
            children: <Widget>[
              if (fullWidth)
                SizedBox(width: _fullWidth(context, button), child: button)
              else
                button,
            ],
          ),
        ),
      ),
    ),
  );
}

// Full width keeps the sample container bounded, with horizontal scrolling
// for labels that are wider than the fixed host (including icon spacing).
double _fullWidth(BuildContext context, JustButton button) {
  if (button.isLoading) return _contentWidth;
  final JustTypographyScheme typography = context.justTypo;
  final JustSpacingScheme spacing = context.justSpacing;
  final (
    TextStyle style,
    double padding,
    double iconSize,
  ) = switch (button.size) {
    .xs => (typography.caption, spacing.sm, 14.0),
    .sm => (typography.bodySm, spacing.md, 16.0),
    .md => (typography.bodyMd, spacing.lg, 18.0),
    .lg => (typography.bodyLg, spacing.xl, 20.0),
    .xl => (typography.headingSm, spacing.xxl, 22.0),
  };
  final TextPainter painter = TextPainter(
    text: TextSpan(
      text: button.label,
      style: style.copyWith(fontWeight: .w700),
    ),
    textDirection: Directionality.of(context),
    textScaler: MediaQuery.textScalerOf(context),
    maxLines: 1,
  )..layout();
  final int icons =
      (button.leading != null || button.variant == .destructive ? 1 : 0) +
      (button.trailing != null ? 1 : 0);
  final double textWidth = painter.width;
  painter.dispose();
  final double width =
      textWidth +
      icons * (iconSize + spacing.sm) +
      2 * (padding + context.justPresetTokens.containerBorderWidth);
  return math.max(_contentWidth, width.ceilToDouble());
}

Widget? _icon(String name) => switch (name) {
  'add' => const Icon(Icons.add),
  'arrowForward' => const Icon(Icons.arrow_forward),
  _ => null,
};
