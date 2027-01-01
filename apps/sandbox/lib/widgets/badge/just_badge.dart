// justui-meta: registry=e567d5a476d213f1c81a7a18402f0bf5efc70e2d7bddade89f562d6ab294b918 local=11f0c2ebf13260fb9b36c427982d64172e15eb4704300f4411415d5c80ed2749
import 'package:material_ui/material_ui.dart' show Icons;
import 'package:flutter/widgets.dart';
import 'package:sandbox/core/just_ui_core.dart';

import 'just_badge_style.dart';
import 'just_badge_variants.dart';

/// A badge component for showing status, counts, or small tags.
class JustBadge extends StatelessWidget {
  /// The text label of the badge. Null represents a notification dot badge.
  final String? label;

  /// The color category classification.
  final JustBadgeColor color;

  /// The visual style variant.
  final JustBadgeVariant variant;

  /// The physical size classification.
  final JustBadgeSize size;

  /// An optional icon or widget displayed before the label.
  final Widget? leading;

  /// Optional callback to dismiss the badge. If non-null, displays a close icon at the end.
  final VoidCallback? onDismiss;

  /// Optional maximum width constraint. Text will truncate with ellipsis if exceeded.
  final double? maxWidth;

  /// Per-instance style overrides.
  final JustBadgeStyle? style;

  /// Whether to show a pulse animation (only applicable to dot variant).
  final bool pulse;

  const JustBadge({
    super.key,
    this.label,
    this.color = .primary,
    this.variant = .solid,
    this.size = .md,
    this.leading,
    this.onDismiss,
    this.maxWidth,
    this.style,
    this.pulse = false,
  });

  /// Shorthand constructor for notification dot badges.
  const JustBadge.dot({
    Key? key,
    // ignore: deprecated_member_use_from_same_package, preserve the public default
    JustBadgeColor color = .error,
    JustBadgeSize size = .sm,
    bool pulse = false,
  }) : this(
         key: key,
         label: null,
         color: color,
         variant: .dot,
         size: size,
         leading: null,
         onDismiss: null,
         maxWidth: null,
         style: null,
         pulse: pulse,
       );

  /// Convenience utility to overlay a positioned badge on top of another widget.
  static Widget overlay({
    required Widget child,
    required JustBadge badge,
    BadgePosition position = .topRight,
  }) {
    double? top;
    double? bottom;
    double? left;
    double? right;

    switch (position) {
      case .topRight:
        top = -6.0;
        right = -6.0;
        break;
      case .topLeft:
        top = -6.0;
        left = -6.0;
        break;
      case .bottomRight:
        bottom = -6.0;
        right = -6.0;
        break;
      case .bottomLeft:
        bottom = -6.0;
        left = -6.0;
        break;
    }

    return Stack(
      clipBehavior: .none,
      children: <Widget>[
        child,
        Positioned(
          top: top,
          bottom: bottom,
          left: left,
          right: right,
          child: badge,
        ),
      ],
    );
  }

