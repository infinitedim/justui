// ignore_for_file: implementation_imports
import 'package:flutter/widgets.dart';
import 'package:just_ui_core/just_ui_core.dart';
import 'package:just_ui_core/src/components/skeleton/just_skeleton.dart';
import 'package:just_ui_core/src/components/skeleton/just_skeleton_style.dart';

import '../../theme/ink_paper_theme.dart';
import '../playground_props.dart';
import '../scene.dart';
import 'display_look.dart';

/// Part 25, skeleton: a circle and two bars, like `KitPart` `skeleton`.
///
/// Static, as in the React demo. Placeholders carry no content, so they stay
/// out of the semantics tree (`aria-hidden` in React).
const JustSkeletonStyle _static = JustSkeletonStyle(duration: .zero);

enum _SkeletonShape { composite, circle, rect, text }

enum _SkeletonSize { sm, md, lg }

Widget skeletonScene(BuildContext context, SceneContext scene) {
  if (scene.props.isEmpty) {
    return ExcludeSemantics(
      child: Row(
        mainAxisSize: .min,
        children: <Widget>[
          const JustSkeleton.circle(size: 40, style: _static),
          const SizedBox(width: 12),
          // Up to 150 px, narrower in a tight stage: the second bar keeps
          // two thirds of the first.
          Flexible(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 150),
              child: const Column(
                mainAxisSize: .min,
                crossAxisAlignment: .start,
                children: <Widget>[
                  JustSkeleton.rect(
                    width: .infinity,
                    height: 12,
                    style: _static,
                  ),
                  SizedBox(height: 8),
                  FractionallySizedBox(
                    widthFactor: 2 / 3,
                    child: JustSkeleton.rect(
                      width: .infinity,
                      height: 12,
                      style: _static,
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
  return _playgroundSkeleton(context, scene);
}

Widget _playgroundSkeleton(BuildContext context, SceneContext scene) {
  final PlaygroundProps props = PlaygroundProps(scene.props);
  final _SkeletonShape shape = props.choice<_SkeletonShape>(
    'shape',
    _SkeletonShape.values,
    .composite,
  );
  final _SkeletonSize size = props.choice<_SkeletonSize>(
    'size',
    _SkeletonSize.values,
    .md,
  );
  final int count = props.integer('count', 2, min: 1, max: 4);
  final bool loading = props.flag('loading', fallback: true);
  final bool animated = props.flag('animated');
  final JustSkeletonStyle style = animated
      ? const JustSkeletonStyle()
      : _static;
  final double circleSize = switch (size) {
    .sm => 32,
    .md => 40,
    .lg => 56,
  };
  final double barHeight = switch (size) {
    .sm => 10,
    .md => 12,
    .lg => 16,
  };
  final double rectHeight = switch (size) {
    .sm => 48,
    .md => 72,
    .lg => 96,
  };
  if (!loading) {
    return _loadedSkeleton(
      context,
      look: .of(context),
      shape: shape,
      circleSize: circleSize,
      rectHeight: rectHeight,
      count: count,
      title: scene.strings.text('files'),
    );
  }
  return ExcludeSemantics(
    child: _loadingSkeleton(
      shape: shape,
      circleSize: circleSize,
      barHeight: barHeight,
      rectHeight: rectHeight,
      count: count,
      style: style,
    ),
  );
}

Widget _loadingBar(
  _SkeletonShape shape,
  double height,
  JustSkeletonStyle style,
) {
  return shape == .text
      ? JustSkeleton.text(width: .infinity, height: height, style: style)
      : JustSkeleton.rect(width: .infinity, height: height, style: style);
}

Widget _loadingSkeleton({
  required _SkeletonShape shape,
  required double circleSize,
  required double barHeight,
  required double rectHeight,
  required int count,
  required JustSkeletonStyle style,
}) {
  if (shape == .circle) {
    return JustSkeleton.circle(size: circleSize, style: style);
  }
  if (shape == .rect) {
    return JustSkeleton.rect(width: 180, height: rectHeight, style: style);
  }
  final Widget bars = Flexible(
    child: ConstrainedBox(
      constraints: const BoxConstraints(maxWidth: 150),
      child: Column(
        mainAxisSize: .min,
        crossAxisAlignment: .start,
        children: <Widget>[
          for (int i = 0; i < count; i++) ...<Widget>[
            if (i > 0) const SizedBox(height: 8),
            if (i == count - 1 && i > 0)
              FractionallySizedBox(
                widthFactor: 2 / 3,
                child: _loadingBar(shape, barHeight, style),
              )
            else
              _loadingBar(shape, barHeight, style),
          ],
        ],
      ),
    ),
  );
  if (shape == .text) {
    return Row(mainAxisSize: .min, children: <Widget>[bars]);
  }
  return Row(
    mainAxisSize: .min,
    children: <Widget>[
      JustSkeleton.circle(size: circleSize, style: style),
      const SizedBox(width: 12),
      bars,
    ],
  );
}

Widget _loadedAvatar(DisplayLook look, double circleSize) {
  return Container(
    width: circleSize,
    height: circleSize,
    decoration: BoxDecoration(
      color: look.roles.sunken,
      shape: .circle,
      border: .all(color: look.containerBorder, width: look.line),
    ),
    alignment: .center,
    child: Text(
      'JU',
      style: TextStyle(
        fontSize: 12,
        fontWeight: .w700,
        color: look.roles.textPrimary,
      ),
    ),
  );
}

Widget _loadedSkeleton(
  BuildContext context, {
  required DisplayLook look,
  required _SkeletonShape shape,
  required double circleSize,
  required double rectHeight,
  required int count,
  required String title,
}) {
  if (shape == .circle) return _loadedAvatar(look, circleSize);
  if (shape == .rect) return _loadedRect(context, look, rectHeight, title);
  final Widget lines = _loadedLines(look, count, title);
  if (shape == .text) return lines;
  return Row(
    mainAxisSize: .min,
    children: <Widget>[
      _loadedAvatar(look, circleSize),
      const SizedBox(width: 12),
      Flexible(child: lines),
    ],
  );
}

Widget _loadedRect(
  BuildContext context,
  DisplayLook look,
  double rectHeight,
  String title,
) => Container(
  width: 180,
  height: rectHeight,
  decoration: BoxDecoration(
    color: look.roles.surface,
    borderRadius: look.tokens.resolveBorderRadius(context.justRadius),
    border: .all(color: look.containerBorder, width: look.line),
  ),
  alignment: .center,
  child: Text(
    title,
    style: TextStyle(
      fontSize: 14,
      fontWeight: .w600,
      color: look.roles.textPrimary,
    ),
  ),
);

Widget _loadedLines(DisplayLook look, int count, String title) => Column(
  mainAxisSize: .min,
  crossAxisAlignment: .start,
  children: <Widget>[
    for (int i = 0; i < count; i++) ...<Widget>[
      if (i > 0) const SizedBox(height: 4),
      Text(
        i == 0 ? title : 'lib/widgets/skeleton',
        overflow: .ellipsis,
        style: i == 0
            ? TextStyle(
                fontSize: 14,
                fontWeight: .w600,
                color: look.roles.textPrimary,
              )
            : TextStyle(
                fontFamily: InkPaperTheme.monoFontFamily,
                fontSize: 12,
                color: look.roles.textSecondary,
              ),
      ),
    ],
  ],
);
