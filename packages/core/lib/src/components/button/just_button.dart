import 'package:flutter/rendering.dart' show BoxParentData, RenderShiftedBox;
import 'package:flutter/services.dart' show HapticFeedback;
import 'package:flutter/widgets.dart';
import 'package:just_ui_core/src/theme/theme_data.dart';
import 'package:material_ui/material_ui.dart' show Icons;
import 'package:just_ui_tokens/just_ui_tokens.dart'
    show JustColorScheme, JustMotionProfile;

import '../../theme/theme_data_material.dart';
import '../../theme/theme_provider.dart';
import '../../theme/preset_tokens.dart';
import '../shared/_shared_focus_indicator.dart';
import '../shared/_shared_pressable.dart';
import '../shared/_shared_progress_spinner.dart';
import 'just_button_style.dart';
import 'just_button_variants.dart';
import 'just_button_theme.dart';

/// An InheritedWidget to pass group information to individual buttons.
/// An InheritedWidget to pass group information to individual buttons.
class const JustButtonGroupInfo({
  super.key,
  required super.child,

  /// The index of the button in the group.
  required final int index,

  /// The total count of buttons in the group.
  required final int totalCount,

  /// The layout direction of the group.
  required final Axis direction,
}) extends InheritedWidget {
  /// Retrieves group info from the current context.
  static JustButtonGroupInfo? of(BuildContext context) {
    return context.dependOnInheritedWidgetOfExactType<JustButtonGroupInfo>();
  }

  @override
  bool updateShouldNotify(JustButtonGroupInfo oldWidget) {
    return index != oldWidget.index ||
        totalCount != oldWidget.totalCount ||
        direction != oldWidget.direction;
  }
}

