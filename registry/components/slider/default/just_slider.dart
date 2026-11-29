import 'package:flutter/services.dart'
    show HapticFeedback, KeyDownEvent, KeyRepeatEvent;
import 'package:flutter/widgets.dart';
import 'package:just_ui_core/src/theme/preset_tokens.dart';
import 'package:just_ui_tokens/just_ui_tokens.dart';

import '../../theme/theme_data.dart';
import '../../theme/theme_data_material.dart';
import '../../theme/theme_provider.dart';
import '../shared/_shared_focus_indicator.dart';
import 'just_slider_style.dart';
import 'just_slider_theme.dart';

/// A lightweight representation of range values for [JustSlider.range].
class JustRangeValues {
  /// The minimum value of the range.
  final double start;

  /// The maximum value of the range.
  final double end;

  /// Creates a [JustRangeValues] instance.
  const JustRangeValues(this.start, this.end) : assert(start <= end);

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is JustRangeValues && start == other.start && end == other.end;

  @override
  int get hashCode => Object.hash(start, end);

  @override
  String toString() =>
      'JustRangeValues(${start.toStringAsFixed(2)}, ${end.toStringAsFixed(2)})';
}

/// A premium, highly customizable slider component supporting both Single and Range modes
/// with out-of-the-box support for Default and Neobrutalism presets.
class JustSlider extends StatefulWidget {
  /// The current value of the slider (for single-value mode).
  final double? value;

  /// The current range values of the slider (for range-value mode).
  final JustRangeValues? rangeValues;

  /// Callback when the value changes.
  final ValueChanged<double>? onChanged;

  /// Callback when the range values change.
  final ValueChanged<JustRangeValues>? onRangeChanged;

  /// The minimum value of the slider.
  final double min;

  /// The maximum value of the slider.
  final double max;

  /// The number of discrete divisions. If specified, the slider will snap to these steps.
  final int? divisions;

  /// Whether to show a floating value tooltip above the active thumb during drag.
  final bool showTooltip;

  /// Whether to enable haptic feedback on value/step changes.
  final bool? enableHaptic;

  /// The size classification for the slider.
  final JustSliderSize size;

  /// Customized style overrides.
  final JustSliderStyle? style;

  /// Accessible label announced by screen readers and propagated to the inner
  /// `<input type="range" role="slider">` element on Flutter Web.
  final String? semanticLabel;

  /// Optional callback to format numeric slider values into human-readable
  /// screen reader strings (for example `'60%'`). Defaults to one decimal place.
  final String Function(double value)? semanticFormatterCallback;

  /// Creates a single-value [JustSlider].
  const JustSlider({
    super.key,
    required this.value,
    required this.onChanged,
    this.min = 0.0,
    this.max = 1.0,
    this.divisions,
    this.showTooltip = false,
    this.enableHaptic,
    this.size = .md,
    this.style,
    this.semanticLabel,
    this.semanticFormatterCallback,
  }) : rangeValues = null,
       onRangeChanged = null,
       assert(min <= max);

  /// Creates a range-value [JustSlider.range].
  const JustSlider.range({
    super.key,
    required this.rangeValues,
    required this.onRangeChanged,
    this.min = 0.0,
    this.max = 1.0,
    this.divisions,
    this.showTooltip = false,
    this.enableHaptic,
    this.size = .md,
    this.style,
    this.semanticLabel,
    this.semanticFormatterCallback,
  }) : value = null,
       onChanged = null,
       assert(min <= max);

  @override
  State<JustSlider> createState() => _JustSliderState();
}

class _JustSliderState extends State<JustSlider> {
  // Index of the thumb currently being dragged: -1 = none, 0 = start/single, 1 = end
  int _activeThumbIndex = -1;

  // Track last snapped values to trigger haptic feedback exactly when snapping to a new step
  double? _lastHapticValue;
  JustRangeValues? _lastHapticRangeValues;

  late final FocusNode _focusNode;
  bool _isFocused = false;
  bool _isHovered = false;

  @override
  void initState() {
    super.initState();
    _focusNode = FocusNode();
    _focusNode.addListener(_onFocusChange);
  }

