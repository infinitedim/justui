import 'package:flutter/services.dart' show HapticFeedback;
import 'package:flutter/widgets.dart';
import 'package:just_ui_core/src/theme/preset_tokens.dart';
import 'package:just_ui_core/src/theme/theme_data.dart';
import 'package:just_ui_tokens/just_ui_tokens.dart'
    show JustColorScheme, JustMotionProfile;

import '../../theme/theme_data_material.dart';
import '../../theme/theme_provider.dart';
import '../shared/_shared_focus_indicator.dart';
import '../shared/_shared_pressable.dart';
import '../shared/_shared_progress_spinner.dart';
import 'just_button_style.dart';
import 'just_button_variants.dart';
import 'just_button_theme.dart';

/// An icon-only button component following JustUI tokens and strict accessibility rules.
class JustIconButton extends StatelessWidget {
  /// The icon widget to display inside the button.
  final Widget icon;

  /// Callback executed when the button is tapped. If null, the button is disabled.
  final VoidCallback? onPressed;

  /// The visual style variant. Defaults to [.ghost].
  final JustButtonVariant variant;

  /// The physical size classification.
  final JustButtonSize size;

  /// An accessibility label/tooltip description. Mandatory in debug mode.
  final String? tooltip;

  /// Whether the button is currently in a loading state.
  final bool isLoading;

  /// Whether the button is explicitly disabled.
  final bool isDisabled;

  /// Per-instance style overrides.
  final JustButtonStyle? style;

  /// Whether to enable haptic feedback on button presses.
  /// If null, falls back to the theme setting.
  final bool? enableHaptic;

  /// Creates a [JustIconButton].
  const JustIconButton({
    super.key,
    required this.icon,
    required this.onPressed,
    this.variant = .ghost,
    this.size = .md,
    required this.tooltip,
    this.isLoading = false,
    this.isDisabled = false,
    this.style,
    this.enableHaptic,
  }) : assert(
         tooltip != null,
         'A tooltip must be provided for JustIconButton for accessibility.',
       );

  @override
  Widget build(BuildContext context) {
    final JustPresetTokens presetTokens = context.justPresetTokens;
    final JustButtonTheme? buttonTheme = context
        .justThemeExtension<JustButtonTheme>();
    final JustButtonStyle? themeStyle = buttonTheme?.styleFor(variant);
    final bool finalEnableHaptic =
        enableHaptic ??
        buttonTheme?.enableHaptic ??
        presetTokens.selectionHapticDefault;

    final JustColorScheme colors = context.justColors;
    final JustRadiusScheme radius = context.justRadius;
    final JustShadowScheme shadows = context.justShadows;
    final JustMotionProfile animations = context.justAnimations;

    final bool isInteractive = onPressed != null && !isDisabled && !isLoading;

    // Square button: width == height == sizeDimension.
    final (double sizeDimension, double iconSize, Radius _) = switch (size) {
      .xs => (28.0, 14.0, radius.sm),
      .sm => (32.0, 16.0, radius.md),
      .md => (40.0, 18.0, radius.md),
      .lg => (48.0, 20.0, radius.md),
      .xl => (56.0, 22.0, radius.lg),
    };
    final BorderRadius defaultRadius = presetTokens.resolveBorderRadius(radius);

    final bool needsMinTargetSize = sizeDimension < 48.0;

    return Semantics(
      button: true,
      label: tooltip,
      hint: isLoading ? 'Loading' : null,
      enabled: isInteractive,
      child: ConstrainedBox(
        constraints: BoxConstraints(
          minHeight: needsMinTargetSize ? 48.0 : sizeDimension,
          minWidth: needsMinTargetSize ? 48.0 : sizeDimension,
        ),
        child: Center(
          widthFactor: 1.0,
          heightFactor: 1.0,
          child: JustPressable(
            enabled: isInteractive,
            onTap: onPressed == null
                ? null
                : () {
                    if (finalEnableHaptic) {
                      HapticFeedback.lightImpact();
                    }
                    onPressed?.call();
                  },
            builder: (BuildContext context, JustInteractionState state) {
              final bool isHovered = state.isHovered;
              final bool isPressed = state.isPressed;
              final JustButtonColors resolved = resolveJustButtonColors(
                variant: variant,
                colors: colors,
                presetTokens: presetTokens,
                isInteractive: isInteractive,
                isPressed: isPressed,
                isHovered: isHovered,
              );
              final Color bg = resolved.bg;
              final Color text = resolved.text;
              final Color border = resolved.border;

              final Color finalBg =
                  style?.backgroundColor ?? themeStyle?.backgroundColor ?? bg;
              final Color finalFg =
                  style?.foregroundColor ?? themeStyle?.foregroundColor ?? text;
              final Color finalBorder =
                  style?.borderColor ?? themeStyle?.borderColor ?? border;
              final BorderRadius resolvedRadius =
                  style?.borderRadius ??
                  themeStyle?.borderRadius ??
                  defaultRadius;

              Widget content;
              if (isLoading) {
                content = JustProgressSpinner(
                  size: iconSize,
                  color: finalFg,
                  excludeSemantics: true,
                );
              } else {
                content = IconTheme.merge(
                  data: IconThemeData(size: iconSize, color: finalFg),
                  child: icon,
                );
              }

              final bool raised =
                  presetTokens.primaryEmphasis == .elevatedSurface;
              final double? elevation =
                  style?.elevation ?? themeStyle?.elevation;
              final List<BoxShadow> baseShadows = resolveJustButtonBaseShadows(
                variant: variant,
                colors: colors,
                shadows: shadows,
                presetTokens: presetTokens,
                elevation: elevation,
                isInteractive: isInteractive,
              );
              final Offset pressOffset = baseShadows.isEmpty
                  ? .zero
                  : baseShadows.last.offset;
              final List<BoxShadow> resolvedShadows = presetTokens
                  .resolvePressedShadows(baseShadows, isPressed: isPressed);
              final double finalBorderWidth = presetTokens.containerBorderWidth;
              final bool paintOutside =
                  finalBg.a < 1 && resolvedShadows.isNotEmpty;

              return presetTokens.buildPressEffect(
                isPressed: isPressed,
                animations: animations,
                customOffset: pressOffset,
                customScale: raised ? null : (isPressed ? 0.97 : 1.0),
                child: FocusIndicator(
                  isFocused: state.isFocusVisible,
                  borderRadius: resolvedRadius,
                  child: CustomPaint(
                    painter: paintOutside
                        ? JustButtonOuterShadow(
                            radius: resolvedRadius,
                            shadows: resolvedShadows,
                          )
                        : null,
                    child: AnimatedContainer(
                      duration: raised ? animations.instant : animations.fast,
                      curve: animations.defaultCurve,
                      width: sizeDimension,
                      height: sizeDimension,
                      decoration: BoxDecoration(
                        color: finalBg,
                        borderRadius: resolvedRadius,
                        border:
                            finalBorder != const Color(0x00000000) &&
                                finalBorderWidth > 0.0
                            ? .all(color: finalBorder, width: finalBorderWidth)
                            : null,
                        boxShadow: !paintOutside && resolvedShadows.isNotEmpty
                            ? resolvedShadows
                            : null,
                      ),
                      child: Center(child: content),
                    ),
                  ),
                ),
              );
            },
          ),
        ),
      ),
    );
  }
}
