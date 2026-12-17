// justui-meta: registry=7ae778b09dc9c33bcea1a614283c250d36d84784116bbba8f045b91c6ae78129 local=f6b1f5583843f4224f58c6ff3edc93c2e238bdceb2412864d21e83be15dd40f9
import 'package:flutter/widgets.dart';
import 'package:sandbox/core/just_ui_core.dart';

/// A decorator widget that draws a focus ring around its child with smooth animation.
class FocusIndicator extends StatelessWidget {
  final bool isFocused;

  final BorderRadius borderRadius;

  final Widget child;

  /// Keeps the ring visible when a viewport clips the child's outer bounds.
  final bool drawInside;

  const FocusIndicator({
    required this.isFocused,
    required this.borderRadius,
    required this.child,
    this.drawInside = false,
    super.key,
  });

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
                  drawInside: drawInside,
                )
              : null,
          child: child,
        );
      },
      child: child,
    );
  }
}

class _FocusRingPainter extends CustomPainter {
  final Color color;
  final BorderRadius borderRadius;
  final double strokeWidth;
  final double gap;
  final bool drawInside;

  const _FocusRingPainter({
    required this.color,
    required this.borderRadius,
    required this.strokeWidth,
    required this.gap,
    required this.drawInside,
  });

  @override
  void paint(Canvas canvas, Size size) {
    final Paint paint = Paint()
      ..color = color
      ..style = .stroke
      ..strokeWidth = strokeWidth;

    final double offset = gap + strokeWidth / 2;
    final RRect base = borderRadius.toRRect(Offset.zero & size);
    final RRect rrect = drawInside
        ? base.deflate(offset)
        : base.inflate(offset);

    canvas.drawRRect(rrect, paint);
  }

  @override
  bool shouldRepaint(covariant _FocusRingPainter oldDelegate) {
    return oldDelegate.color != color ||
        oldDelegate.borderRadius != borderRadius ||
        oldDelegate.strokeWidth != strokeWidth ||
        oldDelegate.gap != gap ||
        oldDelegate.drawInside != drawInside;
  }
}