  @override
  void dispose() {
    _focusNode.removeListener(_onFocusChange);
    _focusNode.dispose();
    super.dispose();
  }

  void _onFocusChange() {
    if (mounted) {
      setState(() {
        _isFocused = _focusNode.hasFocus;
      });
    }
  }

  bool get _isRange => widget.rangeValues != null;

  double get _currentStart =>
      _isRange ? widget.rangeValues!.start : widget.value!;
  double get _currentEnd => _isRange ? widget.rangeValues!.end : widget.value!;

  void _increaseValue() {
    if (widget.max <= widget.min) return;
    final double range = widget.max - widget.min;
    final double step = (widget.divisions != null && widget.divisions! > 0)
        ? range / widget.divisions!
        : range / 20.0;

    if (_isRange) {
      final double newEnd = (_currentEnd + step).clamp(
        _currentStart,
        widget.max,
      );
      widget.onRangeChanged?.call(JustRangeValues(_currentStart, newEnd));
    } else {
      final double newValue = (_currentStart + step).clamp(
        widget.min,
        widget.max,
      );
      widget.onChanged?.call(newValue);
    }
  }

  void _decreaseValue() {
    if (widget.max <= widget.min) return;
    final double range = widget.max - widget.min;
    final double step = (widget.divisions != null && widget.divisions! > 0)
        ? range / widget.divisions!
        : range / 20.0;

    if (_isRange) {
      final double newStart = (_currentStart - step).clamp(
        widget.min,
        _currentEnd,
      );
      widget.onRangeChanged?.call(JustRangeValues(newStart, _currentEnd));
    } else {
      final double newValue = (_currentStart - step).clamp(
        widget.min,
        widget.max,
      );
      widget.onChanged?.call(newValue);
    }
  }

  void _jumpToMin() {
    if (widget.max <= widget.min) return;
    if (_isRange) {
      widget.onRangeChanged?.call(JustRangeValues(widget.min, _currentEnd));
    } else {
      widget.onChanged?.call(widget.min);
    }
  }

  void _jumpToMax() {
    if (widget.max <= widget.min) return;
    if (_isRange) {
      widget.onRangeChanged?.call(JustRangeValues(_currentStart, widget.max));
    } else {
      widget.onChanged?.call(widget.max);
    }
  }

  String _formatSemanticValue(double value) {
    final String Function(double)? formatter = widget.semanticFormatterCallback;
    return formatter != null ? formatter(value) : value.toStringAsFixed(1);
  }