/// A highly customizable, accessible button component that adheres to JustUI design tokens.
/// A highly customizable, accessible button component that adheres to JustUI design tokens.
class const JustButton({
  super.key,

  /// The text label displayed inside the button.
  required final String label,

  /// Callback executed when the button is tapped. If null, the button is disabled.
  required final VoidCallback? onPressed,

  /// The visual style variant.
  final JustButtonVariant variant = .primary,

  /// The physical size classification.
  final JustButtonSize size = .md,

  /// An optional widget (such as an icon) displayed before the label.
  final Widget? leading,

  /// An optional widget (such as an icon) displayed after the label.
  final Widget? trailing,

  /// Whether the button is currently in a loading state.
  final bool isLoading = false,

  /// Whether the button is explicitly disabled.
  final bool isDisabled = false,

  /// Whether the button should stretch to fill the horizontal width of its parent.
  final bool isFullWidth = false,

  /// Per-instance style overrides.
  final JustButtonStyle? style,

  /// If null, falls back to the theme setting.
  final bool? enableHaptic,
}) extends StatelessWidget {
  /// Named constructor for primary solid buttons.
  const new primary({
    Key? key,
    required String label,
    required VoidCallback? onPressed,
    JustButtonSize size = .md,
    Widget? leading,
    Widget? trailing,
    bool isLoading = false,
    bool isDisabled = false,
    bool isFullWidth = false,
    JustButtonStyle? style,
    bool? enableHaptic,
  }) : this(
         key: key,
         label: label,
         onPressed: onPressed,
         variant: .primary,
         size: size,
         leading: leading,
         trailing: trailing,
         isLoading: isLoading,
         isDisabled: isDisabled,
         isFullWidth: isFullWidth,
         style: style,
         enableHaptic: enableHaptic,
       );

  /// Named constructor for secondary outline buttons.
  const new secondary({
    Key? key,
    required String label,
    required VoidCallback? onPressed,
    JustButtonSize size = .md,
    Widget? leading,
    Widget? trailing,
    bool isLoading = false,
    bool isDisabled = false,
    bool isFullWidth = false,
    JustButtonStyle? style,
    bool? enableHaptic,
  }) : this(
         key: key,
         label: label,
         onPressed: onPressed,
         variant: .secondary,
         size: size,
         leading: leading,
         trailing: trailing,
         isLoading: isLoading,
         isDisabled: isDisabled,
         isFullWidth: isFullWidth,
         style: style,
         enableHaptic: enableHaptic,
       );

  /// Named constructor for ghost transparent buttons.
  const new ghost({
    Key? key,
    required String label,
    required VoidCallback? onPressed,
    JustButtonSize size = .md,
    Widget? leading,
    Widget? trailing,
    bool isLoading = false,
    bool isDisabled = false,
    bool isFullWidth = false,
    JustButtonStyle? style,
    bool? enableHaptic,
  }) : this(
         key: key,
         label: label,
         onPressed: onPressed,
         variant: .ghost,
         size: size,
         leading: leading,
         trailing: trailing,
         isLoading: isLoading,
         isDisabled: isDisabled,
         isFullWidth: isFullWidth,
         style: style,
         enableHaptic: enableHaptic,
       );

  /// Named constructor for destructive solid buttons.
  const new destructive({
    Key? key,
    required String label,
    required VoidCallback? onPressed,
    JustButtonSize size = .md,
    Widget? leading,
    Widget? trailing,
    bool isLoading = false,
    bool isDisabled = false,
    bool isFullWidth = false,
    JustButtonStyle? style,
    bool? enableHaptic,
  }) : this(
         key: key,
         label: label,
         onPressed: onPressed,
         variant: .destructive,
         size: size,
         leading: leading,
         trailing: trailing,
         isLoading: isLoading,
         isDisabled: isDisabled,
         isFullWidth: isFullWidth,
         style: style,
         enableHaptic: enableHaptic,
       );

  /// Named constructor for link buttons.
  const new link({
    Key? key,
    required String label,
    required VoidCallback? onPressed,
    JustButtonSize size = .md,
    Widget? leading,
    Widget? trailing,
    bool isLoading = false,
    bool isDisabled = false,
    bool isFullWidth = false,
    JustButtonStyle? style,
    bool? enableHaptic,
  }) : this(
         key: key,
         label: label,
         onPressed: onPressed,
         variant: .link,
         size: size,
         leading: leading,
         trailing: trailing,
         isLoading: isLoading,
         isDisabled: isDisabled,
         isFullWidth: isFullWidth,
         style: style,
         enableHaptic: enableHaptic,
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
    final JustTypographyScheme typography = context.justTypo;
    final JustSpacingScheme spacing = context.justSpacing;
    final JustRadiusScheme radius = context.justRadius;
    final JustShadowScheme shadows = context.justShadows;
    final JustMotionProfile animations = context.justAnimations;

    final bool isInteractive = onPressed != null && !isDisabled && !isLoading;

    final _ButtonMetrics metrics = _buttonMetrics(size, spacing, typography);
    final double height = metrics.height;
    final double paddingH = metrics.paddingH;
    final TextStyle textStyle = metrics.textStyle;
    final double iconSize = metrics.iconSize;
    final BorderRadius defaultRadius = presetTokens.resolveBorderRadius(radius);

    // Apply button group attached adjustments if in a group
    final BorderRadius resolvedRadius = _attachedGroupRadius(
      style?.borderRadius ?? themeStyle?.borderRadius ?? defaultRadius,
      JustButtonGroupInfo.of(context),
      Directionality.of(context),
    );

    // Accessibility Target enforcement
    // Touch targets must be at least 48x48
    final bool needsMinTargetSize = height < 48.0;

    return Semantics(
      button: true,
      label: isLoading ? 'Loading $label' : label,
      enabled: isInteractive,
      child: ConstrainedBox(
        constraints: BoxConstraints(
          minHeight: needsMinTargetSize ? 48.0 : height,
          minWidth: isFullWidth ? .infinity : (needsMinTargetSize ? 48.0 : 0.0),
        ),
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

            // Apply theme & manual instance styles if provided
            final Color finalBg =
                style?.backgroundColor ?? themeStyle?.backgroundColor ?? bg;
            final Color finalFg =
                style?.foregroundColor ?? themeStyle?.foregroundColor ?? text;
            final Color finalBorder =
                style?.borderColor ?? themeStyle?.borderColor ?? border;
            final EdgeInsets finalPadding =
                style?.padding ??
                themeStyle?.padding ??
                (variant == .link ? .zero : .symmetric(horizontal: paddingH));
            final TextStyle rawTextStyle =
                style?.textStyle ??
                themeStyle?.textStyle ??
                textStyle.copyWith(
                  color: finalFg,
                  fontWeight: variant == .primary || variant == .destructive
                      ? presetTokens.primaryLabelWeight
                      : .w500,
                );
            // Keep button labels optically centered with icons and container height.
            final TextStyle finalTextStyle =
                rawTextStyle.leadingDistribution == null
                ? rawTextStyle.copyWith(leadingDistribution: .even)
                : rawTextStyle;

            // Link decoration
            final bool isLinkWithHover = variant == .link && isHovered;

            final Widget labelWidget = ExcludeSemantics(
              child: Text(
                label,
                style: variant == .link
                    ? finalTextStyle.copyWith(
                        decoration: .underline,
                        decorationThickness: isLinkWithHover ? 2.0 : 1.0,
                      )
                    : finalTextStyle,
                maxLines: 1,
                overflow: .ellipsis,
              ),
            );

            // Layout children inside button
            Widget content;
            if (isLoading) {
              content = Row(
                mainAxisSize: .min,
                mainAxisAlignment: .center,
                children: <Widget>[
                  JustProgressSpinner(
                    size: iconSize,
                    color: finalFg,
                    excludeSemantics: true,
                  ),
                ],
              );
            } else {
              final Widget? leadingContent =
                  leading ??
                  (variant == .destructive
                      ? const ExcludeSemantics(
                          child: Icon(Icons.cancel_outlined),
                        )
                      : null);
              final bool hasTrailing = trailing != null;

              if (leadingContent != null || hasTrailing) {
                content = Row(
                  mainAxisSize: .min,
                  mainAxisAlignment: .center,
                  children: <Widget>[
                    if (leadingContent != null) ...<Widget>[
                      IconTheme.merge(
                        data: IconThemeData(size: iconSize, color: finalFg),
                        child: leadingContent,
                      ),
                      SizedBox(width: spacing.sm),
                    ],
                    Flexible(child: labelWidget),
                    if (hasTrailing) ...<Widget>[
                      SizedBox(width: spacing.sm),
                      IconTheme.merge(
                        data: IconThemeData(size: iconSize, color: finalFg),
                        child: trailing!,
                      ),
                    ],
                  ],
                );
              } else {
                content = labelWidget;
              }
            }

            final bool raised =
                presetTokens.primaryEmphasis == .elevatedSurface;
            final double? elevation = style?.elevation ?? themeStyle?.elevation;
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

            // Preserve tight width (Expanded, stretch, isFullWidth) while keeping
            // loose width and height content-sized inside the 48x48 hit target.
            return _ButtonContentAlign(
              child: presetTokens.buildPressEffect(
                isPressed: isPressed,
                animations: animations,
                customOffset: pressOffset,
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
                      duration: isPressed || raised
                          ? animations.instant
                          : animations.fast,
                      curve: animations.defaultCurve,
                      constraints: BoxConstraints(minHeight: height),
                      padding: finalPadding,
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
                      child: Center(
                        widthFactor: isFullWidth ? null : 1.0,
                        heightFactor: 1.0,
                        child: content,
                      ),
                    ),
                  ),
                ),
              ),
            );
          },
        ),
      ),
    );
  }
}

