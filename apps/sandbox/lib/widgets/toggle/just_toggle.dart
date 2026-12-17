// justui-meta: registry=23297177ba612926ea96502d425b6de1373abfeed2b3aeee6f1c73341bb51edc local=48bd933c5802869a8f7e6dd8cd8de1779e5446bc77126e21ac5dd8f177d42642
import 'package:flutter/widgets.dart';
import 'package:sandbox/core/just_ui_core.dart';

import '../shared/just_focus_indicator.dart';
import '../shared/just_pressable.dart';
import 'just_toggle_style.dart';
import 'just_toggle_theme.dart';
import 'just_toggle_variants.dart';

/// An InheritedWidget to pass group layout and position info to individual [JustToggle] buttons.
/// An InheritedWidget to pass group layout and position info to individual [JustToggle] buttons.
class JustToggleGroupInfo extends InheritedWidget {
  /// The index of the toggle within the group.
  final int index;

  /// The total count of toggles in the group.
  final int totalCount;

  /// The layout direction of the group.
  final Axis direction;

  const JustToggleGroupInfo({
    super.key,
    required super.child,
    required this.index,
    required this.totalCount,
    required this.direction,
  });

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
class JustToggle extends StatelessWidget {
  /// Whether this toggle is currently in the selected (active) state.
  final bool selected;

  /// Callback when the toggle is pressed. If null, the toggle is disabled.
  final VoidCallback? onPressed;

  /// The content displayed inside the toggle button.
  final Widget child;

  /// Whether the toggle is interactive.
  final bool enabled;

  /// The physical size classification.
  final JustToggleSize size;

  /// Per-instance style overrides.
  final JustToggleStyle? style;

  const JustToggle({
    super.key,
    required this.selected,
    required this.onPressed,
    required this.child,
    this.enabled = true,
    this.size = .md,
    this.style,
  });

  @override
  Widget build(BuildContext context) {
    final JustToggleTheme? toggleTheme = context
        .justThemeExtension<JustToggleTheme>();
    final JustToggleStyle? themeStyle = toggleTheme?.style;

    final JustColorScheme colors = context.justColors;
    final JustRadiusScheme radius = context.justRadius;
    final JustTypographyScheme typography = context.justTypo;
    final JustMotionProfile animations = context.justAnimations;
    final JustPresetTokens presetTokens = context.justPresetTokens;
    final bool hasOffsetShadow = presetTokens.shadowOffset != Offset.zero;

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

    if (groupInfo != null && !hasOffsetShadow) {
      final bool isFirst = groupInfo.index == 0;
      final bool isLast = groupInfo.index == groupInfo.totalCount - 1;

      if (groupInfo.direction == Axis.horizontal) {
        if (isFirst) {
          resolvedRadius = .only(
            topLeft: resolvedRadius.topLeft,
            bottomLeft: resolvedRadius.bottomLeft,
          );
        } else if (isLast) {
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
            border = colors.borderSubtle;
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
          if (hasOffsetShadow) {
            resolvedBorder = .all(
              color: border,
              width: presetTokens.containerBorderWidth,
            );
          } else if (groupInfo != null) {
            if (groupInfo.direction == Axis.horizontal) {
              resolvedBorder = Border(
                top: BorderSide(color: border),
                bottom: BorderSide(color: border),
                right: BorderSide(color: border),
                left: groupInfo.index == 0 ? BorderSide(color: border) : .none,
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
            resolvedBorder = .all(color: border, width: 1.0);
          }

          Widget buttonContent = Container(
            height: height,
            padding: .symmetric(horizontal: paddingH),
            alignment: .center,
            decoration: BoxDecoration(
              color: bg,
              border: resolvedBorder,
              borderRadius: resolvedRadius,
            ),
            child: DefaultTextStyle.merge(
              style: textStyle.copyWith(
                color: text,
                fontWeight: selected ? .w600 : .w400,
              ),
              child: child,
            ),
          );

          final List<BoxShadow>? customShadows = selected
              ? (style?.selectedShadows ?? themeStyle?.selectedShadows)
              : (style?.unselectedShadows ?? themeStyle?.unselectedShadows);

          final List<BoxShadow> currentShadows =
              customShadows ?? const <BoxShadow>[];

          if (currentShadows.isNotEmpty) {
            buttonContent = presetTokens.buildPressEffect(
              isPressed: isPressed,
              animations: animations,
              child: Container(
                decoration: BoxDecoration(
                  boxShadow: currentShadows,
                  borderRadius: resolvedRadius,
                ),
                child: buttonContent,
              ),
            );
          } else if (hasOffsetShadow) {
            buttonContent = presetTokens.buildPressEffect(
              isPressed: isPressed,
              animations: animations,
              child: buttonContent,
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
