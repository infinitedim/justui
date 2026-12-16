import 'package:flutter/widgets.dart';
import 'package:just_ui_core/src/theme/preset_tokens.dart';
import 'package:just_ui_tokens/just_ui_tokens.dart'
    show JustColorScheme, JustMotionProfile;

import '../../theme/theme_provider.dart';

/// A decorator widget that draws a focus ring around its child with smooth animation.
class const FocusIndicator({
  required final bool isFocused,
  required final BorderRadius borderRadius,
  required final Widget child,
  super.key,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final JustColorScheme colors = context.justColors;
    final JustMotionProfile animations = context.justMotion;
    final JustPresetTokens presetTokens = context.justPresetTokens;
    final bool disableAnimations = MediaQuery.disableAnimationsOf(context);

    final double strokeWidth = MediaQuery.highContrastOf(context)
        ? 3.0
        : presetTokens.focusRingWidth;

    return TweenAnimationBuilder<double>(
      duration: disableAnimations
          ? Duration.zero
          : presetTokens.resolveFocusTransitionDuration(animations),
      tween: Tween<double>(begin: 0.0, end: isFocused ? 1.0 : 0.0),
      builder: (BuildContext context, double value, Widget? child) {
        return CustomPaint(
          foregroundPainter: value > 0.001
              ? _FocusRingPainter(
                  color: colors.focusRing.withValues(alpha: value),
                  borderRadius: borderRadius,
                  strokeWidth: strokeWidth,
                  gap: presetTokens.focusRingGap,
                )
              : null,
          child: child,
        );
      },
      child: child,
    );
  }
}

class const _FocusRingPainter({
  required final Color color,
  required final BorderRadius borderRadius,
  required final double strokeWidth,
  required final double gap,
}) extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final Paint paint = Paint()
      ..color = color
      ..style = .stroke
      ..strokeWidth = strokeWidth;

    final double offset = gap + strokeWidth / 2;
    final Rect rect = .fromLTWH(
      -offset,
      -offset,
      size.width + (offset * 2),
      size.height + (offset * 2),
    );
    final RRect rrect = .fromRectAndCorners(
      rect,
      topLeft: borderRadius.topLeft + .circular(offset),
      topRight: borderRadius.topRight + .circular(offset),
      bottomLeft: borderRadius.bottomLeft + .circular(offset),
      bottomRight: borderRadius.bottomRight + .circular(offset),
    );

    canvas.drawRRect(rrect, paint);
  }

  @override
  bool shouldRepaint(covariant _FocusRingPainter oldDelegate) {
    return oldDelegate.color != color ||
        oldDelegate.borderRadius != borderRadius ||
        oldDelegate.strokeWidth != strokeWidth ||
        oldDelegate.gap != gap;
  }
}
