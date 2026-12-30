import 'package:flutter/widgets.dart';
import 'package:just_ui_core/src/theme/theme_data.dart';
import 'package:just_ui_tokens/just_ui_tokens.dart'
    show JustColorScheme, JustMotionProfile;

import '../../theme/theme_data_material.dart';
import '../../theme/theme_provider.dart';
import '../../theme/preset_tokens.dart';
import '../shared/_shared_focus_indicator.dart';
import '../shared/_shared_pressable.dart';
import 'just_toggle_style.dart';
import 'just_toggle_theme.dart';
import 'just_toggle_variants.dart';

/// An InheritedWidget to pass group layout and position info to individual [JustToggle] buttons.
/// An InheritedWidget to pass group layout and position info to individual [JustToggle] buttons.
class const JustToggleGroupInfo({
  super.key,
  required super.child,

  /// The index of the toggle within the group.
  required final int index,

  /// The total count of toggles in the group.
  required final int totalCount,

  /// The layout direction of the group.
  required final Axis direction,
}) extends InheritedWidget {
  /// Retrieves group info from the current context.
  static JustToggleGroupInfo? of(BuildContext context) {
    return context.dependOnInheritedWidgetOfExactType<JustToggleGroupInfo>();
  }

  @override
  bool updateShouldNotify(JustToggleGroupInfo oldWidget) {
    return index != oldWidget.index ||
        totalCount != oldWidget.totalCount ||
        direction != oldWidget.direction;
  }
}

