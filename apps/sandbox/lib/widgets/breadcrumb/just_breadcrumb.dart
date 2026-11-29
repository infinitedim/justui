// justui-meta: registry=dfa88616f11842a3ac39257cfa8a18b73a9ef244a2561bf51190d720a5051967 local=37b92482f8726c25bec7d1a199c49839907968cac0a7d6007383d24391381063
import 'package:flutter/widgets.dart';
import 'package:sandbox/core/just_ui_core.dart';

import '../shared/just_pressable.dart';
import 'just_breadcrumb_style.dart';
import 'just_breadcrumb_theme.dart';

/// Represents an individual navigation link within a [JustBreadcrumb].
class JustBreadcrumbItem {
  /// The label text of the breadcrumb item.
  final String label;

  /// Callback executed when the item is tapped.
  /// If null, the item behaves as a static current-page label.
  final VoidCallback? onTap;

  /// An optional leading icon.
  final Widget? icon;

  /// Creates a [JustBreadcrumbItem] configuration.
  const JustBreadcrumbItem({required this.label, this.onTap, this.icon});
}

/// A breadcrumb trail component that provides clean horizontal hierarchy navigation.
///
/// Under zero-Material dependency constraints, it supports custom separators,
/// auto-collapsing middle items when length exceeds [maxItems], and showing collapsed
/// items inside a custom floating dropdown menu when the collapse indicator is clicked.
class JustBreadcrumb extends StatelessWidget {
  /// The list of items in the breadcrumb trail.
  final List<JustBreadcrumbItem> items;

  /// Custom separator widget displayed between items. Defaults to a standard text "/".
  final Widget? separator;

  /// Maximum number of items to display. If exceeded, middle items collapse into a single indicator.
  final int? maxItems;

  /// Custom collapsed indicator widget (defaults to standard "...").
  final Widget? collapsed;

  /// Custom style overrides.
  final JustBreadcrumbStyle? style;

  const JustBreadcrumb({
    super.key,
    required this.items,
    this.separator,
    this.maxItems,
    this.collapsed,
    this.style,
  });

  @override
  Widget build(BuildContext context) {
    if (items.isEmpty) return const SizedBox.shrink();

    final JustColorScheme colors = JustThemeProvider.of(
      context,
      aspect: .colors,
    ).theme.colors;
    final JustTypographyScheme typography = JustThemeProvider.of(
      context,
      aspect: .typography,
    ).theme.typography;
    final JustSpacingScheme spacing = JustThemeProvider.of(
      context,
      aspect: .spacing,
    ).theme.spacing;

    final JustPresetTokens presetTokens = context.justPresetTokens;
    final JustBreadcrumbStyle? themeStyle = context
        .justThemeExtension<JustBreadcrumbTheme>()
        ?.style;
    final EdgeInsets resolvedItemPadding =
        style?.itemPadding ??
        themeStyle?.itemPadding ??
        .symmetric(horizontal: spacing.sm);

    // Resolve separator widget
    final Widget resolvedSeparator =
        separator ??
        Text(
          '/',
          style:
              style?.separatorStyle ??
              themeStyle?.separatorStyle ??
              typography.bodyMd.copyWith(
                color: presetTokens.showsDefaultBorder
                    ? colors.borderDefault
                    : colors.textSecondary,
              ),
        );

    // Resolve collapsed widget
    final Widget resolvedCollapsed =
        collapsed ?? const Text('...', style: TextStyle(fontWeight: .w600));

    final EdgeInsets finalPadding =
        style?.padding ??
        themeStyle?.padding ??
        .symmetric(vertical: spacing.sm);

    // Generate list of items to render
    final List<Widget> children = <Widget>[];
    final bool hasCollapse =
        maxItems != null && items.length > maxItems! && maxItems! >= 2;

    if (!hasCollapse) {
      for (int i = 0; i < items.length; i++) {
        final bool isLast = i == items.length - 1;
        children.add(_buildItem(context, items[i], isLast, themeStyle));
        if (!isLast) {
          children.add(
            Padding(padding: resolvedItemPadding, child: resolvedSeparator),
          );
        }
      }
    } else {
      // Always keep the first item
      children.add(_buildItem(context, items.first, false, themeStyle));
      children.add(
        Padding(padding: resolvedItemPadding, child: resolvedSeparator),
      );

      // Group middle collapsed items
      final List<JustBreadcrumbItem> collapsedItems = items.sublist(
        1,
        items.length - 1,
      );
      children.add(
        _JustBreadcrumbCollapsed(
          collapsedItems: collapsedItems,
          collapsedIndicator: resolvedCollapsed,
          style: style,
          themeStyle: themeStyle,
        ),
      );
      children.add(
        Padding(padding: resolvedItemPadding, child: resolvedSeparator),
      );

      // Always keep the last item
      children.add(_buildItem(context, items.last, true, themeStyle));
    }

    return Padding(
      padding: finalPadding,
      child: SingleChildScrollView(
        scrollDirection: .horizontal,
        child: Row(mainAxisSize: .min, children: children),
      ),
    );
  }

