import 'package:flutter/widgets.dart';

import 'breakpoints.dart';
import 'typography.dart';

/// Extension on [TextStyle] to add fluid typography scaling and adaptive line heights.
extension JustFluidTypography on TextStyle {
  /// Dynamically scales the font size based on the screen width using a fluid formula.
  ///
  /// The font size scales linearly between [minSize] and [maxSize] as the screen
  /// width moves between [minWidth] and [maxWidth]. If [minSize] is non-finite,
  /// returns this style unchanged. If [maxWidth] is not greater than [minWidth],
  /// or any other numeric input is non-finite, returns this style with
  /// `fontSize` set to [minSize] without dividing by zero.
  ///
  /// When both `letterSpacing` and `fontSize` are non-null and the base
  /// `fontSize` is positive and finite, `letterSpacing` is scaled proportionally
  /// by `calculatedSize / baseFontSize`.
  TextStyle fluid({
    required double screenWidth,
    double minWidth = JustBreakpoints.sm,
    double maxWidth = JustBreakpoints.lg,
    required double minSize,
    required double maxSize,
  }) {
    if (!minSize.isFinite) {
      return this;
    }
    if (!screenWidth.isFinite ||
        !minWidth.isFinite ||
        !maxWidth.isFinite ||
        !maxSize.isFinite ||
        maxWidth <= minWidth) {
      return copyWith(fontSize: minSize);
    }

    final double clampedWidth = screenWidth.clamp(minWidth, maxWidth);
    final double widthSpan = maxWidth - minWidth;
    final double t = (widthSpan.isFinite && widthSpan > 0)
        ? ((clampedWidth - minWidth) / widthSpan).clamp(0.0, 1.0)
        : 0.0;
    final double calculatedSize = (t == 0.0)
        ? minSize
        : (t == 1.0 ? maxSize : minSize * (1.0 - t) + maxSize * t);
    final double? baseFontSize = fontSize;
    final double? baseLetterSpacing = letterSpacing;
    final double? scaledLetterSpacing =
        (baseLetterSpacing != null &&
            baseFontSize != null &&
            baseFontSize.isFinite &&
            baseFontSize > 0 &&
            calculatedSize.isFinite)
        ? baseLetterSpacing * (calculatedSize / baseFontSize)
        : baseLetterSpacing;
    return copyWith(
      fontSize: calculatedSize,
      letterSpacing: scaledLetterSpacing,
    );
  }

  /// Calculates and applies an optimal line-height multiplier (`height`) based on the
  /// base `fontSize`.
  ///
  /// Uses the unscaled base `fontSize` rather than [MediaQuery.textScalerOf] so
  /// large accessibility text scales do not compress body line-height below
  /// comfortable reading ratios (WCAG 1.4.12). Non-finite or null `fontSize`
  /// falls back to `16.0`.
  ///
  /// - For font sizes <= 12.0, the height is loose (~1.6).
  /// - For font sizes >= 36.0, the height is tight (~1.15).
  /// - For intermediate font sizes, height is linearly interpolated.
  TextStyle withAdaptiveHeight(BuildContext context) {
    final double rawSize = fontSize ?? 16.0;
    final double baseSize = rawSize.isFinite ? rawSize : 16.0;

    final double targetHeight;
    if (baseSize <= 12.0) {
      targetHeight = 1.6;
    } else if (baseSize >= 36.0) {
      targetHeight = 1.15;
    } else {
      final double t = (baseSize - 12.0) / (36.0 - 12.0);
      targetHeight = 1.6 - (1.6 - 1.15) * t;
    }

    return copyWith(height: targetHeight);
  }
}

/// A collection of responsive fluid typography preset tokens.
///
/// Automatically scales font sizes based on viewport screen width.
/// Call the static preset methods (such as [displayLg] or [bodyMd]) with a
/// [BuildContext] to retrieve the active, resolved [TextStyle] with dynamic
/// line heights applied.
abstract final class JustFluidTypo {
  /// Fluid display large text style (scales from 36px on mobile to 48px on desktop).
  static TextStyle displayLg(BuildContext context) {
    final double width = MediaQuery.sizeOf(context).width;
    return JustTypo.displayLg
        .fluid(screenWidth: width, minSize: 36.0, maxSize: 48.0)
        .withAdaptiveHeight(context);
  }

  /// Fluid display medium text style (scales from 30px to 38px).
  static TextStyle displayMd(BuildContext context) {
    final double width = MediaQuery.sizeOf(context).width;
    return JustTypo.displayMd
        .fluid(screenWidth: width, minSize: 30.0, maxSize: 38.0)
        .withAdaptiveHeight(context);
  }

  /// Fluid display small text style (scales from 24px to 32px).
  static TextStyle displaySm(BuildContext context) {
    final double width = MediaQuery.sizeOf(context).width;
    return JustTypo.displaySm
        .fluid(screenWidth: width, minSize: 24.0, maxSize: 32.0)
        .withAdaptiveHeight(context);
  }

  /// Fluid heading large text style (scales from 20px to 24px).
  static TextStyle headingLg(BuildContext context) {
    final double width = MediaQuery.sizeOf(context).width;
    return JustTypo.headingLg
        .fluid(screenWidth: width, minSize: 20.0, maxSize: 24.0)
        .withAdaptiveHeight(context);
  }

  /// Fluid heading medium text style (scales from 18px to 20px).
  static TextStyle headingMd(BuildContext context) {
    final double width = MediaQuery.sizeOf(context).width;
    return JustTypo.headingMd
        .fluid(screenWidth: width, minSize: 18.0, maxSize: 20.0)
        .withAdaptiveHeight(context);
  }

  /// Fluid heading small text style (scales from 16px to 18px).
  static TextStyle headingSm(BuildContext context) {
    final double width = MediaQuery.sizeOf(context).width;
    return JustTypo.headingSm
        .fluid(screenWidth: width, minSize: 16.0, maxSize: 18.0)
        .withAdaptiveHeight(context);
  }

  /// Fluid body large text style (scales from 15px to 16px).
  static TextStyle bodyLg(BuildContext context) {
    final double width = MediaQuery.sizeOf(context).width;
    return JustTypo.bodyLg
        .fluid(screenWidth: width, minSize: 15.0, maxSize: 16.0)
        .withAdaptiveHeight(context);
  }

  /// Fluid body medium text style (scales from 13px to 14px).
  static TextStyle bodyMd(BuildContext context) {
    final double width = MediaQuery.sizeOf(context).width;
    return JustTypo.bodyMd
        .fluid(screenWidth: width, minSize: 13.0, maxSize: 14.0)
        .withAdaptiveHeight(context);
  }

  /// Fluid body small text style (scales from 11px to 12px).
  static TextStyle bodySm(BuildContext context) {
    final double width = MediaQuery.sizeOf(context).width;
    return JustTypo.bodySm
        .fluid(screenWidth: width, minSize: 11.0, maxSize: 12.0)
        .withAdaptiveHeight(context);
  }
}