  @override
  Widget build(BuildContext context) {
    final JustPresetTokens presetTokens = context.justPresetTokens;
    final JustColorScheme colors = context.justColors;
    final JustSpacingScheme spacing = context.justSpacing;
    final JustRadiusScheme radius = context.justRadius;
    final JustMotionProfile motion = context.justAnimations.resolve(context);

    final JustSliderTheme? globalTheme = context
        .justThemeExtension<JustSliderTheme>();
    final bool finalEnableHaptic =
        widget.enableHaptic ??
        globalTheme?.enableHaptic ??
        presetTokens.sliderDefaultHaptic;

    // Resolve size metrics
    final double trackHeight =
        widget.style?.trackHeight ??
        globalTheme?.style?.trackHeight ??
        presetTokens.resolveSliderTrackHeight(widget.size);
    final double thumbSize =
        widget.style?.thumbSize ??
        globalTheme?.style?.thumbSize ??
        presetTokens.resolveSliderThumbSize(widget.size);

    // Resolve colors
    final Color activeTrackColor =
        widget.style?.activeTrackColor ??
        globalTheme?.style?.activeTrackColor ??
        (presetTokens.showsDefaultBorder
            ? colors.textPrimary
            : colors.borderFocus);
    final Color inactiveTrackColor =
        widget.style?.inactiveTrackColor ??
        globalTheme?.style?.inactiveTrackColor ??
        (presetTokens.showsDefaultBorder
            ? colors.background
            : colors.borderDefault);
    final Color thumbColor =
        widget.style?.thumbColor ??
        globalTheme?.style?.thumbColor ??
        (presetTokens.showsDefaultBorder ? colors.warning : colors.background);
    final Color thumbBorderColor =
        widget.style?.thumbBorderColor ??
        globalTheme?.style?.thumbBorderColor ??
        colors.textPrimary;
    final Color tickMarkColor =
        widget.style?.tickMarkColor ??
        globalTheme?.style?.tickMarkColor ??
        (presetTokens.showsDefaultBorder
            ? colors.textPrimary
            : colors.borderDefault);

    final BorderRadius trackBorderRadius =
        widget.style?.borderRadius ??
        globalTheme?.style?.borderRadius ??
        (presetTokens.showsDefaultBorder ? .all(radius.xs) : .all(radius.full));

    const double sliderHeight = 48.0;

    final bool isInteractive = (_isRange
        ? widget.onRangeChanged != null
        : widget.onChanged != null);

    final double rangeForSemantics = widget.max - widget.min;
    final double stepForSemantics =
        (widget.divisions != null && widget.divisions! > 0)
        ? rangeForSemantics / widget.divisions!
        : (rangeForSemantics > 0 ? rangeForSemantics / 20.0 : 1.0);

    final String semanticsIncreasedValue = _isRange
        ? '${_formatSemanticValue(_currentStart)} - ${_formatSemanticValue((_currentEnd + stepForSemantics).clamp(_currentStart, widget.max))}'
        : _formatSemanticValue(
            (_currentStart + stepForSemantics).clamp(widget.min, widget.max),
          );

    final String semanticsDecreasedValue = _isRange
        ? '${_formatSemanticValue((_currentStart - stepForSemantics).clamp(widget.min, _currentEnd))} - ${_formatSemanticValue(_currentEnd)}'
        : _formatSemanticValue(
            (_currentStart - stepForSemantics).clamp(widget.min, widget.max),
          );

    return Semantics(
      slider: true,
      label: widget.semanticLabel,
      enabled: isInteractive,
      value: _isRange
          ? '${_formatSemanticValue(_currentStart)} - ${_formatSemanticValue(_currentEnd)}'
          : _formatSemanticValue(_currentStart),
      increasedValue: isInteractive ? semanticsIncreasedValue : null,
      decreasedValue: isInteractive ? semanticsDecreasedValue : null,
      onIncrease: isInteractive ? _increaseValue : null,
      onDecrease: isInteractive ? _decreaseValue : null,
      child: LayoutBuilder(
        builder: (BuildContext context, BoxConstraints constraints) {
          final double totalWidth = constraints.maxWidth;
          final double usableWidth = totalWidth - thumbSize;
          final double range = widget.max - widget.min;

          // Calculate visual positions (0.0 to 1.0) with zero-range / NaN guard
          final double startFraction = (usableWidth <= 0 || range <= 0)
              ? 0.0
              : ((_currentStart - widget.min) / range).clamp(0.0, 1.0);
          final double endFraction = (usableWidth <= 0 || range <= 0)
              ? 0.0
              : ((_currentEnd - widget.min) / range).clamp(0.0, 1.0);

          final double startPosition = startFraction * usableWidth;
          final double endPosition = endFraction * usableWidth;

          return Focus(
            focusNode: _focusNode,
            canRequestFocus: isInteractive,
            onKeyEvent: (FocusNode node, KeyEvent event) {
              if (!isInteractive ||
                  (event is! KeyDownEvent && event is! KeyRepeatEvent)) {
                return .ignored;
              }
              if (event.logicalKey == .arrowLeft ||
                  event.logicalKey == .arrowDown) {
                _decreaseValue();
                return .handled;
              }
              if (event.logicalKey == .arrowRight ||
                  event.logicalKey == .arrowUp) {
                _increaseValue();
                return .handled;
              }
              if (event.logicalKey == .home) {
                _jumpToMin();
                return .handled;
              }
              if (event.logicalKey == .end) {
                _jumpToMax();
                return .handled;
              }
              return .ignored;
            },
            child: FocusIndicator(
              isFocused:
                  _isFocused &&
                  FocusManager.instance.highlightMode ==
                      FocusHighlightMode.traditional,
              borderRadius: trackBorderRadius,
              child: MouseRegion(
                cursor: isInteractive
                    ? (_activeThumbIndex != -1
                          ? SystemMouseCursors.grabbing
                          : SystemMouseCursors.click)
                    : SystemMouseCursors.forbidden,
                onEnter: (_) {
                  if (!_isHovered) {
                    setState(() {
                      _isHovered = true;
                    });
                  }
                },
                onExit: (_) {
                  if (_isHovered) {
                    setState(() {
                      _isHovered = false;
                    });
                  }
                },
                child: GestureDetector(
                  behavior: HitTestBehavior.opaque,
                  onPanStart: (DragStartDetails details) => _handleDragStart(
                    details.localPosition.dx,
                    startPosition,
                    endPosition,
                    thumbSize,
                    usableWidth,
                    finalEnableHaptic,
                  ),
                  onPanUpdate: (DragUpdateDetails details) => _handleDragUpdate(
                    details.localPosition.dx,
                    usableWidth,
                    finalEnableHaptic,
                  ),
                  onPanEnd: (_) => _handleDragEnd(),
                  onTapDown: (TapDownDetails details) {
                    _handleDragStart(
                      details.localPosition.dx,
                      startPosition,
                      endPosition,
                      thumbSize,
                      usableWidth,
                      finalEnableHaptic,
                    );
                    _handleDragUpdate(
                      details.localPosition.dx,
                      usableWidth,
                      finalEnableHaptic,
                    );
                    _handleDragEnd();
                  },
                  child: SizedBox(
                    height: sliderHeight,
                    child: Stack(
                      clipBehavior: .none,
                      alignment: .centerLeft,
                      children: <Widget>[
                        // 1. Inactive Track (Background)
                        Container(
                          height: trackHeight,
                          decoration: BoxDecoration(
                            color: inactiveTrackColor,
                            borderRadius: trackBorderRadius,
                            border: presetTokens.showsDefaultBorder
                                ? .all(color: colors.textPrimary, width: 2.0)
                                : null,
                          ),
                        ),

                        // 2. Active Track (Filled)
                        Positioned(
                          left: _isRange ? startPosition : 0.0,
                          width: _isRange
                              ? (endPosition - startPosition).clamp(
                                  0.0,
                                  totalWidth,
                                )
                              : (startPosition + thumbSize / 2).clamp(
                                  0.0,
                                  totalWidth,
                                ),
                          child: Container(
                            height: trackHeight,
                            decoration: BoxDecoration(
                              color: activeTrackColor,
                              borderRadius: trackBorderRadius,
                              border: presetTokens.showsDefaultBorder
                                  ? .all(color: colors.textPrimary, width: 2.0)
                                  : null,
                            ),
                          ),
                        ),

                        // 3. Division Ticks
                        if (widget.divisions != null && widget.divisions! > 0)
                          for (int i = 0; i <= widget.divisions!; i++)
                            Positioned(
                              left:
                                  (i / widget.divisions!) * usableWidth +
                                  (thumbSize / 2) -
                                  1.0,
                              child: Container(
                                width: 2.0,
                                height: trackHeight * 0.6,
                                decoration: BoxDecoration(
                                  color: tickMarkColor,
                                  borderRadius: .all(radius.xs),
                                ),
                              ),
                            ),

                        // 4. Thumbs
                        if (_isRange) ...<Widget>[
                          _buildThumb(
                            index: 0,
                            leftPosition: startPosition,
                            value: _currentStart,
                            thumbSize: thumbSize,
                            colors: colors,
                            thumbColor: thumbColor,
                            thumbBorderColor: thumbBorderColor,
                            presetTokens: presetTokens,
                            motion: motion,
                            radius: radius,
                            spacing: spacing,
                          ),
                          _buildThumb(
                            index: 1,
                            leftPosition: endPosition,
                            value: _currentEnd,
                            thumbSize: thumbSize,
                            colors: colors,
                            thumbColor: thumbColor,
                            thumbBorderColor: thumbBorderColor,
                            presetTokens: presetTokens,
                            motion: motion,
                            radius: radius,
                            spacing: spacing,
                          ),
                        ] else ...<Widget>[
                          _buildThumb(
                            index: 0,
                            leftPosition: startPosition,
                            value: _currentStart,
                            thumbSize: thumbSize,
                            colors: colors,
                            thumbColor: thumbColor,
                            thumbBorderColor: thumbBorderColor,
                            presetTokens: presetTokens,
                            motion: motion,
                            radius: radius,
                            spacing: spacing,
                          ),
                        ],
                      ],
                    ),
                  ),
                ),
              ),
            ),
          );
        },
      ),
    );
  }