/// Centers the visual button inside the outer minimum touch target while
/// preserving tight horizontal constraints (such as [Expanded],
/// [CrossAxisAlignment.stretch], or [JustButton.isFullWidth]) and loosening
/// loose width and all height constraints. Avoids [LayoutBuilder] so
/// [IntrinsicWidth] continues to work.
class _ButtonContentAlign extends SingleChildRenderObjectWidget {
  const _ButtonContentAlign({super.child});

  @override
  RenderObject createRenderObject(BuildContext context) =>
      _RenderButtonContentAlign();
}

class _RenderButtonContentAlign extends RenderShiftedBox {
  _RenderButtonContentAlign() : super(null);

  BoxConstraints _childConstraints(BoxConstraints constraints) =>
      BoxConstraints(
        minWidth: constraints.hasTightWidth && constraints.maxWidth.isFinite
            ? constraints.maxWidth
            : 0.0,
        maxWidth: constraints.maxWidth,
        maxHeight: constraints.maxHeight,
      );

  Offset _centerOffset(Size outer, Size inner) => Alignment.center.alongOffset(
    Offset(outer.width - inner.width, outer.height - inner.height),
  );

  @override
  Size computeDryLayout(BoxConstraints constraints) {
    final RenderBox? child = this.child;
    if (child == null) return constraints.smallest;
    return constraints.constrain(
      child.getDryLayout(_childConstraints(constraints)),
    );
  }

  @override
  double? computeDryBaseline(
    covariant BoxConstraints constraints,
    TextBaseline baseline,
  ) {
    final RenderBox? child = this.child;
    if (child == null) return null;
    final BoxConstraints childConstraints = _childConstraints(constraints);
    final double? childBaseline = child.getDryBaseline(
      childConstraints,
      baseline,
    );
    if (childBaseline == null) return null;
    final Size childSize = child.getDryLayout(childConstraints);
    final Size resolvedSize = constraints.constrain(childSize);
    return childBaseline + _centerOffset(resolvedSize, childSize).dy;
  }

