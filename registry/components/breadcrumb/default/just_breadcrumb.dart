import 'dart:math' as math;

import 'package:flutter/services.dart'
    show KeyDownEvent, KeyEvent, KeyRepeatEvent, LogicalKeyboardKey;
import 'package:flutter/widgets.dart';
import 'package:just_ui_core/src/theme/preset_tokens.dart';
import 'package:just_ui_core/src/theme/theme_data.dart';
import 'package:just_ui_tokens/just_ui_tokens.dart'
    show JustColorScheme, JustMotionProfile;

import '../../theme/theme_data_material.dart';
import '../../theme/theme_provider.dart';
import '../shared/_shared_focus_indicator.dart';
import '../shared/_shared_pressable.dart';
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
class const JustBreadcrumb({
  super.key,

  /// The list of items in the breadcrumb trail.
  required final List<JustBreadcrumbItem> items,

  /// Custom separator widget displayed between items. Defaults to a standard text "/".
  final Widget? separator,

  /// Maximum number of items to display. If exceeded, middle items collapse into a single indicator.
  final int? maxItems,

  /// Custom collapsed indicator widget (defaults to standard "...").
  final Widget? collapsed,

  /// Custom style overrides.
  final JustBreadcrumbStyle? style,
}) extends StatelessWidget {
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
              typography.bodyMd.copyWith(color: colors.textSecondary),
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
        style?.activeColor ?? themeStyle?.activeColor ?? colors.textPrimary;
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
        selected: isLast ? true : null,
        excludeSemantics: true,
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
        final Color itemColor = isPressed || isHovered
            ? activeColor
            : normalColor;

        final Widget itemWidget = Semantics(
          label: item.label,
          link: true,
          selected: isLast ? true : null,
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
          child: FocusIndicator(
            isFocused: state.isFocusVisible,
            borderRadius: presetTokens.resolveBorderRadius(context.justRadius),
            child: itemWidget,
          ),
        );
      },
    );
  }
}

class const _JustBreadcrumbCollapsed({
  required final List<JustBreadcrumbItem> collapsedItems,
  required final Widget collapsedIndicator,
  final JustBreadcrumbStyle? style,
  final JustBreadcrumbStyle? themeStyle,
}) extends StatefulWidget {
  @override
  State<_JustBreadcrumbCollapsed> createState() =>
      _JustBreadcrumbCollapsedState();
}

class _JustBreadcrumbCollapsedState extends State<_JustBreadcrumbCollapsed> {
  final OverlayPortalController _controller = OverlayPortalController();
  final FocusNode _focusNode = FocusNode();
  final List<FocusNode> _itemFocusNodes = <FocusNode>[];
  bool _isMenuOpen = false;

  @override
  void initState() {
    super.initState();
    _syncItemFocusNodes();
  }