/// A single button that can be toggled on/off (selected/unselected).
/// A single button that can be toggled on/off (selected/unselected).
class const JustToggle({
  super.key,

  /// Whether this toggle is currently in the selected (active) state.
  required final bool selected,

  /// Callback when the toggle is pressed. If null, the toggle is disabled.
  required final VoidCallback? onPressed,

  /// The content displayed inside the toggle button.
  required final Widget child,

  /// Whether the toggle is interactive.
  final bool enabled = true,

  /// The physical size classification.
  final JustToggleSize size = .md,

  /// Per-instance style overrides.
  final JustToggleStyle? style,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final JustToggleTheme? toggleTheme = context
        .justThemeExtension<JustToggleTheme>();
    final JustToggleStyle? themeStyle = toggleTheme?.style;

    final JustColorScheme colors = context.justColors;
    final JustRadiusScheme radius = context.justRadius;
    final JustTypographyScheme typography = context.justTypo;
    final JustMotionProfile animations = context.justMotion;
    final JustPresetTokens presetTokens = context.justPresetTokens;
    final bool isRtl = Directionality.of(context) == .rtl;
    final bool usesHardOffsetShadows = presetTokens.usesHardOffsetShadows;

    final bool isInteractive = enabled && onPressed != null;

    // Resolve Dimensions based on Size
    double height;
    double paddingH;
    TextStyle textStyle;

    switch (size) {
      case .sm:
        height = 32.0;
        paddingH = 12.0;
        textStyle = typography.bodySm;
        break;
      case .md:
        height = 40.0;
        paddingH = 16.0;
        textStyle = typography.bodyMd;
        break;
      case .lg:
        height = 48.0;
        paddingH = 20.0;
        textStyle = typography.bodyLg;
        break;
    }

    // Resolve BorderRadius with Group Collapse
    final JustToggleGroupInfo? groupInfo = JustToggleGroupInfo.of(context);
    final BorderRadius defaultRadius = presetTokens.resolveBorderRadius(radius);
    BorderRadius resolvedRadius =
        style?.borderRadius ?? themeStyle?.borderRadius ?? defaultRadius;

    if (groupInfo != null && !usesHardOffsetShadows) {
      final bool isFirst = groupInfo.index == 0;
      final bool isLast = groupInfo.index == groupInfo.totalCount - 1;

      if (isFirst && isLast) {
        // Single item keeps all four corners.
      } else if (groupInfo.direction == Axis.horizontal) {
        final bool roundLeft = isRtl ? isLast : isFirst;
        final bool roundRight = isRtl ? isFirst : isLast;
        if (roundLeft) {
          resolvedRadius = .only(
            topLeft: resolvedRadius.topLeft,
            bottomLeft: resolvedRadius.bottomLeft,
          );
        } else if (roundRight) {
          resolvedRadius = .only(
            topRight: resolvedRadius.topRight,
            bottomRight: resolvedRadius.bottomRight,
          );
        } else {
          resolvedRadius = .zero;
        }
      } else {
        if (isFirst) {
          resolvedRadius = .only(
            topLeft: resolvedRadius.topLeft,
            topRight: resolvedRadius.topRight,
          );
        } else if (isLast) {
          resolvedRadius = .only(
            bottomLeft: resolvedRadius.bottomLeft,
            bottomRight: resolvedRadius.bottomRight,
          );
        } else {
          resolvedRadius = .zero;
        }
      }
    }

    // Resolve Color States
    final Color finalSelectedBg =
        style?.selectedBackgroundColor ??
        themeStyle?.selectedBackgroundColor ??
        colors.inverse;

    final Color finalUnselectedBg =
        style?.unselectedBackgroundColor ??
        themeStyle?.unselectedBackgroundColor ??
        const Color(0x00000000);

    final Color finalSelectedBorder =
        style?.selectedBorderColor ??
        themeStyle?.selectedBorderColor ??
        colors.inverse;

    final Color finalUnselectedBorder =
        style?.unselectedBorderColor ??
        themeStyle?.unselectedBorderColor ??
        presetTokens.resolveControlBorderColor(colors);

    final Color finalSelectedText =
        style?.selectedTextColor ??
        themeStyle?.selectedTextColor ??
        colors.onInverse;

    final Color finalUnselectedText =
        style?.unselectedTextColor ??
        themeStyle?.unselectedTextColor ??
        colors.textPrimary;

    return Semantics(
      button: true,
      toggled: selected,
      enabled: isInteractive,
      child: JustPressable(
        enabled: isInteractive,
        onTap: onPressed,
        builder: (BuildContext context, JustInteractionState state) {
          final bool isHovered = state.isHovered;
          final bool isPressed = state.isPressed;
          Color bg = selected ? finalSelectedBg : finalUnselectedBg;
          Color text = selected ? finalSelectedText : finalUnselectedText;
          Color border = selected ? finalSelectedBorder : finalUnselectedBorder;

          if (!isInteractive) {
            bg = colors.sunken;
            text = colors.textDisabled;
            border = presetTokens.resolveControlBorderColor(colors);
          } else if (!selected && (isPressed || isHovered)) {
            bg = colors.hoverFill;
          } else if (selected &&
              style?.selectedBackgroundColor == null &&
              themeStyle?.selectedBackgroundColor == null) {
            if (isPressed) {
              bg = colors.inversePressed;
            } else if (isHovered) {
              bg = colors.inverseHover;
            }
          }

          BoxBorder resolvedBorder;
          if (usesHardOffsetShadows) {
            resolvedBorder = .all(
              color: border,
              width: presetTokens.containerBorderWidth,
            );
          } else if (groupInfo != null) {
            if (groupInfo.direction == Axis.horizontal) {
              final BorderSide leadingSide = groupInfo.index == 0
                  ? BorderSide(color: border)
                  : .none;
              final BorderSide trailingSide = BorderSide(color: border);
              resolvedBorder = Border(
                top: BorderSide(color: border),
                bottom: BorderSide(color: border),
                left: isRtl ? trailingSide : leadingSide,
                right: isRtl ? leadingSide : trailingSide,
              );
            } else {
              resolvedBorder = Border(
                left: BorderSide(color: border),
                right: BorderSide(color: border),
                bottom: BorderSide(color: border),
                top: groupInfo.index == 0 ? BorderSide(color: border) : .none,
              );
            }
          } else {
            resolvedBorder = .all(
              color: border,
              width: presetTokens.containerBorderWidth,
            );
          }

          Widget buttonContent = Container(
            constraints: BoxConstraints(minHeight: height),
            padding: .symmetric(horizontal: paddingH, vertical: 4.0),
            decoration: BoxDecoration(
              color: bg,
              border: resolvedBorder,
              borderRadius: resolvedRadius,
            ),
            child: Center(
              widthFactor: 1.0,
              heightFactor: 1.0,
              child: DefaultTextStyle.merge(
                style: textStyle.copyWith(
                  color: text,
                  fontWeight: selected ? .w600 : .w400,
                ),
                child: child,
              ),
            ),
          );

          final List<BoxShadow>? customShadows = selected
              ? (style?.selectedShadows ?? themeStyle?.selectedShadows)
              : (style?.unselectedShadows ?? themeStyle?.unselectedShadows);

          final List<BoxShadow> currentShadows =
              customShadows ?? const <BoxShadow>[];

          if (currentShadows.isNotEmpty) {
            final List<BoxShadow> effectiveShadows = presetTokens
                .resolvePressedShadows(currentShadows, isPressed: isPressed);
            buttonContent = presetTokens.buildPressEffect(
              isPressed: isPressed,
              animations: animations,
              customOffset: currentShadows.last.offset,
              child: Container(
                decoration: BoxDecoration(
                  boxShadow: effectiveShadows.isNotEmpty
                      ? effectiveShadows
                      : null,
                  borderRadius: resolvedRadius,
                ),
                child: buttonContent,
              ),
            );
          }

          return FocusIndicator(
            isFocused: state.isFocusVisible,
            borderRadius: resolvedRadius,
            child: buttonContent,
          );
        },
      ),
    );
  }
}