  @override
  void performLayout() {
    final RenderBox? child = this.child;
    if (child == null) {
      size = constraints.smallest;
      return;
    }
    child.layout(_childConstraints(constraints), parentUsesSize: true);
    size = constraints.constrain(child.size);
    final BoxParentData childParentData = child.parentData! as BoxParentData;
    childParentData.offset = _centerOffset(size, child.size);
  }
}

/// Size-dependent geometry of a [JustButton].
typedef _ButtonMetrics = ({
  double height,
  double paddingH,
  TextStyle textStyle,
  double iconSize,
});

/// Table-driven lookup of button geometry for each [JustButtonSize].
_ButtonMetrics _buttonMetrics(
  JustButtonSize size,
  JustSpacingScheme spacing,
  JustTypographyScheme typography,
) {
  final (
    double height,
    double paddingH,
    TextStyle base,
    double iconSize,
  ) = switch (size) {
    .xs => (28.0, spacing.sm, typography.caption, 14.0),
    .sm => (32.0, spacing.md, typography.bodySm, 16.0),
    .md => (40.0, spacing.lg, typography.bodyMd, 18.0),
    .lg => (48.0, spacing.xl, typography.bodyLg, 20.0),
    .xl => (56.0, spacing.xxl, typography.headingSm, 22.0),
  };
  return (
    height: height,
    paddingH: paddingH,
    textStyle: base.copyWith(fontWeight: .w500),
    iconSize: iconSize,
  );
}

/// Keeps only the outer corners of [radius] for a button inside an attached
/// [JustButtonGroup]; returns [radius] unchanged outside a group.
BorderRadius _attachedGroupRadius(
  BorderRadius radius,
  JustButtonGroupInfo? groupInfo,
  TextDirection textDirection,
) {
  if (groupInfo == null) return radius;

  final bool isFirst = groupInfo.index == 0;
  final bool isLast = groupInfo.index == groupInfo.totalCount - 1;
  if (isFirst && isLast) return radius;
  if (!isFirst && !isLast) return .zero;

  final bool horizontal = groupInfo.direction == .horizontal;
  final bool isRtl = textDirection == .rtl;
  return switch ((horizontal, isFirst)) {
    (true, true) =>
      isRtl
          ? .only(topRight: radius.topRight, bottomRight: radius.bottomRight)
          : .only(topLeft: radius.topLeft, bottomLeft: radius.bottomLeft),
    (true, false) =>
      isRtl
          ? .only(topLeft: radius.topLeft, bottomLeft: radius.bottomLeft)
          : .only(topRight: radius.topRight, bottomRight: radius.bottomRight),
    (false, true) => .only(topLeft: radius.topLeft, topRight: radius.topRight),
    (false, false) => .only(
      bottomLeft: radius.bottomLeft,
      bottomRight: radius.bottomRight,
    ),
  };
}

/// A layout component to group multiple buttons together.
class const JustButtonGroup({
  super.key,

  /// The children buttons.
  required final List<JustButton> children,

  /// The direction to layout the buttons.
  final Axis direction = .horizontal,

  /// Whether the buttons should be attached directly (sharing borders/corners).
  final bool attached = true,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    if (children.isEmpty) return const SizedBox.shrink();

    if (!attached) {
      final JustSpacingScheme spacing = context.justSpacing;
      return Flex(
        direction: direction,
        mainAxisSize: .min,
        spacing: spacing.sm, // Default small gap
        children: children,
      );
    }

    final double borderOverlap = context.justPresetTokens.containerBorderWidth;
    final TextDirection textDirection = Directionality.of(context);
    final double horizontalStep = textDirection == .rtl
        ? borderOverlap
        : -borderOverlap;

    return Flex(
      direction: direction,
      mainAxisSize: .min,
      children: <Widget>[
        for (int i = 0; i < children.length; i++) ...<Widget>[
          Builder(
            builder: (BuildContext context) {
              Widget button = JustButtonGroupInfo(
                index: i,
                totalCount: children.length,
                direction: direction,
                child: children[i],
              );
              if (i > 0) {
                final Offset offset = direction == .horizontal
                    ? Offset(i * horizontalStep, 0.0)
                    : Offset(0.0, i * -borderOverlap);
                button = Transform.translate(offset: offset, child: button);
              }
              return button;
            },
          ),
        ],
      ],
    );
  }
}