  Widget _buildThumb({
    required int index,
    required double leftPosition,
    required double value,
    required double thumbSize,
    required JustColorScheme colors,
    required Color thumbColor,
    required Color thumbBorderColor,
    required JustPresetTokens presetTokens,
    required JustMotionProfile motion,
    required JustRadiusScheme radius,
    required JustSpacingScheme spacing,
  }) {
    final bool isPressed = _activeThumbIndex == index;

    Widget thumbWidget;

    if (presetTokens.showsDefaultBorder) {
      final Offset shadowOffset = isPressed ? .zero : const Offset(2.5, 2.5);
      final Offset translation = isPressed ? const Offset(2.5, 2.5) : .zero;

      thumbWidget = AnimatedContainer(
        duration: motion.instant,
        curve: motion.defaultCurve,
        transform: Matrix4.translationValues(
          translation.dx,
          translation.dy,
          0.0,
        ),
        width: thumbSize,
        height: thumbSize,
        decoration: BoxDecoration(
          color: thumbColor,
          borderRadius: .all(radius.xs),
          border: .all(color: thumbBorderColor, width: 2.5),
          boxShadow: isPressed
              ? null
              : <BoxShadow>[
                  BoxShadow(
                    color: colors.textPrimary,
                    offset: shadowOffset,
                    blurRadius: 0.0,
                  ),
                ],
        ),
      );
    } else {
      thumbWidget = AnimatedScale(
        scale: isPressed ? 1.15 : 1.0,
        duration: motion.instant,
        curve: motion.defaultCurve,
        child: Container(
          width: thumbSize,
          height: thumbSize,
          decoration: BoxDecoration(
            color: thumbColor,
            shape: .circle,
            border: .all(color: thumbBorderColor, width: 1.5),
            boxShadow: <BoxShadow>[
              BoxShadow(
                color: colors.textPrimary.withValues(alpha: 0.15),
                offset: const Offset(0.0, 2.0),
                blurRadius: 4.0,
              ),
            ],
          ),
        ),
      );
    }

    return Positioned(
      left: leftPosition,
      child: Stack(
        clipBehavior: .none,
        alignment: .center,
        children: <Widget>[
          thumbWidget,
          if (widget.showTooltip && isPressed)
            Positioned(
              top: -36.0,
              child: _buildTooltip(
                value,
                colors,
                presetTokens,
                spacing,
                radius,
              ),
            ),
        ],
      ),
    );
  }

