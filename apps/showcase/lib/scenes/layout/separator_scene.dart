// ignore_for_file: implementation_imports
import 'dart:math' as math;

import 'package:flutter/widgets.dart';
import 'package:just_ui_core/just_ui_core.dart';
import 'package:just_ui_core/src/components/separator/just_separator.dart';

import '../playground_props.dart';
import '../scene.dart';

/// Part separator: a vertical rule between the first two tab labels, like
/// `KitPart` `separator`.
Widget separatorScene(BuildContext context, SceneContext scene) {
  if (scene.props.isNotEmpty) return _playgroundSeparator(context, scene);
  final List<String> tabs = scene.strings.list('tabs');
  final TextStyle label = context.justTypo.bodySm.copyWith(
    color: context.justColors.textPrimary,
    fontWeight: .w500,
  );
  final double gap = context.justSpacing.md;
  return Row(
    mainAxisSize: .min,
    children: <Widget>[
      Text(tabs.isNotEmpty ? tabs[0] : '', style: label),
      SizedBox(width: gap),
      // h-5 of the docs demo.
      const JustSeparator(direction: .vertical, height: 20),
      SizedBox(width: gap),
      Text(tabs.length > 1 ? tabs[1] : '', style: label),
    ],
  );
}

Widget _playgroundSeparator(BuildContext context, SceneContext scene) {
  final PlaygroundProps props = PlaygroundProps(scene.props);
  final Axis direction = props.choice('direction', Axis.values, .vertical);
  final double thickness = props.number('thickness', 1.0, min: 1.0, max: 4.0);
  final bool showLabel = props.flag('showLabel');
  final String? centerLabel = showLabel ? props.text('label', 'OR') : null;
  final List<String> tabs = scene.strings.list('tabs');
  final TextStyle tabStyle = context.justTypo.bodySm.copyWith(
    color: context.justColors.textPrimary,
    fontWeight: .w500,
  );
  final double gap = context.justSpacing.md;
  final Widget start = Text(tabs.isNotEmpty ? tabs[0] : '', style: tabStyle);
  final Widget end = Text(tabs.length > 1 ? tabs[1] : '', style: tabStyle);
  if (direction == .vertical) {
    return _verticalSeparator(start, end, gap, thickness, centerLabel);
  }
  return _horizontalSeparator(context, start, end, gap, thickness, centerLabel);
}

Widget _verticalSeparator(
  Widget start,
  Widget end,
  double gap,
  double thickness,
  String? centerLabel,
) {
  final double? width = centerLabel == null
      ? null
      : math.min(108.0, math.max(40.0, centerLabel.length * 8.5 + 16.0));
  final double height = centerLabel == null
      ? 20.0
      : (centerLabel.length > 10 ? 180.0 : 96.0);
  return Row(
    mainAxisSize: .min,
    children: <Widget>[
      start,
      SizedBox(width: gap),
      JustSeparator(
        direction: .vertical,
        thickness: thickness,
        label: centerLabel,
        width: width,
        height: height,
      ),
      SizedBox(width: gap),
      end,
    ],
  );
}

Widget _horizontalSeparator(
  BuildContext context,
  Widget start,
  Widget end,
  double gap,
  double thickness,
  String? centerLabel,
) {
  final double sepWidth = _measureHorizontalWidth(context, centerLabel);
  final Widget line = JustSeparator(
    direction: .horizontal,
    thickness: thickness,
    label: centerLabel,
    width: sepWidth,
  );
  return Column(
    mainAxisSize: .min,
    children: <Widget>[
      start,
      SizedBox(height: gap),
      SizedBox(
        width: 260,
        child: SingleChildScrollView(
          scrollDirection: .horizontal,
          child: ConstrainedBox(
            constraints: const BoxConstraints(minWidth: 260),
            child: Center(child: line),
          ),
        ),
      ),
      SizedBox(height: gap),
      end,
    ],
  );
}

// Measures wide center labels so JustSeparator's internal Row never overflows.
double _measureHorizontalWidth(BuildContext context, String? label) {
  if (label == null) return 240.0;
  final TextPainter painter = TextPainter(
    text: TextSpan(
      text: label,
      style: context.justTypo.caption.copyWith(
        color: context.justColors.textSecondary,
      ),
    ),
    textDirection: Directionality.of(context),
    textScaler: MediaQuery.textScalerOf(context),
    maxLines: 1,
  )..layout();
  final double measured = painter.width + 2 * context.justSpacing.sm + 48.0;
  painter.dispose();
  return math.max(240.0, measured.ceilToDouble());
}