  @override
  Widget build(BuildContext context) {
    final JustColorScheme colors = context.justColors;
    final JustTypographyScheme typography = context.justTypo;
    final JustSpacingScheme spacing = context.justSpacing;
    final JustRadiusScheme radius = context.justRadius;
    final JustShadowScheme shadows = context.justShadows;
    final JustPresetTokens presetTokens = context.justPresetTokens;

    // Resolve sizes
    double height;
    double paddingH;
    TextStyle textStyle;
    double dotSize;
    BorderRadius defaultRadius;

    switch (size) {
      case .sm:
        height = 18.0;
        paddingH = 6.0;
        textStyle = typography.caption.copyWith(
          fontSize: 11.0,
          fontWeight: .w500,
        );
        dotSize = 6.0;
        defaultRadius = .all(radius.sm);
        break;
      case .md:
        height = 22.0;
        paddingH = 8.0;
        textStyle = typography.caption.copyWith(
          fontSize: 12.0,
          fontWeight: .w500,
        );
        dotSize = 8.0;
        defaultRadius = .all(radius.sm);
        break;
      case .lg:
        height = 26.0;
        paddingH = 10.0;
        textStyle = typography.caption.copyWith(
          fontSize: 13.0,
          fontWeight: .w500,
        );
        dotSize = 10.0;
        defaultRadius = .all(radius.md);
        break;
    }

    const Color transparent = Color(0x00000000);
    final bool inverse = color == .primary && variant == .solid;
    final Color bg = switch (variant) {
      .solid when inverse => colors.inverse,
      .solid => colors.sunken,
      .soft => colors.hoverFill,
      .outline || .dot => transparent,
    };
    final Color finalBg = style?.backgroundColor ?? bg;
    final Color finalFg =
        style?.foregroundColor ??
        (inverse ? colors.onInverse : colors.textPrimary);
    final Color? finalBorder =
        style?.borderColor ??
        (variant == .outline
            ? presetTokens.resolveControlBorderColor(colors)
            : null);
    final (IconData?, String?) status = _statusForColor(color);
    final BorderRadius finalRadius = style?.borderRadius ?? defaultRadius;
    final EdgeInsetsGeometry finalPadding =
        style?.padding ?? .symmetric(horizontal: paddingH);
    final TextStyle finalTextStyle =
        style?.textStyle ?? textStyle.copyWith(color: finalFg);

    if (variant == .dot && status.$1 == null) {
      final Color dotColor = finalBg == transparent ? finalFg : finalBg;
      return pulse
          ? _JustPulsingDot(
              size: dotSize,
              color: dotColor,
              outline: colors.surface,
              pulseScale: style?.pulseScale ?? 2.2,
            )
          : _buildDot(dotSize, dotColor, colors.surface);
    }

    final Widget? statusIcon = status.$1 == null
        ? null
        : ExcludeSemantics(
            child: Icon(
              status.$1,
              size: finalTextStyle.fontSize,
              color: finalFg,
            ),
          );
    final List<Widget> leadingIcons = <Widget>[
      if (variant == .dot && pulse)
        _JustPulsingDot(
          size: dotSize,
          color: finalFg,
          outline: colors.surface,
          pulseScale: style?.pulseScale ?? 2.2,
        ),
      ?statusIcon,
      ?leading,
    ];
    Widget? dismissIcon;
    if (onDismiss != null) {
      dismissIcon = GestureDetector(
        onTap: onDismiss,
        child: Padding(
          padding: .only(left: spacing.xs),
          child: Icon(Icons.close, size: 10.0, color: finalFg),
        ),
      );
    }

    Widget labelText = Text(
      label ?? status.$2 ?? '',
      style: finalTextStyle,
      overflow: .ellipsis,
    );

    if (maxWidth != null) {
      labelText = ConstrainedBox(
        constraints: BoxConstraints(maxWidth: maxWidth!),
        child: labelText,
      );
    }

    return Container(
      height: height,
      padding: finalPadding,
      decoration: BoxDecoration(
        color: finalBg,
        borderRadius: finalRadius,
        border: finalBorder == null || finalBorder == transparent
            ? null
            : .all(
                color: finalBorder,
                width: presetTokens.containerBorderWidth,
              ),
        boxShadow:
            variant == .dot || (inverse && presetTokens.selectedDropsShadow)
            ? null
            : size == .sm
            ? shadows.xs
            : shadows.sm,
      ),
      child: Row(
        mainAxisSize: .min,
        crossAxisAlignment: .center,
        children: <Widget>[
          for (final Widget icon in leadingIcons)
            Padding(
              padding: .only(right: spacing.xs),
              child: IconTheme.merge(
                data: IconThemeData(
                  size: finalTextStyle.fontSize,
                  color: finalFg,
                ),
                child: icon,
              ),
            ),
          labelText,
          ?dismissIcon,
        ],
      ),
    );
  }
}

(IconData?, String?) _statusForColor(JustBadgeColor color) => switch (color) {
  // ignore: deprecated_member_use_from_same_package, supported for existing callers
  .success => (Icons.check_circle_outline, 'Success'),
  // ignore: deprecated_member_use_from_same_package, supported for existing callers
  .warning => (Icons.warning_amber_rounded, 'Warning'),
  // ignore: deprecated_member_use_from_same_package, supported for existing callers
  .error => (Icons.cancel_outlined, 'Error'),
  // ignore: deprecated_member_use_from_same_package, supported for existing callers
  .info => (Icons.info_outline, 'Info'),
  _ => (null, null),
};

Widget _buildDot(double size, Color color, Color outline) => Container(
  width: size,
  height: size,
  decoration: BoxDecoration(
    color: color,
    shape: .circle,
    border: .all(color: outline),
  ),
);

class _JustPulsingDot extends StatefulWidget {
  final double size;
  final Color color;
  final double pulseScale;
  final Color outline;

  const _JustPulsingDot({
    required this.size,
    required this.color,
    required this.pulseScale,
    required this.outline,
  });

  @override
  State<_JustPulsingDot> createState() => _JustPulsingDotState();
}

class _JustPulsingDotState extends State<_JustPulsingDot>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(
      vsync: this,
      duration: JustDuration.slower,
    )..repeat();
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return RepaintBoundary(
      child: Flow(
        delegate: _PulsingFlowDelegate(
          controller: _controller,
          pulseScale: widget.pulseScale,
        ),
        children: <Widget>[
          // Pulse halo (decorative)
          ExcludeSemantics(
            child: Opacity(
              opacity: 0.4,
              child: _buildDot(widget.size, widget.color, widget.outline),
            ),
          ),
          // Inner dot
          _buildDot(widget.size, widget.color, widget.outline),
        ],
      ),
    );
  }
}

class _PulsingFlowDelegate extends FlowDelegate {
  final Animation<double> controller;
  final double pulseScale;

  _PulsingFlowDelegate({required this.controller, required this.pulseScale})
    : super(repaint: controller);

  @override
  void paintChildren(FlowPaintingContext context) {
    // 1. Paint pulse halo
    final double scale = 1.0 + (pulseScale - 1.0) * controller.value;
    final double opacity = 1.0 - controller.value;
    final double centerShift =
        (context.size.width - context.size.width * scale) / 2.0;

    context.paintChild(
      0,
      transform: Matrix4.translationValues(centerShift, centerShift, 0.0)
        ..scaleByDouble(scale, scale, 1.0, 1.0),
      opacity: opacity,
    );

    // 2. Paint inner dot (no transformation, full opacity)
    context.paintChild(1);
  }

  @override
  bool shouldRepaint(covariant _PulsingFlowDelegate oldDelegate) {
    return pulseScale != oldDelegate.pulseScale;
  }
}