  Widget _buildItem(
    BuildContext context,
    JustBreadcrumbItem item,
    bool isLast,
    JustBreadcrumbStyle? themeStyle,
  ) {
    final JustColorScheme colors = context.justColors;
    final JustTypographyScheme typography = context.justTypo;
    final JustSpacingScheme spacing = context.justSpacing;
    final JustPresetTokens presetTokens = context.justPresetTokens;
    final JustMotionProfile animations = context.justAnimations;

    final bool isClickable = item.onTap != null;

    final Color normalColor =
        style?.color ??
        themeStyle?.color ??
        (isLast ? colors.textPrimary : colors.textSecondary);
    final Color activeColor =
        style?.activeColor ?? themeStyle?.activeColor ?? colors.borderFocus;
    final TextStyle baseTextStyle = isLast
        ? (style?.activeTextStyle ??
              themeStyle?.activeTextStyle ??
              typography.bodyMd.copyWith(fontWeight: .w600))
        : (style?.textStyle ?? themeStyle?.textStyle ?? typography.bodyMd);
    final EdgeInsets resolvedItemPadding =
        style?.itemPadding ??
        themeStyle?.itemPadding ??
        .symmetric(horizontal: spacing.xs);

    if (!isClickable) {
      return Semantics(
        label: item.label,
        child: Padding(
          padding: resolvedItemPadding,
          child: Row(
            mainAxisSize: .min,
            children: <Widget>[
              if (item.icon != null) ...<Widget>[
                IconTheme.merge(
                  data: IconThemeData(size: 16.0, color: normalColor),
                  child: item.icon!,
                ),
                SizedBox(width: spacing.xs),
              ],
              Text(
                item.label,
                style: baseTextStyle.copyWith(color: normalColor),
              ),
            ],
          ),
        ),
      );
    }

    return JustPressable(
      onTap: item.onTap,
      builder: (BuildContext context, JustInteractionState state) {
        final bool isHovered = state.isHovered;
        final bool isPressed = state.isPressed;
        final Color itemColor = isPressed
            ? activeColor.withValues(alpha: 0.8)
            : (isHovered ? activeColor : normalColor);

        final Widget itemWidget = Semantics(
          label: item.label,
          link: true,
          child: Padding(
            padding: resolvedItemPadding,
            child: Row(
              mainAxisSize: .min,
              children: <Widget>[
                if (item.icon != null) ...<Widget>[
                  IconTheme.merge(
                    data: IconThemeData(size: 16.0, color: itemColor),
                    child: item.icon!,
                  ),
                  SizedBox(width: spacing.xs),
                ],
                Text(
                  item.label,
                  style: baseTextStyle.copyWith(
                    color: itemColor,
                    decoration: isHovered ? .underline : .none,
                  ),
                ),
              ],
            ),
          ),
        );

        return presetTokens.buildPressEffect(
          isPressed: isPressed,
          animations: animations,
          child: itemWidget,
        );
      },
    );
  }
}

class _JustBreadcrumbCollapsed extends StatefulWidget {
  final List<JustBreadcrumbItem> collapsedItems;
  final Widget collapsedIndicator;
  final JustBreadcrumbStyle? style;
  final JustBreadcrumbStyle? themeStyle;

  const _JustBreadcrumbCollapsed({
    required this.collapsedItems,
    required this.collapsedIndicator,
    this.style,
    this.themeStyle,
  });

  @override
  State<_JustBreadcrumbCollapsed> createState() =>
      _JustBreadcrumbCollapsedState();
}

class _JustBreadcrumbCollapsedState extends State<_JustBreadcrumbCollapsed> {
  final OverlayPortalController _controller = OverlayPortalController();
  final FocusNode _focusNode = FocusNode();

