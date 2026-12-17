// justui-meta: registry=1b1aac78d31489f4baf8fc715e9bf6692934654eaf6b0117ef48ae1b49c5b2d0 local=484e287fcc2a58cebfe5d19e490d4bba994018b68260c7c7847cc6d10348b4b9
import 'package:flutter/widgets.dart';

import 'package:sandbox/core/just_ui_core.dart';

import 'just_button_variants.dart';

/// Customized per-instance visual styles for [JustButton] and [JustIconButton].
class JustButtonStyle {
  /// Custom background color of the button.
  final Color? backgroundColor;

  /// Custom text or icon color of the button.
  final Color? foregroundColor;

  /// Custom border color of the button.
  final Color? borderColor;

  /// Custom border radius of the button.
  final BorderRadius? borderRadius;

  /// Custom inner padding of the button.
  final EdgeInsets? padding;

  /// Custom text style overrides.
  final TextStyle? textStyle;

  /// Custom elevation (shadow).
  final double? elevation;

  const JustButtonStyle({
    this.backgroundColor,
    this.foregroundColor,
    this.borderColor,
    this.borderRadius,
    this.padding,
    this.textStyle,
    this.elevation,
  });

  /// Returns a copy with given fields replaced.
  JustButtonStyle copyWith({
    Color? backgroundColor,
    Color? foregroundColor,
    Color? borderColor,
    BorderRadius? borderRadius,
    EdgeInsets? padding,
    TextStyle? textStyle,
    double? elevation,
  }) {
    return JustButtonStyle(
      backgroundColor: backgroundColor ?? this.backgroundColor,
      foregroundColor: foregroundColor ?? this.foregroundColor,
      borderColor: borderColor ?? this.borderColor,
      borderRadius: borderRadius ?? this.borderRadius,
      padding: padding ?? this.padding,
      textStyle: textStyle ?? this.textStyle,
      elevation: elevation ?? this.elevation,
    );
  }

  /// Linearly interpolates between two [JustButtonStyle]s.
  static JustButtonStyle? lerp(
    JustButtonStyle? a,
    JustButtonStyle? b,
    double t,
  ) {
    if (identical(a, b)) return a;
    final double? lerpedElevation;
    if (a?.elevation != null && b?.elevation != null) {
      lerpedElevation = a!.elevation! + (b!.elevation! - a.elevation!) * t;
    } else {
      lerpedElevation = t < 0.5 ? a?.elevation : b?.elevation;
    }
    return JustButtonStyle(
      backgroundColor: .lerp(a?.backgroundColor, b?.backgroundColor, t),
      foregroundColor: .lerp(a?.foregroundColor, b?.foregroundColor, t),
      borderColor: .lerp(a?.borderColor, b?.borderColor, t),
      borderRadius: .lerp(a?.borderRadius, b?.borderRadius, t),
      padding: .lerp(a?.padding, b?.padding, t),
      textStyle: .lerp(a?.textStyle, b?.textStyle, t),
      elevation: lerpedElevation,
    );
  }

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is JustButtonStyle &&
          runtimeType == other.runtimeType &&
          backgroundColor == other.backgroundColor &&
          foregroundColor == other.foregroundColor &&
          borderColor == other.borderColor &&
          borderRadius == other.borderRadius &&
          padding == other.padding &&
          textStyle == other.textStyle &&
          elevation == other.elevation;

  @override
  int get hashCode => Object.hash(
    backgroundColor,
    foregroundColor,
    borderColor,
    borderRadius,
    padding,
    textStyle,
    elevation,
  );
}

/// Background, foreground and border colors of a button in one state.
typedef JustButtonColors = ({Color bg, Color text, Color border});

