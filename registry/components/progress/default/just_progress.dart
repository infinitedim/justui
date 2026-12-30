import 'dart:math' as math;

import 'package:flutter/widgets.dart';
import 'package:just_ui_tokens/just_ui_tokens.dart';

import '../../theme/theme_data.dart';
import '../../theme/theme_data_material.dart';
import '../../theme/theme_provider.dart';
import '../../theme/preset_tokens.dart';
import 'just_progress_style.dart';
import 'just_progress_theme.dart';
import 'just_progress_variants.dart';

/// A custom progress indicator supporting linear and circular shapes,
/// with determinate and indeterminate states.
class JustProgress extends StatefulWidget {
  /// The current value of the progress (between [min] and [max]).
  /// If null, the progress indicator runs in an indeterminate loop.
  final double? value;

  /// The minimum value of the progress. Defaults to 0.0.
  final double min;

  /// The maximum value of the progress. Defaults to 1.0.
  final double max;

  /// The size classification.
  final JustProgressSize size;

  /// The visual shape variant (linear or circular).
  final JustProgressVariant variant;

  /// Whether to show the percentage or custom label.
  final bool showLabel;

  /// Custom label text override. If null, displays the percentage (e.g. "60%").
  final String? label;

  /// Per-instance style overrides.
  final JustProgressStyle? style;

  /// Custom animation duration for value transitions.
  final Duration? animationDuration;

  /// Default constructor creating a linear progress indicator.
  const JustProgress({
    super.key,
    this.value,
    this.min = 0.0,
    this.max = 1.0,
    this.size = .md,
    this.showLabel = false,
    this.label,
    this.style,
    this.animationDuration,
  }) : variant = .linear;

  /// Named constructor creating a circular progress indicator.
  const JustProgress.circular({
    super.key,
    this.value,
    this.min = 0.0,
    this.max = 1.0,
    this.size = .md,
    this.showLabel = false,
    this.label,
    this.style,
    this.animationDuration,
  }) : variant = .circular;

  @override
  State<JustProgress> createState() => _JustProgressState();
}

