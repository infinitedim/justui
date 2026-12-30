import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';
import 'package:just_ui_core/src/theme/theme_data.dart';
import 'package:just_ui_tokens/just_ui_tokens.dart';

import '../../theme/theme_data_material.dart';
import '../../theme/theme_provider.dart';
import '../../theme/preset_tokens.dart';
import '../shared/_shared_focus_indicator.dart';
import 'just_checkbox_style.dart';
import 'just_checkbox_theme.dart';

/// A highly customizable, performant, and accessible Checkbox component.
///
/// Follows zero-Material visual widget policy and supports indeterminate state,
/// custom animated paths via [CustomPainter], haptic feedback, and keyboard navigation.
/// A highly customizable, performant, and accessible Checkbox component.
///
/// Follows zero-Material visual widget policy and supports indeterminate state,
/// custom animated paths via [CustomPainter], haptic feedback, and keyboard navigation.
class const JustCheckbox({
  super.key,

  /// * `null` -- Indeterminate (e.g. parent status)
  required final bool? value,

  /// If null, the checkbox is disabled.
  required final ValueChanged<bool?>? onChanged,

  /// Optional text label placed alongside the checkbox. Tapping the label also toggles the checkbox.
  final Widget? label,

  /// The size of the visual checkbox box. Defaults to [.md].
  final JustCheckboxSize size = .md,

  /// Whether the checkbox is explicitly disabled.
  final bool isDisabled = false,

  /// Per-instance style overrides.
  final JustCheckboxStyle? style,

  /// If null, falls back to the theme extension setting.
  final bool? enableHaptic,

  /// Optional external [FocusNode] to manage focus.
  final FocusNode? focusNode,
}) extends StatefulWidget {
  @override
  State<JustCheckbox> createState() => _JustCheckboxState();
}

