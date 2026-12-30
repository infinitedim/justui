import 'package:flutter/widgets.dart';
import 'package:just_ui_core/src/theme/preset_tokens.dart';
import 'package:just_ui_core/src/theme/theme_data.dart';
import 'package:just_ui_tokens/just_ui_tokens.dart';

import '../../theme/theme_data_material.dart';
import '../../theme/theme_provider.dart';
import '../shared/_shared_pressable.dart';
import '../shared/_shared_focus_indicator.dart';
import 'just_card_style.dart';
import 'just_card_theme.dart';

/// A highly customizable, beautiful Card component adhering to JustUI design system.
///
/// Supports elevated, outlined, and filled visual variants, custom header/footer
/// sections with dividers, and interactive pressed (scale-down) and hover/focus states.
///
/// Can be composed semantically using [JustCardHeader], [JustCardTitle], [JustCardDescription],
/// [JustCardContent], and [JustCardFooter] for advanced card designs.
class const JustCard({
  super.key,

  /// The main body content of the card.
  required final Widget child,

  /// The visual variant style. Defaults to [.elevated].
  final JustCardVariant variant = .elevated,

  /// Optional widget displayed at the top of the card.
  final Widget? header,

  /// Optional widget displayed at the bottom of the card.
  final Widget? footer,

  /// Inner padding of the card body. Defaults to [JustSpacing.lg].
  final EdgeInsets? padding,

  /// Outer margin around the card.
  final EdgeInsets? margin,

  /// Fixed width of the card.
  final double? width,

  /// Fixed height of the card.
  final double? height,

  /// Callback executed when the card is tapped. If provided, the card becomes interactive.
  final VoidCallback? onTap,

  /// Per-instance style overrides.
  final JustCardStyle? style,
}) extends StatelessWidget {
  /// Named constructor for elevated shadow-based cards.
  const new elevated({
    Key? key,
    required Widget child,
    Widget? header,
    Widget? footer,
    EdgeInsets? padding,
    EdgeInsets? margin,
    double? width,
    double? height,
    VoidCallback? onTap,
    JustCardStyle? style,
  }) : this(
         key: key,
         child: child,
         variant: .elevated,
         header: header,
         footer: footer,
         padding: padding,
         margin: margin,
         width: width,
         height: height,
         onTap: onTap,
         style: style,
       );

  /// Named constructor for border-outlined cards.
  const new outlined({
    Key? key,
    required Widget child,
    Widget? header,
    Widget? footer,
    EdgeInsets? padding,
    EdgeInsets? margin,
    double? width,
    double? height,
    VoidCallback? onTap,
    JustCardStyle? style,
  }) : this(
         key: key,
         child: child,
         variant: .outlined,
         header: header,
         footer: footer,
         padding: padding,
         margin: margin,
         width: width,
         height: height,
         onTap: onTap,
         style: style,
       );

  /// Named constructor for filled solid background cards.
  const new filled({
    Key? key,
    required Widget child,
    Widget? header,
    Widget? footer,
    EdgeInsets? padding,
    EdgeInsets? margin,
    double? width,
    double? height,
    VoidCallback? onTap,
    JustCardStyle? style,
  }) : this(
         key: key,
         child: child,
         variant: .filled,
         header: header,
         footer: footer,
         padding: padding,
         margin: margin,
         width: width,
         height: height,
         onTap: onTap,
         style: style,
       );

  @override
  Widget build(BuildContext context) {
    // Resolve theme extension values
    final JustCardTheme? globalCardTheme = context
        .justThemeExtension<JustCardTheme>();
    final JustCardStyle? themeStyle = globalCardTheme?.style;

    // Aspect-based subscriptions for optimal rebuild performance
    final JustColorScheme colors = context.justColors;
    final JustSpacingScheme spacing = context.justSpacing;
    final JustRadiusScheme radius = context.justRadius;
    final JustShadowScheme shadows = context.justShadows;
    final JustPresetTokens presetTokens = context.justPresetTokens;
    final JustMotionProfile animations = context.justAnimations;

    final bool isInteractive = onTap != null;

    // Resolve base colors and shadows depending on the card variant
    final Color defaultBg;
    final List<BoxShadow> defaultShadows;

    switch (variant) {
      case .elevated:
        defaultBg = colors.surface;
        defaultShadows = shadows.md;
        break;
      case .outlined:
        defaultBg = colors.surface;
        defaultShadows = const <BoxShadow>[];
        break;
      case .filled:
        defaultBg = colors.sunken;
        defaultShadows = const <BoxShadow>[];
        break;
    }

    // Resolve structural values with preference order: widget parameter -> theme extension -> default
    final Color resolvedBgColor =
        style?.backgroundColor ?? themeStyle?.backgroundColor ?? defaultBg;
    final Color resolvedBorderColor =
        style?.borderColor ??
        themeStyle?.borderColor ??
        presetTokens.resolveContainerBorderColor(colors);
    final double resolvedBorderWidth =
        style?.borderWidth ??
        themeStyle?.borderWidth ??
        presetTokens.containerBorderWidth;
    final BorderRadius resolvedBorderRadius =
        style?.borderRadius ??
        themeStyle?.borderRadius ??
        presetTokens.resolveBorderRadius(radius);
    final EdgeInsets resolvedPadding =
        style?.padding ?? themeStyle?.padding ?? .all(spacing.lg);
    final EdgeInsets resolvedMargin =
        style?.margin ?? themeStyle?.margin ?? .zero;

    final EdgeInsets resolvedHeaderPadding =
        style?.headerPadding ??
        themeStyle?.headerPadding ??
        .symmetric(horizontal: spacing.lg, vertical: spacing.md);
    final EdgeInsets resolvedFooterPadding =
        style?.footerPadding ??
        themeStyle?.footerPadding ??
        .symmetric(horizontal: spacing.lg, vertical: spacing.md);
    final Color resolvedHeaderDividerColor =
        style?.headerDividerColor ??
        themeStyle?.headerDividerColor ??
        colors.borderSubtle;
    final Color resolvedFooterDividerColor =
        style?.footerDividerColor ??
        themeStyle?.footerDividerColor ??
        colors.borderSubtle;

    final JustTypographyScheme typography = context.justTypo;
    final List<BoxShadow>? customShadows =
        style?.shadows ?? themeStyle?.shadows;
    final List<BoxShadow> baseShadows = customShadows ?? defaultShadows;
    final List<BoxShadow> hoverShadows =
        customShadows ?? (variant == .elevated ? shadows.lg : defaultShadows);

    final double dividerThickness = presetTokens.resolveSeparatorThickness(1.0);

    Widget buildCardContent(bool isHovered, bool isPressed) {
      final List<BoxShadow> activeShadows = isHovered
          ? hoverShadows
          : baseShadows;
      final Offset pressOffset = activeShadows.isEmpty
          ? .zero
          : activeShadows.last.offset;
      final List<BoxShadow> resolvedShadows =
          isPressed && presetTokens.shadowOffset != Offset.zero
          ? const <BoxShadow>[]
          : presetTokens.resolvePressedShadows(
              activeShadows,
              isPressed: isPressed,
            );
      final BorderSide borderSide = resolvedBorderWidth > 0.0
          ? BorderSide(color: resolvedBorderColor, width: resolvedBorderWidth)
          : .none;

      final Container cardLayout = Container(
        width: width,
        height: height,
        margin: resolvedMargin,
        decoration: BoxDecoration(
          color: resolvedBgColor,
          borderRadius: resolvedBorderRadius,
          border: .fromBorderSide(borderSide),
          boxShadow: resolvedShadows,
        ),
        child: DefaultTextStyle(
          style: typography.bodyMd.copyWith(color: colors.textPrimary),
          child: IconTheme.merge(
            data: IconThemeData(color: colors.textPrimary),
            child: Column(
              mainAxisSize: .min,
              crossAxisAlignment: .stretch,
              children: <Widget>[
                if (header != null) ...<Widget>[
                  JustCardHeader(
                    padding: resolvedHeaderPadding,
                    child: header!,
                  ),
                  Container(
                    height: dividerThickness,
                    color: resolvedHeaderDividerColor,
                  ),
                ],
                Padding(padding: resolvedPadding, child: child),
                if (footer != null) ...<Widget>[
                  Container(
                    height: dividerThickness,
                    color: resolvedFooterDividerColor,
                  ),
                  JustCardFooter(
                    padding: resolvedFooterPadding,
                    child: footer!,
                  ),
                ],
              ],
            ),
          ),
        ),
      );

      if (isInteractive) {
        final double scaleFactor =
            style?.scaleOnPress ?? themeStyle?.scaleOnPress ?? 0.99;
        return presetTokens.buildPressEffect(
          child: cardLayout,
          isPressed: isPressed,
          animations: animations,
          customOffset: pressOffset,
          customScale: scaleFactor,
        );
      }

      return cardLayout;
    }

    if (isInteractive) {
      return Semantics(
        button: true,
        enabled: true,
        child: JustPressable(
          enabled: true,
          onTap: onTap,
          builder: (BuildContext context, JustInteractionState state) {
            return FocusIndicator(
              isFocused: state.isFocusVisible,
              borderRadius: resolvedBorderRadius,
              child: buildCardContent(state.isHovered, state.isPressed),
            );
          },
        ),
      );
    }

    return buildCardContent(false, false);
  }
}