class _JustProgressState extends State<JustProgress>
    with SingleTickerProviderStateMixin {
  AnimationController? _indeterminateController;
  bool _disableAnimations = false;
  Duration _indeterminateDuration = JustDuration.slower;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final JustMotionProfile motion = context.justMotion;
    _disableAnimations =
        motion.slower == .zero ||
        (MediaQuery.maybeDisableAnimationsOf(context) ?? false);
    _indeterminateDuration = motion.slower;
    _updateAnimationController();
  }

  @override
  void didUpdateWidget(covariant JustProgress oldWidget) {
    super.didUpdateWidget(oldWidget);
    _updateAnimationController();
  }

  void _updateAnimationController() {
    if (widget.value == null) {
      final AnimationController controller = _indeterminateController ??=
          AnimationController(
            vsync: this,
            duration: _indeterminateDuration == .zero
                ? JustDuration.slower
                : _indeterminateDuration,
          );
      if (_disableAnimations) {
        controller.stop();
        controller.value = 0.25;
      } else {
        controller.duration = _indeterminateDuration;
        if (!controller.isAnimating) {
          controller.repeat();
        }
      }
    } else {
      _indeterminateController?.dispose();
      _indeterminateController = null;
    }
  }

  @override
  void dispose() {
    _indeterminateController?.dispose();
    super.dispose();
  }

  double get _fraction {
    if (widget.value == null) return 0.0;
    final double val = widget.value!;
    final double range = widget.max - widget.min;
    if (range <= 0) return 0.0;
    return ((val - widget.min) / range).clamp(0.0, 1.0);
  }

  String get _resolvedLabel {
    if (widget.label != null) return widget.label!;
    return '${(_fraction * 100).round()}%';
  }

  @override
  Widget build(BuildContext context) {
    final JustPresetTokens presetTokens = context.justPresetTokens;
    final JustProgressTheme? progressTheme = context
        .justThemeExtension<JustProgressTheme>();
    final JustProgressStyle? themeStyle = progressTheme?.style;

    final JustColorScheme colors = context.justColors;
    final JustSpacingScheme spacing = context.justSpacing;
    final JustRadiusScheme radius = context.justRadius;
    final JustTypographyScheme typography = context.justTypo;
    final JustMotionProfile motion = context.justMotion;

    // Resolve Style Properties
    final Color finalTrackColor =
        widget.style?.trackColor ?? themeStyle?.trackColor ?? colors.sunken;

    final Color finalFillColor =
        widget.style?.fillColor ?? themeStyle?.fillColor ?? colors.inverse;

    final Color finalLabelColor =
        widget.style?.labelColor ??
        themeStyle?.labelColor ??
        colors.textPrimary;

    // Build semantics
    return Semantics(
      container: true,
      label: 'Progress indicator',
      value: widget.value != null ? _resolvedLabel : 'Loading',
      child: widget.variant == .linear
          ? _buildLinear(
              context,
              colors,
              spacing,
              radius,
              typography,
              motion,
              presetTokens,
              finalTrackColor,
              finalFillColor,
              finalLabelColor,
            )
          : _buildCircular(
              context,
              colors,
              spacing,
              radius,
              typography,
              motion,
              presetTokens,
              finalTrackColor,
              finalFillColor,
              finalLabelColor,
            ),
    );
  }

  Widget _buildLinear(
    BuildContext context,
    JustColorScheme colors,
    JustSpacingScheme spacing,
    JustRadiusScheme radius,
    JustTypographyScheme typography,
    JustMotionProfile motion,
    JustPresetTokens presetTokens,
    Color trackBg,
    Color fillBg,
    Color labelColor,
  ) {
    // Resolve height based on size
    double height;
    switch (widget.size) {
      case .sm:
        height = 4.0;
        break;
      case .md:
        height = 8.0;
        break;
      case .lg:
        height = 12.0;
        break;
    }

    final BorderRadius defaultRadius = presetTokens.resolveBorderRadius(
      radius,
      isPill: true,
    );
    final BorderRadius finalRadius =
        widget.style?.borderRadius ??
        themeStyleBorderRadius(context) ??
        defaultRadius;

    final double borderWidth = height <= 4.0 ? 0.5 : 1.0;

    final Widget bar = Container(
      height: height,
      decoration: BoxDecoration(
        color: trackBg,
        border: .all(
          color: presetTokens.resolveControlBorderColor(colors),
          width: borderWidth,
        ),
        borderRadius: finalRadius,
      ),
      clipBehavior: Clip.antiAlias,
      child: Stack(
        children: <Widget>[
          if (widget.value != null)
            // Determinate Linear Progress
            TweenAnimationBuilder<double>(
              tween: Tween<double>(begin: 0.0, end: _fraction),
              duration: _disableAnimations
                  ? .zero
                  : (widget.animationDuration ?? motion.fast),
              curve: motion.defaultCurve,
              builder: (BuildContext context, double value, Widget? child) {
                return FractionallySizedBox(
                  widthFactor: value,
                  child: Container(
                    decoration: BoxDecoration(
                      color: fillBg,
                      borderRadius: finalRadius,
                    ),
                  ),
                );
              },
            )
          else
            // Indeterminate Linear Progress
            AnimatedBuilder(
              animation: _indeterminateController!,
              builder: (BuildContext context, Widget? child) {
                final double animVal = _indeterminateController!.value;
                // Sliding alignment from -1.5 to 1.5
                final double alignmentX = -1.5 + (animVal * 3.0);
                return Align(
                  alignment: Alignment(alignmentX, 0.0),
                  child: FractionallySizedBox(
                    widthFactor: 0.3,
                    child: Container(
                      decoration: BoxDecoration(
                        color: fillBg,
                        borderRadius: finalRadius,
                      ),
                    ),
                  ),
                );
              },
            ),
        ],
      ),
    );

    if (widget.showLabel) {
      return Column(
        mainAxisSize: .min,
        crossAxisAlignment: .start,
        children: <Widget>[
          Row(
            mainAxisAlignment: .spaceBetween,
            children: <Widget>[
              Expanded(child: bar),
              SizedBox(width: spacing.md),
              Text(
                _resolvedLabel,
                style:
                    (widget.size == .sm
                            ? typography.caption
                            : typography.bodySm)
                        .copyWith(
                          color: labelColor,
                          fontWeight: presetTokens.progressLabelWeight,
                        ),
              ),
            ],
          ),
        ],
      );
    }

    return bar;
  }

  Widget _buildCircular(
    BuildContext context,
    JustColorScheme colors,
    JustSpacingScheme spacing,
    JustRadiusScheme radius,
    JustTypographyScheme typography,
    JustMotionProfile motion,
    JustPresetTokens presetTokens,
    Color trackBg,
    Color fillBg,
    Color labelColor,
  ) {
    // Resolve size dimensions
    double diameter;
    double defaultStrokeWidth;
    switch (widget.size) {
      case .sm:
        diameter = 32.0;
        break;
      case .md:
        diameter = 48.0;
        break;
      case .lg:
        diameter = 64.0;
        break;
    }
    defaultStrokeWidth = presetTokens.resolveProgressStrokeWidth(widget.size);

    final double strokeWidth = widget.style?.strokeWidth ?? defaultStrokeWidth;

    Widget indicator;
    if (widget.value != null) {
      // Determinate Circular Progress
      indicator = TweenAnimationBuilder<double>(
        tween: Tween<double>(begin: 0.0, end: _fraction),
        duration: _disableAnimations
            ? .zero
            : (widget.animationDuration ?? motion.fast),
        curve: motion.defaultCurve,
        builder: (BuildContext context, double value, Widget? child) {
          return CustomPaint(
            size: Size(diameter, diameter),
            painter: _CircularProgressPainter(
              fraction: value,
              trackColor: trackBg,
              fillColor: fillBg,
              strokeWidth: strokeWidth,
            ),
          );
        },
      );
    } else {
      // Indeterminate Circular Progress
      indicator = RotationTransition(
        turns: _indeterminateController!,
        child: CustomPaint(
          size: Size(diameter, diameter),
          painter: _CircularProgressPainter(
            fraction: 0.75, // constant 3/4 circle spinning
            trackColor: trackBg,
            fillColor: fillBg,
            strokeWidth: strokeWidth,
          ),
        ),
      );
    }

    if (widget.showLabel && widget.value != null) {
      final TextStyle labelStyle =
          (widget.size == .lg ? typography.bodySm : typography.caption)
              .copyWith(
                color: labelColor,
                fontWeight: presetTokens.progressLabelWeight,
              );
      if (widget.size == .lg) {
        return SizedBox(
          width: diameter,
          height: diameter,
          child: Stack(
            alignment: .center,
            children: <Widget>[
              indicator,
              Padding(
                padding: .all(strokeWidth + 2.0),
                child: FittedBox(
                  fit: .scaleDown,
                  child: Text(_resolvedLabel, style: labelStyle),
                ),
              ),
            ],
          ),
        );
      }
      return Row(
        mainAxisSize: .min,
        children: <Widget>[
          SizedBox(width: diameter, height: diameter, child: indicator),
          SizedBox(width: spacing.sm),
          Text(_resolvedLabel, style: labelStyle),
        ],
      );
    }

    return SizedBox(width: diameter, height: diameter, child: indicator);
  }

  BorderRadius? themeStyleBorderRadius(BuildContext context) {
    final JustProgressTheme? progressTheme = context
        .justThemeExtension<JustProgressTheme>();
    return progressTheme?.style?.borderRadius;
  }
}