  Widget _buildTooltip(
    double value,
    JustColorScheme colors,
    JustPresetTokens presetTokens,
    JustSpacingScheme spacing,
    JustRadiusScheme radius,
  ) {
    final String valueText = value.toStringAsFixed(
      widget.divisions == null ? 1 : 0,
    );

    if (presetTokens.showsDefaultBorder) {
      return Container(
        padding: .symmetric(horizontal: spacing.xs, vertical: spacing.xxs),
        decoration: BoxDecoration(
          color: colors.background,
          borderRadius: .all(radius.xs),
          border: .all(color: colors.textPrimary, width: 2.0),
          boxShadow: <BoxShadow>[
            BoxShadow(
              color: colors.textPrimary,
              offset: const Offset(2.0, 2.0),
              blurRadius: 0.0,
            ),
          ],
        ),
        child: Text(
          valueText,
          style: TextStyle(
            color: colors.textPrimary,
            fontSize: 12.0,
            fontWeight: .bold,
          ),
        ),
      );
    } else {
      return Container(
        padding: .symmetric(horizontal: spacing.sm, vertical: spacing.xxs),
        decoration: BoxDecoration(
          color: colors.textPrimary,
          borderRadius: .all(radius.sm),
        ),
        child: Text(
          valueText,
          style: TextStyle(
            color: colors.background,
            fontSize: 11.0,
            fontWeight: .w500,
          ),
        ),
      );
    }
  }