/// Composable header sub-widget for [JustCard].
/// Composable header sub-widget for [JustCard].
class const JustCardHeader({
  super.key,

  /// The header content.
  required final Widget child,

  /// Custom padding override.
  final EdgeInsets? padding,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final JustSpacingScheme spacing = JustThemeProvider.of(
      context,
      aspect: .spacing,
    ).theme.spacing;
    final JustCardTheme? globalCardTheme = context
        .justThemeExtension<JustCardTheme>();
    final JustCardStyle? themeStyle = globalCardTheme?.style;

    final EdgeInsets resolvedPadding =
        padding ??
        themeStyle?.headerPadding ??
        .symmetric(horizontal: spacing.lg, vertical: spacing.md);

    return Padding(
      padding: resolvedPadding,
      child: Column(
        mainAxisSize: .min,
        crossAxisAlignment: .start,
        children: <Widget>[child],
      ),
    );
  }
}

/// Composable title sub-widget for [JustCard], usually placed inside [JustCardHeader].
/// Composable title sub-widget for [JustCard], usually placed inside [JustCardHeader].
class const JustCardTitle({
  super.key,

  /// The title content.
  required final Widget child,

  /// Custom text style override.
  final TextStyle? style,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final JustColorScheme colors = JustThemeProvider.of(
      context,
      aspect: .colors,
    ).theme.colors;
    final TextStyle defaultStyle = JustFluidTypo.headingMd(context)
        .copyWith(color: colors.textPrimary, fontWeight: .w600);

    return DefaultTextStyle(style: defaultStyle.merge(style), child: child);
  }
}

