import 'dart:math' as math;

import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';
import 'package:just_ui_core/src/theme/theme_data.dart';
import 'package:just_ui_tokens/just_ui_tokens.dart';

import '../../theme/theme_data_material.dart';
import '../../theme/theme_provider.dart';
import '../../theme/preset_tokens.dart';
import '../shared/_shared_focus_indicator.dart';
import 'just_radio_style.dart';
import 'just_radio_theme.dart';

/// A highly customizable, performant, and accessible Radio button component.
///
/// Follows zero-Material visual widget policy and supports custom animated
/// dot painting via [CustomPainter], haptic feedback, and keyboard navigation.
class JustRadio<T> extends StatefulWidget {
  /// The unique value associated with this radio button.
  final T value;

  /// The currently selected value in the radio group.
  final T? groupValue;

  /// Callback executed when this radio button is selected.
  /// If null, the radio is disabled.
  final ValueChanged<T>? onChanged;

  /// Optional text label placed alongside the radio button. Tapping the label selects the radio.
  final Widget? label;

  /// The size of the visual radio circle. Defaults to [.md].
  final JustRadioSize size;

  /// Whether the radio is explicitly disabled.
  final bool isDisabled;

  /// Per-instance style overrides.
  final JustRadioStyle? style;

  /// Whether to trigger haptic feedback on selection.
  /// If null, falls back to the theme extension setting.
  final bool? enableHaptic;

  /// Optional external [FocusNode] to manage focus.
  final FocusNode? focusNode;

  /// Creates a [JustRadio].
  const JustRadio({
    super.key,
    required this.value,
    required this.groupValue,
    required this.onChanged,
    this.label,
    this.size = .md,
    this.isDisabled = false,
    this.style,
    this.enableHaptic,
    this.focusNode,
  });

  @override
  State<JustRadio<T>> createState() => _JustRadioState<T>();
}

