import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/services.dart' show KeyDownEvent;
import 'package:flutter/widgets.dart';
import 'package:just_ui_core/src/theme/preset_tokens.dart';
import 'package:just_ui_core/src/theme/theme_data.dart';
import 'package:just_ui_tokens/just_ui_tokens.dart'
    show JustColorScheme, JustDuration, JustMotionProfile;

import '../../theme/theme_data_material.dart';
import '../../theme/theme_provider.dart';
import 'just_tooltip_style.dart';
import 'just_tooltip_theme.dart';
import 'just_tooltip_variants.dart';

class _TooltipVisuals {
  const _TooltipVisuals({
    required this.backgroundColor,
    required this.borderColor,
    required this.borderWidth,
    required this.borderRadius,
    required this.padding,
    required this.textStyle,
    required this.shadows,
    required this.maxWidth,
  });

  final Color backgroundColor;
  final Color borderColor;
  final double borderWidth;
  final BorderRadius borderRadius;
  final EdgeInsets padding;
  final TextStyle textStyle;
  final List<BoxShadow> shadows;
  final double? maxWidth;
}

/// Standalone visual bubble surface for a tooltip.
class const JustTooltipBubble({
  super.key,

  /// Text message rendered inside the bubble.
  required final String message,

  /// Per-instance style overrides.
  final JustTooltipStyle? style,
}) extends StatelessWidget {
  _TooltipVisuals _resolveVisuals(BuildContext context) {
    final JustColorScheme colors = context.justColors;
    final JustSpacingScheme spacing = context.justSpacing;
    final JustRadiusScheme radius = context.justRadius;
    final JustTypographyScheme typography = context.justTypo;
    final JustShadowScheme shadows = context.justShadows;
    final JustPresetTokens presetTokens = context.justPresetTokens;
    final JustTooltipStyle? themeStyle = context
        .justThemeExtension<JustTooltipTheme>()
        ?.style;

    final Color resolvedBg =
        style?.backgroundColor ?? themeStyle?.backgroundColor ?? colors.inverse;
    final Color resolvedBorderColor =
        style?.borderColor ??
        themeStyle?.borderColor ??
        presetTokens.resolveContainerBorderColor(colors);
    final double resolvedBorderWidth =
        style?.borderWidth ??
        themeStyle?.borderWidth ??
        (presetTokens.usesHardOffsetShadows
            ? presetTokens.containerBorderWidth
            : 0.0);
    final Color resolvedTextColor =
        style?.foregroundColor ??
        style?.textStyle?.color ??
        themeStyle?.foregroundColor ??
        themeStyle?.textStyle?.color ??
        (resolvedBg == colors.inverse ? colors.onInverse : colors.textPrimary);
    final TextStyle baseTextStyle =
        style?.textStyle ?? themeStyle?.textStyle ?? typography.bodySm;
    final List<BoxShadow> presetShadows = presetTokens.resolveShadow(
      shadows,
      .md,
      isPressed: false,
    );
    final List<BoxShadow> defaultShadows =
        presetShadows.any((BoxShadow shadow) => shadow.color == resolvedBg)
        ? const <BoxShadow>[]
        : presetShadows;
    final List<BoxShadow> resolvedShadows =
        style?.shadows ?? themeStyle?.shadows ?? defaultShadows;

    return _TooltipVisuals(
      backgroundColor: resolvedBg,
      borderColor: resolvedBorderColor,
      borderWidth: resolvedBorderWidth,
      borderRadius:
          style?.borderRadius ?? themeStyle?.borderRadius ?? .all(radius.sm),
      padding:
          style?.padding ??
          themeStyle?.padding ??
          .symmetric(horizontal: spacing.sm, vertical: spacing.xs),
      textStyle: baseTextStyle.copyWith(color: resolvedTextColor),
      shadows: resolvedShadows,
      maxWidth: style?.maxWidth ?? themeStyle?.maxWidth,
    );
  }

  @override
  Widget build(BuildContext context) {
    final _TooltipVisuals v = _resolveVisuals(context);
    final Container bubble = Container(
      padding: v.padding,
      decoration: BoxDecoration(
        color: v.backgroundColor,
        borderRadius: v.borderRadius,
        border: v.borderWidth > 0.0
            ? .all(color: v.borderColor, width: v.borderWidth)
            : null,
        boxShadow: v.shadows,
      ),
      child: Text(message, style: v.textStyle),
    );

    if (v.maxWidth != null) {
      return ConstrainedBox(
        constraints: BoxConstraints(maxWidth: v.maxWidth!),
        child: bubble,
      );
    }
    return bubble;
  }
}