  void _handleDragStart(
    double localX,
    double startPosition,
    double endPosition,
    double thumbSize,
    double usableWidth,
    bool enableHaptic,
  ) {
    if (usableWidth <= 0) return;

    // Find the touch position fraction
    final double touchFraction = (localX - thumbSize / 2) / usableWidth;
    final double touchValue =
        widget.min + touchFraction * (widget.max - widget.min);

    if (_isRange) {
      // Determine which thumb is closer
      final double distToStart = (touchValue - _currentStart).abs();
      final double distToEnd = (touchValue - _currentEnd).abs();

      if (distToStart <= distToEnd) {
        _activeThumbIndex = 0;
      } else {
        _activeThumbIndex = 1;
      }
    } else {
      _activeThumbIndex = 0;
    }

    setState(() {});
    if (enableHaptic) {
      HapticFeedback.selectionClick();
    }
  }

  void _handleDragUpdate(double localX, double usableWidth, bool enableHaptic) {
    if (_activeThumbIndex == -1 || usableWidth <= 0) return;

    final double fraction = (localX / usableWidth).clamp(0.0, 1.0);
    double newValue = widget.min + fraction * (widget.max - widget.min);

    // Apply divisions snapping
    if (widget.divisions != null) {
      final double step = (widget.max - widget.min) / widget.divisions!;
      final int steps = ((newValue - widget.min) / step).round();
      newValue = (widget.min + steps * step).clamp(widget.min, widget.max);
    }

    if (_isRange) {
      if (_activeThumbIndex == 0) {
        // Dragging start thumb, clamp it below end thumb
        newValue = newValue.clamp(widget.min, _currentEnd);
        final JustRangeValues updatedRange = JustRangeValues(
          newValue,
          _currentEnd,
        );
        if (updatedRange != widget.rangeValues) {
          widget.onRangeChanged?.call(updatedRange);
          _triggerHapticIfNeeded(updatedRange, enableHaptic);
        }
      } else {
        // Dragging end thumb, clamp it above start thumb
        newValue = newValue.clamp(_currentStart, widget.max);
        final JustRangeValues updatedRange = JustRangeValues(
          _currentStart,
          newValue,
        );
        if (updatedRange != widget.rangeValues) {
          widget.onRangeChanged?.call(updatedRange);
          _triggerHapticIfNeeded(updatedRange, enableHaptic);
        }
      }
    } else {
      newValue = newValue.clamp(widget.min, widget.max);
      if (newValue != widget.value) {
        widget.onChanged?.call(newValue);
        _triggerHapticSingleSingleIfNeeded(newValue, enableHaptic);
      }
    }
  }

  void _handleDragEnd() {
    setState(() {
      _activeThumbIndex = -1;
    });
  }

  void _triggerHapticIfNeeded(JustRangeValues newValues, bool enableHaptic) {
    if (!enableHaptic) return;

    if (widget.divisions != null) {
      if (_lastHapticRangeValues == null ||
          _lastHapticRangeValues!.start != newValues.start ||
          _lastHapticRangeValues!.end != newValues.end) {
        HapticFeedback.selectionClick();
        _lastHapticRangeValues = newValues;
      }
    } else {
      // For continuous sliders, trigger haptics when hitting boundaries
      final bool hitBoundary =
          newValues.start == widget.min ||
          newValues.end == widget.max ||
          newValues.start == newValues.end;
      if (hitBoundary &&
          (_lastHapticRangeValues == null ||
              _lastHapticRangeValues != newValues)) {
        HapticFeedback.selectionClick();
        _lastHapticRangeValues = newValues;
      }
    }
  }

  void _triggerHapticSingleSingleIfNeeded(double newValue, bool enableHaptic) {
    if (!enableHaptic) return;

    if (widget.divisions != null) {
      if (_lastHapticValue == null || _lastHapticValue != newValue) {
        HapticFeedback.selectionClick();
        _lastHapticValue = newValue;
      }
    } else {
      // For continuous sliders, trigger haptics when hitting boundaries
      final bool hitBoundary = newValue == widget.min || newValue == widget.max;
      if (hitBoundary &&
          (_lastHapticValue == null || _lastHapticValue != newValue)) {
        HapticFeedback.selectionClick();
        _lastHapticValue = newValue;
      }
    }
  }
}