  @override
  void dispose() {
    _focusNode.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final JustColorScheme colors = context.justColors;
    final JustTypographyScheme typography = context.justTypo;
    final JustSpacingScheme spacing = context.justSpacing;
    final JustRadiusScheme radius = context.justRadius;
    final JustShadowScheme shadows = context.justShadows;
    final JustPresetTokens presetTokens = context.justPresetTokens;
    final JustMotionProfile animations = context.justAnimations;

    return OverlayPortal.overlayChildLayoutBuilder(
      controller: _controller,
      overlayChildBuilder: (BuildContext context, OverlayChildLayoutInfo info) {
        // targetOffset represents the top-left coordinate of the child widget
        final Offset targetOffset = MatrixUtils.transformPoint(
          info.childPaintTransform,
          .zero,
        );

        return Stack(
          children: <Widget>[
            GestureDetector(
              behavior: HitTestBehavior.translucent,
              onTap: () => _controller.hide(),
              child: const SizedBox.expand(),
            ),
            Positioned(
              left: targetOffset.dx,
              top: targetOffset.dy + info.childSize.height + spacing.xs,
              child: TapRegion(
                onTapOutside: (_) => _controller.hide(),
                child: Container(
                  constraints: const BoxConstraints(
                    minWidth: 160,
                    maxWidth: 240,
                  ),
                  decoration: BoxDecoration(
                    color: colors.elevated,
                    borderRadius: .all(radius.md),
                    border: .all(
                      color: presetTokens.showsDefaultBorder
                          ? colors.textPrimary
                          : colors.borderDefault,
                      width: presetTokens.borderWidth,
                    ),
                    boxShadow: shadows.md,
                  ),
                  padding: .symmetric(vertical: spacing.xs),
                  child: SingleChildScrollView(
                    child: Column(
                      mainAxisSize: .min,
                      crossAxisAlignment: .stretch,
                      children: widget.collapsedItems.map((
                        JustBreadcrumbItem item,
                      ) {
                        return JustPressable(
                          onTap: () {
                            _controller.hide();
                            item.onTap?.call();
                          },
                          builder:
                              (
                                BuildContext context,
                                JustInteractionState state,
                              ) {
                                final bool isHovered = state.isHovered;
                                final bool isPressed = state.isPressed;
                                final Color itemBg = isPressed
                                    ? colors.borderFocus.withValues(alpha: 0.15)
                                    : (isHovered
                                          ? colors.borderFocus.withValues(
                                              alpha: 0.08,
                                            )
                                          : const Color(0x00000000));
                                final Color itemFg = item.onTap != null
                                    ? (isHovered || isPressed
                                          ? colors.borderFocus
                                          : colors.textPrimary)
                                    : colors.textDisabled;

                                return Container(
                                  color: itemBg,
                                  padding: .symmetric(
                                    horizontal: spacing.md,
                                    vertical: spacing.sm,
                                  ),
                                  child: Row(
                                    children: <Widget>[
                                      if (item.icon != null) ...<Widget>[
                                        IconTheme.merge(
                                          data: IconThemeData(
                                            size: 16.0,
                                            color: itemFg,
                                          ),
                                          child: item.icon!,
                                        ),
                                        SizedBox(width: spacing.sm),
                                      ],
                                      Expanded(
                                        child: Text(
                                          item.label,
                                          style:
                                              (widget.style?.textStyle ??
                                                      widget
                                                          .themeStyle
                                                          ?.textStyle ??
                                                      typography.bodySm)
                                                  .copyWith(
                                                    color: itemFg,
                                                    fontWeight: .w400,
                                                  ),
                                          maxLines: 1,
                                          overflow: .ellipsis,
                                        ),
                                      ),
                                    ],
                                  ),
                                );
                              },
                        );
                      }).toList(),
                    ),
                  ),
                ),
              ),
            ),
          ],
        );
      },
      child: JustPressable(
        focusNode: _focusNode,
        onTap: () => _controller.toggle(),
        builder: (BuildContext context, JustInteractionState state) {
          final bool isHovered = state.isHovered;
          final bool isPressed = state.isPressed;
          final Widget collapsedIndicatorWidget = Container(
            padding:
                widget.style?.itemPadding ??
                widget.themeStyle?.itemPadding ??
                .symmetric(horizontal: spacing.xs),
            child: DefaultTextStyle(
              style:
                  (widget.style?.textStyle ??
                          widget.themeStyle?.textStyle ??
                          typography.bodyMd)
                      .copyWith(
                        color: isHovered || isPressed
                            ? (presetTokens.showsDefaultBorder
                                  ? colors.textPrimary
                                  : colors.borderFocus)
                            : colors.textSecondary,
                      ),
              child: widget.collapsedIndicator,
            ),
          );

          return Semantics(
            label: 'Show collapsed breadcrumbs',
            button: true,
            child: presetTokens.buildPressEffect(
              isPressed: isPressed,
              animations: animations,
              child: collapsedIndicatorWidget,
            ),
          );
        },
      ),
    );
  }
}