/// A declarative, accessible tooltip widget that displays a floating label
/// relative to its target using the native [OverlayPortal.overlayChildLayoutBuilder] API.
class const JustTooltip({
  required final String message,
  required final Widget child,
  super.key,
  final TooltipPosition preferredPosition = .auto,
  final bool triggerOnHover = true,
  final bool triggerOnLongPress = true,
  final Duration showDelay = .zero,
  final Duration hideDelay = JustDuration.fast,
  final JustTooltipStyle? style,
  final bool showArrow = false,
  final OverlayPortalController? controller,
  final AnimationController? animationController,
  final Widget Function(BuildContext, Animation<double>, Widget)?
  animationBuilder,
}) extends StatefulWidget {
  @override
  State<JustTooltip> createState() => _JustTooltipState();
}

class _JustTooltipState extends State<JustTooltip>
    with SingleTickerProviderStateMixin {
  late OverlayPortalController _overlayController;
  late final AnimationController _localAnimController;
  AnimationController get _animController =>
      widget.animationController ?? _localAnimController;

  final FocusNode _focusNode = FocusNode();
  Timer? _showTimer;
  Timer? _hideTimer;
  bool _isHovered = false;
  bool _isBubbleHovered = false;
  bool _isFocused = false;
  bool _isLongPressed = false;

  @override
  void initState() {
    super.initState();
    _overlayController = widget.controller ?? OverlayPortalController();
    _localAnimController = AnimationController(
      vsync: this,
      duration: JustDuration.fast,
    );
    _focusNode.addListener(_onFocusChanged);
    FocusManager.instance.addHighlightModeListener(_onHighlightModeChanged);
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final JustMotionProfile? motion = JustThemeProvider.maybeOf(
      context,
      aspect: .animations,
    )?.theme.animations.resolve(context);
    final bool disableAnimations =
        motion?.fast == .zero ||
        (MediaQuery.maybeDisableAnimationsOf(context) ?? false);
    _localAnimController.duration = disableAnimations
        ? .zero
        : (motion?.fast ?? JustDuration.fast);
  }

  @override
  void didUpdateWidget(covariant JustTooltip oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.controller != oldWidget.controller) {
      _showTimer?.cancel();
      _hideTimer?.cancel();
      final OverlayPortalController previous = _overlayController;
      final bool wasShowing = previous.isShowing;
      final OverlayPortalController next =
          widget.controller ?? OverlayPortalController();
      final bool nextWasShowing = next.isShowing;
      _overlayController = next;
      if (wasShowing) {
        WidgetsBinding.instance.addPostFrameCallback((_) {
          if (previous != _overlayController && previous.isShowing) {
            previous.hide();
          }
          if (mounted &&
              next == _overlayController &&
              !nextWasShowing &&
              next.isShowing &&
              !_isHovered &&
              !_isBubbleHovered &&
              !_isFocused &&
              !_isLongPressed) {
            _animController.value = 0.0;
            next.hide();
          }
        });
      }
    }
  }

  @override
  void dispose() {
    FocusManager.instance.removeHighlightModeListener(_onHighlightModeChanged);
    _focusNode.removeListener(_onFocusChanged);
    _focusNode.dispose();
    _showTimer?.cancel();
    _hideTimer?.cancel();
    _localAnimController.dispose();
    super.dispose();
  }

  void _onFocusChanged() => _updateFocusVisibility();

  void _onHighlightModeChanged(FocusHighlightMode mode) =>
      _updateFocusVisibility();

  void _updateFocusVisibility() {
    _isFocused =
        _focusNode.hasFocus &&
        FocusManager.instance.highlightMode == .traditional;
    _updateTooltipVisibility();
  }

  void _updateTooltipVisibility() {
    if (_isHovered || _isBubbleHovered || _isFocused || _isLongPressed) {
      _showTooltip();
    } else {
      _hideTooltip();
    }
  }

  void _showTooltip() {
    _hideTimer?.cancel();
    if (_overlayController.isShowing || _showTimer?.isActive == true) return;

    _showTimer = Timer(widget.showDelay, () {
      if (mounted) {
        _overlayController.show();
        _animController.forward();
      }
    });
  }

  void _hideTooltip() {
    _showTimer?.cancel();
    if (!_overlayController.isShowing) return;

    _hideTimer = Timer(widget.hideDelay, () {
      if (mounted) {
        _animController.reverse().then((_) {
          if (mounted &&
              !_isHovered &&
              !_isBubbleHovered &&
              !_isFocused &&
              !_isLongPressed) {
            _overlayController.hide();
          }
        });
      }
    });
  }

  TooltipPosition _resolvePosition(
    Size screenSize,
    Rect childRect,
    TextDirection textDirection,
  ) {
    if (widget.preferredPosition != .auto) {
      if (textDirection == .rtl) {
        return switch (widget.preferredPosition) {
          .left => .right,
          .right => .left,
          _ => widget.preferredPosition,
        };
      }
      return widget.preferredPosition;
    }

    final double spaceTop = childRect.top;
    final double spaceBottom = screenSize.height - childRect.bottom;
    final double spaceLeft = childRect.left;
    final double spaceRight = screenSize.width - childRect.right;

    if (spaceTop > 48.0) return .top;
    if (spaceBottom > 48.0) return .bottom;
    if (spaceLeft > 80.0) return .left;
    if (spaceRight > 80.0) return .right;
    return .top;
  }

  @override
  Widget build(BuildContext context) {
    Widget target = Focus(
      focusNode: _focusNode,
      // Observe descendant focus without adding a duplicate Tab stop.
      canRequestFocus: false,
      skipTraversal: true,
      onKeyEvent: (FocusNode node, KeyEvent event) {
        if (event is KeyDownEvent &&
            event.logicalKey == .escape &&
            _overlayController.isShowing) {
          _showTimer?.cancel();
          _hideTimer?.cancel();
          _isHovered = false;
          _isBubbleHovered = false;
          _isFocused = false;
          _isLongPressed = false;
          _animController.value = 0.0;
          _overlayController.hide();
          return .handled;
        }
        return .ignored;
      },
      child: widget.child,
    );

    if (widget.triggerOnHover) {
      target = MouseRegion(
        onEnter: (_) {
          _isHovered = true;
          _updateTooltipVisibility();
        },
        onExit: (_) {
          _isHovered = false;
          _updateTooltipVisibility();
        },
        child: target,
      );
    }

    if (widget.triggerOnLongPress) {
      target = GestureDetector(
        behavior: .translucent,
        onLongPressStart: (_) {
          _isLongPressed = true;
          _updateTooltipVisibility();
        },
        onLongPressEnd: (_) {
          _isLongPressed = false;
          _updateTooltipVisibility();
        },
        child: target,
      );
    }

    return OverlayPortal.overlayChildLayoutBuilder(
      controller: _overlayController,
      overlayChildBuilder: (BuildContext context, OverlayChildLayoutInfo info) {
        final Offset targetOffset = MatrixUtils.transformPoint(
          info.childPaintTransform,
          .zero,
        );
        final Size childSize = info.childSize;
        final Rect childRect = targetOffset & childSize;
        final Size screenSize = MediaQuery.sizeOf(context);
        final TextDirection textDirection = Directionality.of(context);
        final double margin = context.justSpacing.xs;

        final TooltipPosition resolvedPos = _resolvePosition(
          screenSize,
          childRect,
          textDirection,
        );

        Widget bubble = AnimatedBuilder(
          animation: _animController,
          builder: (BuildContext context, Widget? child) {
            return Transform.scale(
              scale: 0.95 + 0.05 * _animController.value,
              child: Opacity(opacity: _animController.value, child: child),
            );
          },
          child: JustTooltipBubble(
            message: widget.message,
            style: widget.style,
          ),
        );

        if (widget.triggerOnHover) {
          bubble = MouseRegion(
            onEnter: (_) {
              _isBubbleHovered = true;
              _updateTooltipVisibility();
            },
            onExit: (_) {
              _isBubbleHovered = false;
              _updateTooltipVisibility();
            },
            child: bubble,
          );
        }

        return CustomSingleChildLayout(
          delegate: _TooltipLayoutDelegate(
            targetRect: childRect,
            position: resolvedPos,
            gap: 6.0,
            margin: margin,
          ),
          child: bubble,
        );
      },
      child: Semantics(tooltip: widget.message, child: target),
    );
  }
}