  @override
  void didUpdateWidget(covariant _JustBreadcrumbCollapsed oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.collapsedItems.length != oldWidget.collapsedItems.length) {
      _syncItemFocusNodes();
    }
  }

  void _syncItemFocusNodes() {
    final int target = widget.collapsedItems.length;
    while (_itemFocusNodes.length < target) {
      final int idx = _itemFocusNodes.length;
      _itemFocusNodes.add(FocusNode(debugLabel: 'breadcrumb_menu_item_$idx'));
    }
    while (_itemFocusNodes.length > target) {
      _itemFocusNodes.removeLast().dispose();
    }
  }

  int _findEnabledItem({required bool fromStart}) {
    if (fromStart) {
      for (int i = 0; i < widget.collapsedItems.length; i++) {
        if (widget.collapsedItems[i].onTap != null) return i;
      }
    } else {
      for (int i = widget.collapsedItems.length - 1; i >= 0; i--) {
        if (widget.collapsedItems[i].onTap != null) return i;
      }
    }
    return -1;
  }

  int _findNextEnabledItem(int fromIndex, int step) {
    final int count = widget.collapsedItems.length;
    if (count == 0) return -1;
    for (int offset = 1; offset <= count; offset++) {
      final int candidate = (fromIndex + step * offset) % count;
      if (widget.collapsedItems[candidate].onTap != null) {
        return candidate;
      }
    }
    return -1;
  }

  void _openMenu() {
    _controller.show();
    setState(() => _isMenuOpen = true);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted || !_isMenuOpen) return;
      final int firstEnabled = _findEnabledItem(fromStart: true);
      if (firstEnabled != -1 && firstEnabled < _itemFocusNodes.length) {
        _itemFocusNodes[firstEnabled].requestFocus();
      }
    });
  }

  void _closeMenu({bool restoreFocus = false}) {
    if (!_controller.isShowing && !_isMenuOpen) return;
    _controller.hide();
    if (mounted) {
      setState(() => _isMenuOpen = false);
    }
    if (restoreFocus && mounted && _focusNode.canRequestFocus) {
      _focusNode.requestFocus();
    }
  }

  void _toggleMenu() {
    if (_isMenuOpen) {
      _closeMenu(restoreFocus: true);
    } else {
      _openMenu();
    }
  }

  KeyEventResult _handleMenuItemKey(int index, KeyEvent event) {
    if (event is! KeyDownEvent && event is! KeyRepeatEvent) {
      return .ignored;
    }
    final LogicalKeyboardKey key = event.logicalKey;
    if (key == .escape) {
      _closeMenu(restoreFocus: true);
      return .handled;
    }
    if (key == .enter || key == .space) {
      final JustBreadcrumbItem item = widget.collapsedItems[index];
      if (event is KeyDownEvent && item.onTap != null) {
        _closeMenu(restoreFocus: true);
        item.onTap?.call();
        return .handled;
      }
      return .ignored;
    }
    int target = -1;
    if (key == .arrowDown) {
      target = _findNextEnabledItem(index, 1);
    } else if (key == .arrowUp) {
      target = _findNextEnabledItem(index, -1);
    } else if (key == .home) {
      target = _findEnabledItem(fromStart: true);
    } else if (key == .end) {
      target = _findEnabledItem(fromStart: false);
    }
    if (target == -1 || target >= _itemFocusNodes.length) {
      return .ignored;
    }
    _itemFocusNodes[target].requestFocus();
    return .handled;
  }

  @override
  void dispose() {
    for (final FocusNode node in _itemFocusNodes) {
      node.dispose();
    }
    _itemFocusNodes.clear();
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
    final BorderRadius menuRadius = presetTokens.resolveBorderRadius(radius);
    final List<BoxShadow> menuShadows = presetTokens.resolveShadow(
      shadows,
      .md,
      isPressed: false,
    );

    return OverlayPortal.overlayChildLayoutBuilder(
      controller: _controller,
      overlayChildBuilder: (BuildContext context, OverlayChildLayoutInfo info) {
        // targetOffset represents the top-left coordinate of the child widget
        final Offset targetOffset = MatrixUtils.transformPoint(
          info.childPaintTransform,
          .zero,
        );

        final Size viewportSize = MediaQuery.sizeOf(context);
        final double viewportWidth = viewportSize.width;
        final double viewportHeight = viewportSize.height;
        final double horizontalMargin = spacing.sm;
        final bool isRtl = Directionality.of(context) == .rtl;
        final double maxMenuWidth = (viewportWidth - horizontalMargin * 2.0)
            .clamp(0.0, 240.0);
        final double minMenuWidth = maxMenuWidth < 160.0 ? maxMenuWidth : 160.0;
        final double maxOffset =
            (viewportWidth - maxMenuWidth - horizontalMargin).clamp(
              horizontalMargin,
              viewportWidth,
            );
        final double clampedLeft = targetOffset.dx.clamp(
          horizontalMargin,
          maxOffset,
        );
        final double triggerRight =
            viewportWidth - (targetOffset.dx + info.childSize.width);
        final double clampedRight = triggerRight.clamp(
          horizontalMargin,
          maxOffset,
        );

        final double shadowBottom = menuShadows.fold<double>(
          0.0,
          (double maxB, BoxShadow s) =>
              math.max(maxB, s.offset.dy + s.blurRadius),
        );
        final double estimatedMenuHeight =
            widget.collapsedItems.length * 36.0 + spacing.xs * 2.0;
        final double belowTop =
            targetOffset.dy + info.childSize.height + spacing.xs;
        final double spaceBelow =
            viewportHeight - belowTop - spacing.sm - shadowBottom;
        final double spaceAbove = targetOffset.dy - spacing.xs - spacing.sm;
        final bool openUpward =
            spaceBelow < estimatedMenuHeight && spaceAbove > spaceBelow;
        final double maxMenuHeight = math.max(
          0.0,
          openUpward ? spaceAbove : spaceBelow,
        );

        return Stack(
          children: <Widget>[
            GestureDetector(
              behavior: HitTestBehavior.translucent,
              onTap: () => _closeMenu(),
              child: const SizedBox.expand(),
            ),
            Positioned(
              left: isRtl ? null : clampedLeft,
              right: isRtl ? clampedRight : null,
              top: openUpward ? null : belowTop,
              bottom: openUpward
                  ? (viewportHeight - targetOffset.dy + spacing.xs).clamp(
                      spacing.sm,
                      viewportHeight,
                    )
                  : null,
              child: TapRegion(
                onTapOutside: (_) => _closeMenu(),
                child: Container(
                  constraints: BoxConstraints(
                    minWidth: minMenuWidth,
                    maxWidth: maxMenuWidth,
                    maxHeight: maxMenuHeight,
                  ),
                  decoration: BoxDecoration(
                    color: colors.raised,
                    borderRadius: menuRadius,
                    border: .all(
                      color: presetTokens.resolveContainerBorderColor(colors),
                      width: presetTokens.containerBorderWidth,
                    ),
                    boxShadow: menuShadows,
                  ),
                  padding: .symmetric(vertical: spacing.xs),
                  child: SingleChildScrollView(
                    child: Column(
                      mainAxisSize: .min,
                      crossAxisAlignment: .stretch,
                      children: List<Widget>.generate(
                        widget.collapsedItems.length,
                        (int index) {
                          final JustBreadcrumbItem item =
                              widget.collapsedItems[index];
                          final bool isEnabled = item.onTap != null;
                          return Semantics(
                            button: isEnabled,
                            enabled: isEnabled,
                            label: item.label,
                            excludeSemantics: true,
                            child: JustPressable(
                              enabled: isEnabled,
                              focusNode: _itemFocusNodes[index],
                              onKeyEvent: (FocusNode node, KeyEvent event) =>
                                  _handleMenuItemKey(index, event),
                              onTap: isEnabled
                                  ? () {
                                      _closeMenu(restoreFocus: true);
                                      item.onTap?.call();
                                    }
                                  : null,
                              builder:
                                  (
                                    BuildContext context,
                                    JustInteractionState state,
                                  ) {
                                    final bool isHovered = state.isHovered;
                                    final bool isPressed = state.isPressed;
                                    final Color itemBg = isPressed || isHovered
                                        ? colors.hoverFill
                                        : const Color(0x00000000);
                                    final Color itemFg = isEnabled
                                        ? colors.textSecondary
                                        : colors.textDisabled;

                                    return FocusIndicator(
                                      isFocused: state.isFocusVisible,
                                      borderRadius: menuRadius,
                                      drawInside: true,
                                      child: Container(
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
                                      ),
                                    );
                                  },
                            ),
                          );
                        },
                      ),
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
        onTap: _toggleMenu,
        builder: (BuildContext context, JustInteractionState state) {
          final bool isHovered = state.isHovered;
          final bool isPressed = state.isPressed;
          final Widget collapsedIndicatorWidget = ConstrainedBox(
            constraints: const BoxConstraints(minWidth: 24.0, minHeight: 24.0),
            child: Center(
              widthFactor: 1.0,
              heightFactor: 1.0,
              child: Container(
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
                                ? colors.textPrimary
                                : colors.textSecondary,
                          ),
                  child: widget.collapsedIndicator,
                ),
              ),
            ),
          );

          return Semantics(
            label: 'Show collapsed breadcrumbs',
            button: true,
            expanded: _isMenuOpen,
            excludeSemantics: true,
            child: presetTokens.buildPressEffect(
              isPressed: isPressed,
              animations: animations,
              child: FocusIndicator(
                isFocused: state.isFocusVisible,
                borderRadius: menuRadius,
                child: collapsedIndicatorWidget,
              ),
            ),
          );
        },
      ),
    );
  }
}