/// Resolves the background, foreground and border colors for a
/// [JustButton] or [JustIconButton] of [variant] in its current interaction
/// state. Pure function of its inputs, shared by both buttons.
JustButtonColors resolveJustButtonColors({
  required JustButtonVariant variant,
  required JustColorScheme colors,
  required JustPresetTokens presetTokens,
  required bool isInteractive,
  required bool isPressed,
  required bool isHovered,
}) {
  final JustPresetParts parts = presetTokens.resolveParts(colors);
  final bool raised = presetTokens.primaryEmphasis == .elevatedSurface;
  const Color transparent = Color(0x00000000);
  if (!isInteractive) {
    return (
      bg: colors.sunken,
      text: colors.textDisabled,
      border: variant == .ghost || variant == .link
          ? transparent
          : colors.borderSubtle,
    );
  }
  return switch (variant) {
    .primary => (
      bg: raised
          ? parts.primaryBg
          : isPressed
          ? colors.inversePressed
          : isHovered
          ? colors.inverseHover
          : parts.primaryBg,
      text: parts.primaryFg,
      border: raised ? parts.primaryBorder : transparent,
    ),
    .secondary => (
      bg: isHovered || isPressed ? colors.hoverFill : parts.secondaryBg,
      text: colors.textPrimary,
      border: parts.secondaryBorder,
    ),
    .ghost => (
      bg: isHovered || isPressed ? colors.hoverFill : transparent,
      text: colors.textPrimary,
      border: transparent,
    ),
    .destructive => (
      bg: raised
          ? colors.errorTint
          : isPressed || isHovered
          ? colors.errorHover
          : colors.error,
      text: raised ? colors.error : colors.onInverse,
      border: raised ? parts.containerBorder : transparent,
    ),
    .link => (bg: transparent, text: colors.textPrimary, border: transparent),
  };
}

/// Resolves the resting shadow for a button, shared by both button widgets.
List<BoxShadow> resolveJustButtonBaseShadows({
  required JustButtonVariant variant,
  required JustColorScheme colors,
  required JustShadowScheme shadows,
  required JustPresetTokens presetTokens,
  required double? elevation,
  required bool isInteractive,
}) {
  if (!isInteractive || variant == .ghost || variant == .link) {
    return const <BoxShadow>[];
  }
  if (elevation != null) {
    if (elevation <= 0.0) return const <BoxShadow>[];
    return presetTokens.resolveShadow(
      shadows,
      elevation <= 1.5 ? .xs : .sm,
      isPressed: false,
    );
  }
  if (presetTokens.primaryEmphasis == .inverseFill) {
    return const <BoxShadow>[];
  }
  final Offset offset = variant == .secondary
      ? Offset(
          presetTokens.secondaryShadowDepth,
          presetTokens.secondaryShadowDepth,
        )
      : presetTokens.shadowOffset;
  return <BoxShadow>[
    BoxShadow(
      color: presetTokens.resolveParts(colors).shadowColor,
      offset: offset,
    ),
  ];
}

/// Paints a button shadow outside its outline when the fill is translucent.
/// This keeps the label visible through a transparent secondary fill.
class JustButtonOuterShadow extends CustomPainter {
  final BorderRadius radius;
  final List<BoxShadow> shadows;

  const JustButtonOuterShadow({required this.radius, required this.shadows});

  @override
  void paint(Canvas canvas, Size size) {
    final Rect bounds = Offset.zero & size;
    final RRect outline = radius.toRRect(bounds);
    for (final BoxShadow shadow in shadows) {
      final RRect cast = outline
          .inflate(shadow.spreadRadius)
          .shift(shadow.offset);
      final Rect paintBounds = bounds
          .expandToInclude(cast.outerRect)
          .inflate(shadow.blurRadius * 3 + 1);
      final Path outside = Path()
        ..fillType = .evenOdd
        ..addRect(paintBounds)
        ..addRRect(outline);
      canvas.save();
      canvas.clipPath(outside);
      canvas.drawRRect(cast, shadow.toPaint());
      canvas.restore();
    }
  }

  @override
  bool shouldRepaint(covariant JustButtonOuterShadow oldDelegate) =>
      radius != oldDelegate.radius || shadows != oldDelegate.shadows;
}
