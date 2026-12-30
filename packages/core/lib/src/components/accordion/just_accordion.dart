import 'package:material_ui/material_ui.dart' show Icons;
import 'package:flutter/widgets.dart';
import 'package:just_ui_tokens/just_ui_tokens.dart';

import '../../theme/theme_data.dart';
import '../../theme/theme_data_material.dart';
import '../../theme/theme_provider.dart';
import '../../theme/preset_tokens.dart';
import '../shared/_shared_focus_indicator.dart';
import '../shared/_shared_pressable.dart';
import 'just_accordion_style.dart';
import 'just_accordion_theme.dart';
import 'just_accordion_variants.dart';

/// Data model representing an individual panel in the [JustAccordion].
class JustAccordionItem {
  /// The header title text.
  final String title;

  /// The widget content displayed when the panel is expanded.
  final Widget content;

  /// Optional subtitle text displayed below the title.
  final Widget? subtitle;

  /// Optional leading widget (such as an icon).
  final Widget? leading;

  /// Whether this item can be interacted with.
  final bool enabled;

  /// Creates a [JustAccordionItem].
  const JustAccordionItem({
    required this.title,
    required this.content,
    this.subtitle,
    this.leading,
    this.enabled = true,
  });
}

/// A highly customizable, accessible accordion component supporting single and multi-expansion.
class const JustAccordion({
  super.key,

  /// The list of accordion items to display.
  required final List<JustAccordionItem> items,

  /// If true, multiple items can be expanded concurrently.
  final bool allowMultiple = false,

  /// The indices of items that should be expanded initially.
  final Set<int>? initialExpanded,

  /// Callback when the set of expanded item indices changes.
  final ValueChanged<Set<int>>? onChanged,

  /// The visual layout variant.
  final JustAccordionVariant variant = .default_,

  /// Per-instance style overrides.
  final JustAccordionStyle? style,
}) extends StatefulWidget {
  @override
  State<JustAccordion> createState() => _JustAccordionState();
}

class _JustAccordionState extends State<JustAccordion> {
  late Set<int> _expandedIndices;

  @override
  void initState() {
    super.initState();
    _expandedIndices = Set<int>.from(widget.initialExpanded ?? <dynamic>{});
    if (!widget.allowMultiple && _expandedIndices.length > 1) {
      _expandedIndices = <int>{_expandedIndices.first};
    }
  }

  @override
  void didUpdateWidget(covariant JustAccordion oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.items.length < oldWidget.items.length) {
      _expandedIndices.removeWhere((int i) => i >= widget.items.length);
    }
    if (!widget.allowMultiple && _expandedIndices.length > 1) {
      _expandedIndices = <int>{_expandedIndices.first};
    }
  }

  void _toggleItem(int index) {
    if (!widget.items[index].enabled) return;

    setState(() {
      if (_expandedIndices.contains(index)) {
        _expandedIndices.remove(index);
      } else {
        if (!widget.allowMultiple) {
          _expandedIndices.clear();
        }
        _expandedIndices.add(index);
      }
    });

    if (widget.onChanged != null) {
      widget.onChanged!(Set<int>.from(_expandedIndices));
    }
  }

  @override
  Widget build(BuildContext context) {
    final JustAccordionTheme? accordionTheme = context
        .justThemeExtension<JustAccordionTheme>();
    final JustAccordionStyle? themeStyle = accordionTheme?.style;

    final JustColorScheme colors = context.justColors;
    final JustSpacingScheme spacing = context.justSpacing;
    final JustRadiusScheme radius = context.justRadius;
    final JustShadowScheme shadows = context.justShadows;
    final JustTypographyScheme typography = context.justTypo;
    final JustPresetTokens presetTokens = context.justPresetTokens;
    final JustMotionProfile animations = context.justMotion;

    final BorderRadius defaultBorderRadius = presetTokens.resolveBorderRadius(
      radius,
    );
    final BorderRadius finalRadius =
        widget.style?.borderRadius ??
        themeStyle?.borderRadius ??
        defaultBorderRadius;

    final Color? customBorderColor =
        widget.style?.borderColor ?? themeStyle?.borderColor;
    final Color dividerColor = customBorderColor ?? colors.borderSubtle;
    final double dividerThickness = presetTokens.resolveSeparatorThickness(1.0);

    if (widget.variant == .contained) {
      // Contained Variant: single outer container
      final Color borderColor =
          customBorderColor ?? presetTokens.resolveContainerBorderColor(colors);
      final List<BoxShadow> containerShadows =
          presetTokens.shadowOffset == .zero
          ? const <BoxShadow>[]
          : presetTokens.resolveShadow(shadows, .md, isPressed: false);

      return Container(
        decoration: BoxDecoration(
          color: colors.surface,
          border: .all(
            color: borderColor,
            width: presetTokens.containerBorderWidth,
          ),
          borderRadius: finalRadius,
          boxShadow: containerShadows,
        ),
        child: Column(
          mainAxisSize: .min,
          children: .generate(widget.items.length, (int index) {
            final JustAccordionItem item = widget.items[index];
            final bool isLast = index == widget.items.length - 1;

            return Column(
              mainAxisSize: .min,
              children: <Widget>[
                _JustAccordionItemWidget(
                  item: item,
                  isExpanded: _expandedIndices.contains(index),
                  onToggle: () => _toggleItem(index),
                  variant: widget.variant,
                  style: widget.style,
                  themeStyle: themeStyle,
                  presetTokens: presetTokens,
                  colors: colors,
                  spacing: spacing,
                  radius: radius,
                  shadows: shadows,
                  typography: typography,
                  animations: animations,
                  index: index,
                  totalItems: widget.items.length,
                ),
                if (!isLast)
                  Container(height: dividerThickness, color: dividerColor),
              ],
            );
          }),
        ),
      );
    }

    // Default (Flush) variant: items separated by divider lines
    return Column(
      mainAxisSize: .min,
      children: .generate(widget.items.length, (int index) {
        final JustAccordionItem item = widget.items[index];
        final bool isLast = index == widget.items.length - 1;

        final Widget child = _JustAccordionItemWidget(
          item: item,
          isExpanded: _expandedIndices.contains(index),
          onToggle: () => _toggleItem(index),
          variant: widget.variant,
          style: widget.style,
          themeStyle: themeStyle,
          presetTokens: presetTokens,
          colors: colors,
          spacing: spacing,
          radius: radius,
          shadows: shadows,
          typography: typography,
          animations: animations,
          index: index,
          totalItems: widget.items.length,
        );

        return Column(
          mainAxisSize: .min,
          children: <Widget>[
            child,
            if (!isLast)
              Container(height: dividerThickness, color: dividerColor),
          ],
        );
      }),
    );
  }
}

