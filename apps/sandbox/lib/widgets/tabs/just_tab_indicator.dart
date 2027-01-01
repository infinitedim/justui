// justui-meta: registry=e6d54da0834ce0c23a6fcebaf348cde94a4f9c3ad70092e9d57af5da37a2bdbf local=ed35bd7f69262a67a6336262df90a132163ef1f780a0f4cb10185bd4eae4fdb9
import 'package:flutter/widgets.dart';
import 'package:sandbox/core/just_ui_core.dart';

import 'just_tabs_style.dart';
import 'just_tabs_variants.dart';

/// An internal, package-private widget that renders the active tab indicator shape
/// based on the selected [JustTabVariant].
class JustTabIndicator extends StatelessWidget {
  /// The active variant.
  final JustTabVariant variant;

  /// The active tabs orientation.
  final Axis orientation;

  /// The active color scheme.
  final JustColorScheme colors;

  /// The active radius scheme.
  final JustRadiusScheme radius;

  /// The active preset tokens.
  final JustPresetTokens presetTokens;

  /// Optional per-instance styles.
  final JustTabsStyle? style;

  const JustTabIndicator({
    super.key,
    required this.variant,
    required this.orientation,
    required this.colors,
    required this.radius,
    required this.presetTokens,
    this.style,
  });

  @override
  Widget build(BuildContext context) {
    // Resolve styling colors and shapes
    final Color activeColor =
        style?.indicatorColor ??
        (variant == .pill ? null : style?.activeColor) ??
        colors.inverse;
    final BorderRadius indicatorRadius =
        style?.indicatorRadius ??
        presetTokens.resolveBorderRadius(radius, isPill: variant == .pill);

    final BorderRadius lineRadius = presetTokens.resolveBorderRadius(radius);

    switch (variant) {
      case .line:
        final double thickness = presetTokens.resolveTabIndicatorThickness(
          style?.indicatorThickness,
        );
        if (orientation == .horizontal) {
          final BorderRadius horizontalLineRadius = .only(
            topLeft: lineRadius.topLeft,
            topRight: lineRadius.topRight,
          );
          return Align(
            alignment: .bottomCenter,
            child: Container(
              height: thickness,
              width: .infinity,
              decoration: BoxDecoration(
                color: activeColor,
                borderRadius: horizontalLineRadius,
              ),
            ),
          );
        } else {
          // Vertical layout: line on the starting edge (respecting Directionality)
          final bool isRtl = Directionality.of(context) == .rtl;
          return Align(
            alignment: isRtl ? .centerRight : .centerLeft,
            child: Container(
              width: thickness,
              height: .infinity,
              decoration: BoxDecoration(
                color: activeColor,
                borderRadius: .only(
                  topRight: isRtl ? lineRadius.topRight : .zero,
                  bottomRight: isRtl ? lineRadius.bottomRight : .zero,
                  topLeft: !isRtl ? lineRadius.topLeft : .zero,
                  bottomLeft: !isRtl ? lineRadius.bottomLeft : .zero,
                ),
              ),
            ),
          );
        }

      case .enclosed:
        // Card-style outline wrapper
        return Container(
          decoration: BoxDecoration(
            color: style?.containerBackgroundColor ?? colors.surface,
            borderRadius: indicatorRadius,
            border: .all(
              color: presetTokens.resolveContainerBorderColor(colors),
              width: presetTokens.containerBorderWidth,
            ),
          ),
        );

      case .pill:
        // Pill solid background indicator
        return Container(
          decoration: BoxDecoration(
            color: activeColor,
            borderRadius: indicatorRadius,
          ),
        );

      case .vertical:
        // Fallback for vertical: line by default, or similar to line
        final double thickness = presetTokens.resolveTabIndicatorThickness(
          style?.indicatorThickness,
        );
        final bool isRtl = Directionality.of(context) == .rtl;
        return Align(
          alignment: isRtl ? .centerRight : .centerLeft,
          child: Container(
            width: thickness,
            height: .infinity,
            decoration: BoxDecoration(
              color: activeColor,
              borderRadius: .only(
                topRight: isRtl ? lineRadius.topRight : .zero,
                bottomRight: isRtl ? lineRadius.bottomRight : .zero,
                topLeft: !isRtl ? lineRadius.topLeft : .zero,
                bottomLeft: !isRtl ? lineRadius.bottomLeft : .zero,
              ),
            ),
          ),
        );
    }
  }
}