class _JustCheckboxState extends State<JustCheckbox>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller;
  late FocusNode _focusNode;
  final ValueNotifier<bool> _isHovered = ValueNotifier<bool>(false);
  final ValueNotifier<bool> _isPressed = ValueNotifier<bool>(false);
  final ValueNotifier<bool> _isFocusVisible = ValueNotifier<bool>(false);
  late final Listenable _statesListenable;
  bool? _themeEnableHaptic;

  bool get _isInteractive => !widget.isDisabled && widget.onChanged != null;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(
      vsync: this,
      duration: JustDuration.fast,
      value: widget.value != false ? 1.0 : 0.0,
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
        .justThemeExtension<JustCheckboxTheme>()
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
        _handleToggle();
        return .handled;
      }
    }
    return .ignored;
  }

  @override
  void didUpdateWidget(JustCheckbox oldWidget) {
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
    if (widget.value != oldWidget.value) {
      if (widget.value != false) {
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

  void _handleToggle() {
    if (!_isInteractive) return;

    final bool finalEnableHaptic =
        widget.enableHaptic ??
        _themeEnableHaptic ??
        context.readTheme().presetTokens.selectionHapticDefault;

    if (finalEnableHaptic) {
      HapticFeedback.selectionClick();
    }

    final bool? currentValue = widget.value;
    if (currentValue == null) {
      widget.onChanged?.call(true);
    } else {
      widget.onChanged?.call(!currentValue);
    }
  }

  @override
  Widget build(BuildContext context) {
    final JustCheckboxTheme? checkboxTheme = context
        .justThemeExtension<JustCheckboxTheme>();

    final JustColorScheme colors = context.justColors;
    final JustTypographyScheme typography = context.justTypo;
    final JustSpacingScheme spacing = context.justSpacing;
    final JustRadiusScheme radius = context.justRadius;
    final JustShadowScheme shadows = context.justShadows;
    final JustMotionProfile animations = context.justMotion;
    final JustPresetTokens presetTokens = context.justPresetTokens;

    final bool isInteractive = _isInteractive;

    // Resolve sizing values
    double boxSize;
    double strokeWidth;
    TextStyle textStyle;

    switch (widget.size) {
      case .sm:
        boxSize = 16.0;
        strokeWidth = 1.5;
        textStyle = typography.bodySm;
        break;
      case .md:
        boxSize = 20.0;
        strokeWidth = 2.0;
        textStyle = typography.bodyMd;
        break;
      case .lg:
        boxSize = 24.0;
        strokeWidth = 2.5;
        textStyle = typography.bodyLg;
        break;
    }

    // Resolve theme styles
    final JustCheckboxStyle? themeStyle = checkboxTheme?.style;
    final Color resolvedActiveColor =
        widget.style?.activeColor ?? themeStyle?.activeColor ?? colors.inverse;
    final Color resolvedCheckColor =
        widget.style?.checkColor ?? themeStyle?.checkColor ?? colors.onInverse;
    final Color resolvedBorderColor =
        widget.style?.borderColor ??
        themeStyle?.borderColor ??
        presetTokens.resolveControlBorderColor(colors);
    final BorderRadius resolvedRadius =
        widget.style?.borderRadius ??
        themeStyle?.borderRadius ??
        presetTokens.resolveBorderRadius(radius);
    final TextStyle resolvedTextStyle =
        widget.style?.textStyle ??
        themeStyle?.textStyle ??
        textStyle.copyWith(color: colors.textPrimary);

    final List<BoxShadow>? customShadows =
        widget.style?.shadows ?? themeStyle?.shadows;
    final List<BoxShadow> uncheckedShadows = customShadows ?? shadows.xs;
    final List<BoxShadow> checkedShadows =
        widget.style?.activeShadows ??
        themeStyle?.activeShadows ??
        customShadows ??
        (presetTokens.selectedDropsShadow ? const <BoxShadow>[] : shadows.xs);

    return MergeSemantics(
      child: Semantics(
        checked: widget.value == true,
        mixed: widget.value == null,
        enabled: isInteractive,
        label: widget.label == null ? 'Checkbox' : null,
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
                  onTap: isInteractive ? _handleToggle : null,
                  child: AnimatedBuilder(
                    animation: _statesListenable,
                    builder: (BuildContext context, _) {
                      final bool isHovered = isInteractive && _isHovered.value;
                      final bool isPressed = isInteractive && _isPressed.value;
                      final bool isFocusVisible =
                          isInteractive && _isFocusVisible.value;
                      final List<BoxShadow> pressedUnchecked = presetTokens
                          .resolvePressedShadows(
                            uncheckedShadows,
                            isPressed: isPressed,
                          );
                      final List<BoxShadow> pressedChecked = presetTokens
                          .resolvePressedShadows(
                            checkedShadows,
                            isPressed: isPressed,
                          );
                      return Opacity(
                        opacity: isInteractive ? 1.0 : 0.5,
                        child: Row(
                          mainAxisSize: .min,
                          crossAxisAlignment: .center,
                          children: <Widget>[
                            // Accessibility target constraint (minimum 48x48 touch target)
                            ConstrainedBox(
                              constraints: const BoxConstraints(
                                minWidth: 48.0,
                                minHeight: 48.0,
                              ),
                              child: Center(
                                widthFactor: 1.0,
                                heightFactor: 1.0,
                                child: RepaintBoundary(
                                  child: FocusIndicator(
                                    isFocused: isFocusVisible,
                                    borderRadius: resolvedRadius,
                                    child: AnimatedBuilder(
                                      animation: _controller,
                                      builder:
                                          (
                                            BuildContext context,
                                            Widget? child,
                                          ) {
                                            final double progress =
                                                _controller.value;
                                            final bool isIndeterminate =
                                                widget.value == null;

                                            // Interpolate colors based on checked/indeterminate progress
                                            final Color currentBg = .lerp(
                                              const Color(0x00000000),
                                              resolvedActiveColor,
                                              progress,
                                            )!;

                                            final Color currentBorder =
                                                progress > 0.5
                                                ? resolvedActiveColor
                                                : (isHovered
                                                      ? colors.textPrimary
                                                      : .lerp(
                                                          resolvedBorderColor,
                                                          resolvedActiveColor,
                                                          progress,
                                                        )!);

                                            final bool active = progress > 0.5;
                                            final List<BoxShadow> baseShadows =
                                                active
                                                ? checkedShadows
                                                : uncheckedShadows;
                                            final List<BoxShadow>
                                            currentShadows = active
                                                ? pressedChecked
                                                : pressedUnchecked;

                                            final Container
                                            checkboxBox = Container(
                                              width: boxSize,
                                              height: boxSize,
                                              decoration: BoxDecoration(
                                                color: currentBg,
                                                borderRadius: resolvedRadius,
                                                border: .all(
                                                  color: currentBorder,
                                                  width: presetTokens
                                                      .containerBorderWidth,
                                                ),
                                                boxShadow:
                                                    currentShadows.isNotEmpty
                                                    ? currentShadows
                                                    : null,
                                              ),
                                              child: isIndeterminate
                                                  ? CustomPaint(
                                                      painter:
                                                          _IndeterminatePainter(
                                                            progress: progress,
                                                            color:
                                                                resolvedCheckColor,
                                                            strokeWidth:
                                                                strokeWidth,
                                                          ),
                                                    )
                                                  : CustomPaint(
                                                      painter: _CheckmarkPainter(
                                                        progress: progress,
                                                        color:
                                                            resolvedCheckColor,
                                                        strokeWidth:
                                                            strokeWidth,
                                                      ),
                                                    ),
                                            );

                                            return presetTokens
                                                .buildPressEffect(
                                                  isPressed: isPressed,
                                                  animations: animations,
                                                  customOffset:
                                                      baseShadows.isEmpty
                                                      ? .zero
                                                      : baseShadows.last.offset,
                                                  child: checkboxBox,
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

class const _CheckmarkPainter({
  required final double progress,
  required final Color color,
  required final double strokeWidth,
}) extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    if (progress <= 0.0) return;

    final Paint paint = Paint()
      ..color = color
      ..style = .stroke
      ..strokeWidth = strokeWidth
      ..strokeCap = .round
      ..strokeJoin = .round;

    final double halfStroke = strokeWidth / 2.0;
    Offset clampPoint(double fx, double fy) {
      final double rawX = size.width * fx;
      final double rawY = size.height * fy;
      if (size.width <= strokeWidth || size.height <= strokeWidth) {
        return Offset(rawX, rawY);
      }
      return Offset(
        rawX.clamp(halfStroke, size.width - halfStroke),
        rawY.clamp(halfStroke, size.height - halfStroke),
      );
    }

    // Container already insets CustomPaint by borderWidth on each side, so
    // scale across the inner box while keeping stroke caps clear of the border.
    final Offset start = clampPoint(0.18, 0.50);
    final Offset pivot = clampPoint(0.42, 0.74);
    final Offset end = clampPoint(0.82, 0.26);

    final Path path = Path();
    path.moveTo(start.dx, start.dy);

    if (progress <= 0.5) {
      final double t = progress / 0.5;
      final double currentX = start.dx + (pivot.dx - start.dx) * t;
      final double currentY = start.dy + (pivot.dy - start.dy) * t;
      path.lineTo(currentX, currentY);
    } else {
      path.lineTo(pivot.dx, pivot.dy);
      final double t = (progress - 0.5) / 0.5;
      final double currentX = pivot.dx + (end.dx - pivot.dx) * t;
      final double currentY = pivot.dy + (end.dy - pivot.dy) * t;
      path.lineTo(currentX, currentY);
    }

    canvas.drawPath(path, paint);
  }

  @override
  bool shouldRepaint(_CheckmarkPainter oldDelegate) {
    return oldDelegate.progress != progress ||
        oldDelegate.color != color ||
        oldDelegate.strokeWidth != strokeWidth;
  }
}

class const _IndeterminatePainter({
  required final double progress,
  required final Color color,
  required final double strokeWidth,
}) extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    if (progress <= 0.0) return;

    final Paint paint = Paint()
      ..color = color
      ..style = .stroke
      ..strokeWidth = strokeWidth
      ..strokeCap = .round;

    final double startX = size.width * (0.5 - 0.22 * progress);
    final double endX = size.width * (0.5 + 0.22 * progress);
    final double y = size.height * 0.5;

    canvas.drawLine(Offset(startX, y), Offset(endX, y), paint);
  }

  @override
  bool shouldRepaint(_IndeterminatePainter oldDelegate) {
    return oldDelegate.progress != progress ||
        oldDelegate.color != color ||
        oldDelegate.strokeWidth != strokeWidth;
  }
}