class const _CircularProgressPainter({
  required final double fraction,
  required final Color trackColor,
  required final Color fillColor,
  required final double strokeWidth,
}) extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final Offset center = Offset(size.width / 2, size.height / 2);
    final double radius = (size.width - strokeWidth) / 2;

    // Draw track
    if (trackColor.a > 0.0) {
      final Paint trackPaint = Paint()
        ..color = trackColor
        ..style = PaintingStyle.stroke
        ..strokeWidth = strokeWidth;
      canvas.drawCircle(center, radius, trackPaint);
    }

    // Draw fill progress arc
    if (fraction > 0) {
      final Paint fillPaint = Paint()
        ..color = fillColor
        ..style = PaintingStyle.stroke
        ..strokeCap = StrokeCap.round
        ..strokeWidth = strokeWidth;

      canvas.drawArc(
        Rect.fromCircle(center: center, radius: radius),
        -math.pi / 2, // start from top
        fraction * 2 * math.pi,
        false,
        fillPaint,
      );
    }
  }

  @override
  bool shouldRepaint(covariant _CircularProgressPainter oldDelegate) {
    return oldDelegate.fraction != fraction ||
        oldDelegate.trackColor != trackColor ||
        oldDelegate.fillColor != fillColor ||
        oldDelegate.strokeWidth != strokeWidth;
  }
}