class _TooltipLayoutDelegate extends SingleChildLayoutDelegate {
  final Rect targetRect;
  final TooltipPosition position;
  final double gap;
  final double margin;

  const _TooltipLayoutDelegate({
    required this.targetRect,
    required this.position,
    required this.gap,
    required this.margin,
  });

  @override
  BoxConstraints getConstraintsForChild(BoxConstraints constraints) {
    final double maxW = math.max(0.0, constraints.maxWidth - margin * 2);
    final double maxH = math.max(0.0, constraints.maxHeight - margin * 2);
    return BoxConstraints(maxWidth: maxW, maxHeight: maxH);
  }

  @override
  Offset getPositionForChild(Size size, Size childSize) {
    final double rawX = switch (position) {
      .top ||
      .bottom ||
      .auto => targetRect.left + (targetRect.width - childSize.width) / 2,
      .left => targetRect.left - gap - childSize.width,
      .right => targetRect.right + gap,
    };
    final double rawY = switch (position) {
      .top || .auto => targetRect.top - gap - childSize.height,
      .bottom => targetRect.bottom + gap,
      .left ||
      .right => targetRect.top + (targetRect.height - childSize.height) / 2,
    };
    final double maxX = math.max(margin, size.width - childSize.width - margin);
    final double maxY = math.max(
      margin,
      size.height - childSize.height - margin,
    );
    return Offset(rawX.clamp(margin, maxX), rawY.clamp(margin, maxY));
  }

  @override
  bool shouldRelayout(covariant _TooltipLayoutDelegate oldDelegate) {
    return targetRect != oldDelegate.targetRect ||
        position != oldDelegate.position ||
        gap != oldDelegate.gap ||
        margin != oldDelegate.margin;
  }
}