class const _JustAccordionItemWidget({
  required final JustAccordionItem item,
  required final bool isExpanded,
  required final VoidCallback onToggle,
  required final JustAccordionVariant variant,
  required final JustAccordionStyle? style,
  required final JustAccordionStyle? themeStyle,
  required final JustPresetTokens presetTokens,
  required final JustColorScheme colors,
  required final JustSpacingScheme spacing,
  required final JustRadiusScheme radius,
  required final JustShadowScheme shadows,
  required final JustTypographyScheme typography,
  required final JustMotionProfile animations,
  required final int index,
  required final int totalItems,
}) extends StatefulWidget {
  @override
  State<_JustAccordionItemWidget> createState() =>
      _JustAccordionItemWidgetState();
}

class _JustAccordionItemWidgetState extends State<_JustAccordionItemWidget>
    with SingleTickerProviderStateMixin {
  late AnimationController _controller;
  late Animation<double> _expandAnimation;
  late Animation<double> _rotationAnimation;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(
      vsync: this,
      duration: widget.animations.normal,
    );
    _updateAnimations();

    if (widget.isExpanded) {
      _controller.value = 1.0;
    }
  }

  void _updateAnimations() {
    _expandAnimation = _controller.drive(
      CurveTween(curve: widget.animations.defaultCurve),
    );
    _rotationAnimation = _controller.drive(
      Tween<double>(
        begin: 0.0,
        end: 0.5,
      ).chain(CurveTween(curve: widget.animations.defaultCurve)),
    );
  }

  @override
  void didUpdateWidget(covariant _JustAccordionItemWidget oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.animations != oldWidget.animations) {
      _controller.duration = widget.animations.normal;
      _updateAnimations();
    }
    if (widget.isExpanded != oldWidget.isExpanded) {
      if (_controller.duration == .zero) {
        _controller.value = widget.isExpanded ? 1.0 : 0.0;
      } else if (widget.isExpanded) {
        _controller.forward();
      } else {
        _controller.reverse();
      }
    }
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    // Resolve styling parameters
    final Color headerBg =
        widget.style?.headerBackgroundColor ??
        widget.themeStyle?.headerBackgroundColor ??
        widget.colors.surface;

    final Color contentBg =
        widget.style?.contentBackgroundColor ??
        widget.themeStyle?.contentBackgroundColor ??
        widget.colors.surface;

    final Color titleColor =
        widget.style?.titleColor ??
        widget.themeStyle?.titleColor ??
        widget.colors.textPrimary;

    final Color iconColor =
        widget.style?.iconColor ??
        widget.themeStyle?.iconColor ??
        widget.colors.textSecondary;

    final EdgeInsetsGeometry headerPadding =
        widget.style?.headerPadding ??
        widget.themeStyle?.headerPadding ??
        .symmetric(horizontal: widget.spacing.lg, vertical: widget.spacing.md);

    final EdgeInsetsGeometry contentPadding =
        widget.style?.contentPadding ??
        widget.themeStyle?.contentPadding ??
        .symmetric(horizontal: widget.spacing.lg, vertical: widget.spacing.md);

    final Color borderColor =
        widget.style?.borderColor ??
        widget.themeStyle?.borderColor ??
        widget.colors.borderSubtle;

    final BorderRadius defaultBorderRadius = widget.presetTokens
        .resolveBorderRadius(widget.radius);
    final BorderRadius finalRadius =
        widget.style?.borderRadius ??
        widget.themeStyle?.borderRadius ??
        defaultBorderRadius;
    final bool contained = widget.variant == .contained;
    final bool roundTop = contained && widget.index == 0;
    final bool roundBottom = contained && widget.index == widget.totalItems - 1;
    final BorderRadius headerRadius = contained
        ? .only(
            topLeft: roundTop ? finalRadius.topLeft : .zero,
            topRight: roundTop ? finalRadius.topRight : .zero,
            bottomLeft: roundBottom && !widget.isExpanded
                ? finalRadius.bottomLeft
                : .zero,
            bottomRight: roundBottom && !widget.isExpanded
                ? finalRadius.bottomRight
                : .zero,
          )
        : finalRadius;

    final Widget header = Row(
      children: <Widget>[
        if (widget.item.leading != null) ...<Widget>[
          widget.item.leading!,
          SizedBox(width: widget.spacing.sm),
        ],
        Expanded(
          child: Column(
            crossAxisAlignment: .start,
            mainAxisSize: .min,
            children: <Widget>[
              Text(
                widget.item.title,
                style: widget.typography.bodyMd.copyWith(
                  fontWeight: .w600,
                  color: widget.item.enabled
                      ? titleColor
                      : widget.colors.textDisabled,
                ),
              ),
              if (widget.item.subtitle != null) ...<Widget>[
                SizedBox(height: widget.spacing.xs),
                widget.item.subtitle!,
              ],
            ],
          ),
        ),
        SizedBox(width: widget.spacing.sm),
        RotationTransition(
          turns: _rotationAnimation,
          child: Icon(
            Icons.expand_more,
            color: widget.item.enabled ? iconColor : widget.colors.textDisabled,
            size: 20,
          ),
        ),
      ],
    );

    final Widget headerButton = Semantics(
      button: true,
      expanded: widget.isExpanded,
      enabled: widget.item.enabled,
      child: JustPressable(
        enabled: widget.item.enabled,
        onTap: widget.onToggle,
        builder: (BuildContext context, JustInteractionState state) {
          final Color resolvedHeaderBg = state.isHovered && widget.item.enabled
              ? widget.colors.hoverFill
              : headerBg;

          Widget innerHeader = Container(
            padding: headerPadding,
            color: resolvedHeaderBg,
            child: header,
          );

          if (widget.presetTokens.shadowOffset != .zero) {
            innerHeader = widget.presetTokens.buildPressEffect(
              isPressed: state.isPressed,
              animations: widget.animations,
              child: innerHeader,
            );
          }

          return FocusIndicator(
            isFocused: state.isFocusVisible,
            borderRadius: headerRadius,
            // Clip the header paint without clipping the outer focus ring.
            child: contained
                ? ClipRRect(borderRadius: headerRadius, child: innerHeader)
                : innerHeader,
          );
        },
      ),
    );

    Widget contentArea = SizeTransition(
      sizeFactor: _expandAnimation,
      child: ExcludeFocus(
        excluding: !widget.isExpanded,
        child: ExcludeSemantics(
          excluding: !widget.isExpanded,
          child: Column(
            mainAxisSize: .min,
            crossAxisAlignment: .stretch,
            children: <Widget>[
              Container(
                height: widget.presetTokens.resolveSeparatorThickness(1.0),
                color: borderColor,
              ),
              Container(
                padding: contentPadding,
                color: contentBg,
                child: DefaultTextStyle(
                  style: widget.typography.bodyMd.copyWith(
                    color: widget.colors.textPrimary,
                  ),
                  child: IconTheme.merge(
                    data: IconThemeData(color: widget.colors.textPrimary),
                    child: widget.item.content,
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
    if (roundBottom) {
      contentArea = ClipRRect(
        borderRadius: .only(
          bottomLeft: finalRadius.bottomLeft,
          bottomRight: finalRadius.bottomRight,
        ),
        child: contentArea,
      );
    }

    final Column itemWidget = Column(
      mainAxisSize: .min,
      crossAxisAlignment: .stretch,
      children: <Widget>[headerButton, contentArea],
    );

    // Keep the panel container semantic without duplicating headerButton's
    // expanded/enabled flags.
    return Semantics(container: true, child: itemWidget);
  }
}