class _JustRadioState<T> extends State<JustRadio<T>>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller;
  late FocusNode _focusNode;
  final ValueNotifier<bool> _isHovered = ValueNotifier<bool>(false);
  final ValueNotifier<bool> _isPressed = ValueNotifier<bool>(false);
  final ValueNotifier<bool> _isFocusVisible = ValueNotifier<bool>(false);
  late final Listenable _statesListenable;
  bool? _themeEnableHaptic;

  bool get _isSelected => widget.value == widget.groupValue;
  bool get _isInteractive => !widget.isDisabled && widget.onChanged != null;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(
      vsync: this,
      duration: JustDuration.fast,
      value: _isSelected ? 1.0 : 0.0,
    );
    _statesListenable = .merge(<Listenable?>[
      _isHovered,
      _isPressed,
      _isFocusVisible,
    ]);
    FocusManager.instance.addHighlightModeListener(_onHighlightModeChanged);
    _initFocusNode();
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _controller.duration = context.justMotion.fast;
    _themeEnableHaptic = context
        .justThemeExtension<JustRadioTheme>()
        ?.enableHaptic;
  }

  void _initFocusNode() {
    _focusNode = widget.focusNode ?? FocusNode(canRequestFocus: _isInteractive);
    _focusNode.addListener(_onFocusChanged);
  }

  void _onFocusChanged() => _updateFocusVisible();

  void _onHighlightModeChanged(FocusHighlightMode mode) =>
      _updateFocusVisible();

  void _updateFocusVisible() {
    _isFocusVisible.value =
        _focusNode.hasFocus &&
        FocusManager.instance.highlightMode == .traditional;
  }

  KeyEventResult _handleKeyEvent(FocusNode node, KeyEvent event) {
    if (event is KeyDownEvent && _isInteractive) {
      if (event.logicalKey == .space || event.logicalKey == .enter) {
        _handleSelect();
        return .handled;
      }
    }
    return .ignored;
  }

  @override
  void didUpdateWidget(JustRadio<T> oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.focusNode != oldWidget.focusNode) {
      _focusNode.removeListener(_onFocusChanged);
      if (oldWidget.focusNode == null) {
        _focusNode.dispose();
      }
      _initFocusNode();
      _updateFocusVisible();
    } else if (widget.focusNode == null) {
      _focusNode.canRequestFocus = _isInteractive;
    }
    if (_isSelected != (oldWidget.value == oldWidget.groupValue)) {
      if (_isSelected) {
        _controller.forward();
      } else {
        _controller.reverse();
      }
    }
  }

  @override
  void dispose() {
    FocusManager.instance.removeHighlightModeListener(_onHighlightModeChanged);
    _focusNode.removeListener(_onFocusChanged);
    _controller.dispose();
    if (widget.focusNode == null) {
      _focusNode.dispose();
    }
    _isHovered.dispose();
    _isPressed.dispose();
    _isFocusVisible.dispose();
    super.dispose();
  }

  void _handleSelect() {
    if (!_isInteractive) return;
    if (!_isSelected) {
      final bool finalEnableHaptic =
          widget.enableHaptic ??
          _themeEnableHaptic ??
          context.readTheme().presetTokens.selectionHapticDefault;

      if (finalEnableHaptic) {
        HapticFeedback.selectionClick();
      }

      widget.onChanged?.call(widget.value);
    }
  }

  @override
  Widget build(BuildContext context) {
    final JustRadioTheme? radioTheme = context
        .justThemeExtension<JustRadioTheme>();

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

    final bool isInteractive = _isInteractive;

    // Resolve sizing values
    double circleSize;
    TextStyle textStyle;

    switch (widget.size) {
      case .sm:
        circleSize = 16.0;
        textStyle = typography.bodySm;
        break;
      case .md:
        circleSize = 20.0;
        textStyle = typography.bodyMd;
        break;
      case .lg:
        circleSize = 24.0;
        textStyle = typography.bodyLg;
        break;
    }

    final JustPresetTokens presetTokens = context.justPresetTokens;

    // Resolve theme styles
    final JustRadioStyle? themeStyle = radioTheme?.style;
    final Color resolvedActiveColor =
        widget.style?.activeColor ?? themeStyle?.activeColor ?? colors.inverse;
    final Color resolvedBorderColor =
        widget.style?.borderColor ??
        themeStyle?.borderColor ??
        presetTokens.resolveControlBorderColor(colors);
    final Color resolvedDotColor =
        widget.style?.dotColor ?? themeStyle?.dotColor ?? resolvedActiveColor;
    final TextStyle resolvedTextStyle =
        widget.style?.textStyle ??
        themeStyle?.textStyle ??
        textStyle.copyWith(color: colors.textPrimary);

    final JustShadowScheme shadows = context.justShadows;
    final JustMotionProfile animations = context.justMotion;
    final List<BoxShadow> restingShadows = presetTokens.resolveShadow(
      shadows,
      .xs,
      isPressed: false,
    );

    return MergeSemantics(
      child: Semantics(
        checked: _isSelected,
        inMutuallyExclusiveGroup: true,
        enabled: isInteractive,
        label: widget.label == null ? 'Radio Button' : null,
        child: Focus(
          canRequestFocus: false,
          skipTraversal: true,
          onKeyEvent: _handleKeyEvent,
          child: ExcludeFocus(
            excluding: !isInteractive && widget.focusNode == null,
            child: Focus.withExternalFocusNode(
              focusNode: _focusNode,
              child: MouseRegion(
                onEnter: (_) {
                  if (isInteractive) _isHovered.value = true;
                },
                onExit: (_) {
                  _isHovered.value = false;
                  _isPressed.value = false;
                },
                cursor: isInteractive
                    ? SystemMouseCursors.click
                    : SystemMouseCursors.basic,
                child: GestureDetector(
                  onTapDown: (_) {
                    if (isInteractive) _isPressed.value = true;
                  },
                  onTapUp: (_) => _isPressed.value = false,
                  onTapCancel: () => _isPressed.value = false,
                  onTap: isInteractive ? _handleSelect : null,
                  child: AnimatedBuilder(
                    animation: _statesListenable,
                    builder: (BuildContext context, _) {
                      final bool isHovered = isInteractive && _isHovered.value;
                      final bool isPressed = isInteractive && _isPressed.value;
                      final bool isFocusVisible =
                          isInteractive && _isFocusVisible.value;
                      return Opacity(
                        opacity: isInteractive ? 1.0 : 0.5,
                        child: Row(
                          mainAxisSize: .min,
                          crossAxisAlignment: .center,
                          children: <Widget>[
                            // Accessibility touch target constraint (minimum 48x48)
                            ConstrainedBox(
                              constraints: const BoxConstraints(
                                minWidth: 48.0,
                                minHeight: 48.0,
                              ),
                              child: Center(
                                widthFactor: 1.0,
                                heightFactor: 1.0,
                                // RepaintBoundary placed directly inside JustRadio visual indicator
                                child: RepaintBoundary(
                                  child: FocusIndicator(
                                    isFocused: isFocusVisible,
                                    borderRadius: .all(
                                      .circular(circleSize / 2),
                                    ),
                                    child: AnimatedBuilder(
                                      animation: _controller,
                                      builder:
                                          (
                                            BuildContext context,
                                            Widget? child,
                                          ) {
                                            final double progress =
                                                _controller.value;

                                            final List<BoxShadow>
                                            currentShadows = isPressed
                                                ? presetTokens
                                                      .resolvePressedShadows(
                                                        restingShadows,
                                                        isPressed: true,
                                                      )
                                                : restingShadows;

                                            final Container
                                            radioBox = Container(
                                              width: circleSize,
                                              height: circleSize,
                                              decoration: BoxDecoration(
                                                shape: .circle,
                                                color: isHovered
                                                    ? colors.hoverFill
                                                    : colors.surface,
                                                border: .all(
                                                  color: resolvedBorderColor,
                                                  width: presetTokens
                                                      .containerBorderWidth,
                                                ),
                                                boxShadow:
                                                    currentShadows.isNotEmpty
                                                    ? currentShadows
                                                    : null,
                                              ),
                                              child: CustomPaint(
                                                painter: _RadioDotPainter(
                                                  progress: progress,
                                                  color: resolvedDotColor,
                                                  borderWidth: presetTokens
                                                      .containerBorderWidth,
                                                ),
                                              ),
                                            );

                                            return presetTokens
                                                .buildPressEffect(
                                                  isPressed: isPressed,
                                                  animations: animations,
                                                  customOffset:
                                                      restingShadows.isEmpty
                                                      ? .zero
                                                      : restingShadows
                                                            .last
                                                            .offset,
                                                  child: radioBox,
                                                );
                                          },
                                    ),
                                  ),
                                ),
                              ),
                            ),
                            if (widget.label != null) ...<Widget>[
                              SizedBox(width: spacing.sm),
                              Flexible(
                                child: DefaultTextStyle(
                                  style: resolvedTextStyle,
                                  child: widget.label!,
                                ),
                              ),
                            ],
                          ],
                        ),
                      );
                    },
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class const _RadioDotPainter({
  required final double progress,
  required final Color color,
  required final double borderWidth,
}) extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    if (progress <= 0.0) return;

    final Paint paint = Paint()
      ..color = color
      ..style = PaintingStyle.fill;

    // Container already insets CustomPaint by borderWidth on each side, so
    // size the dot to 50% of the outer circle without overflowing the inner box.
    final double targetDiameter = (size.shortestSide + 2.0 * borderWidth) * 0.5;
    final double radius =
        (math.min(targetDiameter, size.shortestSide) / 2.0) * progress;
    canvas.drawCircle(size.center(.zero), radius, paint);
  }

  @override
  bool shouldRepaint(_RadioDotPainter oldDelegate) {
    return oldDelegate.progress != progress ||
        oldDelegate.color != color ||
        oldDelegate.borderWidth != borderWidth;
  }
}