/// Composable description sub-widget for [JustCard], usually placed inside [JustCardHeader].
/// Composable description sub-widget for [JustCard], usually placed inside [JustCardHeader].
class const JustCardDescription({
  super.key,

  /// The description content.
  required final Widget child,

  /// Custom text style override.
  final TextStyle? style,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final JustColorScheme colors = JustThemeProvider.of(
      context,
      aspect: .colors,
    ).theme.colors;
    final TextStyle defaultStyle = JustFluidTypo.bodySm(context)
        .copyWith(color: colors.textSecondary);

    return DefaultTextStyle(style: defaultStyle.merge(style), child: child);
  }
}

/// Composable main body content sub-widget for [JustCard].
/// Composable main body content sub-widget for [JustCard].
class const JustCardContent({
  super.key,

  /// The body content.
  required final Widget child,

  /// Custom padding override.
  final EdgeInsets? padding,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final JustSpacingScheme spacing = JustThemeProvider.of(
      context,
      aspect: .spacing,
    ).theme.spacing;
    final JustCardTheme? globalCardTheme = context
        .justThemeExtension<JustCardTheme>();
    final JustCardStyle? themeStyle = globalCardTheme?.style;

    final EdgeInsets resolvedPadding =
        padding ?? themeStyle?.padding ?? .all(spacing.lg);

    return Padding(padding: resolvedPadding, child: child);
  }
}

/// Composable footer sub-widget for [JustCard].
/// Composable footer sub-widget for [JustCard].
class const JustCardFooter({
  super.key,

  /// The footer content.
  required final Widget child,

  /// Custom padding override.
  final EdgeInsets? padding,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final JustSpacingScheme spacing = JustThemeProvider.of(
      context,
      aspect: .spacing,
    ).theme.spacing;
    final JustCardTheme? globalCardTheme = context
        .justThemeExtension<JustCardTheme>();
    final JustCardStyle? themeStyle = globalCardTheme?.style;

    final EdgeInsets resolvedPadding =
        padding ??
        themeStyle?.footerPadding ??
        .symmetric(horizontal: spacing.lg, vertical: spacing.md);

    return Padding(padding: resolvedPadding, child: child);
  }
}
