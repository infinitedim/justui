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
  late final FocusNode _startFocusNode;
  late final FocusNode _endFocusNode;
  bool _isFocused = false;
  bool _isStartFocused = false;
  bool _isEndFocused = false;
  bool _isFocusVisibleMode = false;
  bool _isHovered = false;

  @override
  void initState() {
    super.initState();
    _focusNode = FocusNode()..addListener(_onFocusChange);
    _startFocusNode = FocusNode()..addListener(_onFocusChange);
    _endFocusNode = FocusNode()..addListener(_onFocusChange);
    _isFocusVisibleMode = FocusManager.instance.highlightMode == .traditional;
    FocusManager.instance.addHighlightModeListener(_onHighlightModeChanged);
  }

  @override
  void didUpdateWidget(covariant JustSlider oldWidget) {
    super.didUpdateWidget(oldWidget);
    final bool modeChanged =
        (oldWidget.rangeValues != null) != (widget.rangeValues != null);
    final bool boundsChanged =
        oldWidget.min != widget.min ||
        oldWidget.max != widget.max ||
        oldWidget.divisions != widget.divisions;
    if (modeChanged || boundsChanged) {
      _lastHapticValue = null;
      _lastHapticRangeValues = null;
    }
    if (!_isInteractive && _activeThumbIndex != -1) {
      _activeThumbIndex = -1;
    }
  }

  @override
  void dispose() {
    FocusManager.instance.removeHighlightModeListener(_onHighlightModeChanged);
    _focusNode.removeListener(_onFocusChange);
    _startFocusNode.removeListener(_onFocusChange);
    _endFocusNode.removeListener(_onFocusChange);
    _focusNode.dispose();
    _startFocusNode.dispose();
    _endFocusNode.dispose();
    super.dispose();
  }

  void _onFocusChange() {
    if (mounted) {
      setState(() {
        _isFocused = _focusNode.hasFocus;
        _isStartFocused = _startFocusNode.hasFocus;
        _isEndFocused = _endFocusNode.hasFocus;
      });
    }
  }

  void _onHighlightModeChanged(FocusHighlightMode mode) {
    final bool visibleMode = mode == .traditional;
    if (mounted && visibleMode != _isFocusVisibleMode) {
      setState(() {
        _isFocusVisibleMode = visibleMode;
      });
    }
  }

  bool get _isRange => widget.rangeValues != null;

  bool get _isInteractive =>
      _isRange ? widget.onRangeChanged != null : widget.onChanged != null;

  bool get _hasValidDivisions =>
      widget.divisions != null && widget.divisions! > 0;

  double get _currentStart =>
      _isRange ? widget.rangeValues!.start : widget.value!;
  double get _currentEnd => _isRange ? widget.rangeValues!.end : widget.value!;

  double get _stepSize {
    final double range = widget.max - widget.min;
    if (range <= 0) return 0.0;
    return _hasValidDivisions ? range / widget.divisions! : range / 20.0;
  }

  void _adjustSingle(double delta) {
    if (!_isInteractive || widget.max <= widget.min) return;
    final double newValue = (_currentStart + delta).clamp(
      widget.min,
      widget.max,
    );
    widget.onChanged?.call(newValue);
  }

  void _adjustRangeThumb(int thumbIndex, double delta) {
    if (!_isInteractive || widget.max <= widget.min) return;
    if (thumbIndex == 0) {
      final double newStart = (_currentStart + delta).clamp(
        widget.min,
        _currentEnd,
      );
      widget.onRangeChanged?.call(JustRangeValues(newStart, _currentEnd));
    } else {
      final double newEnd = (_currentEnd + delta).clamp(
        _currentStart,
        widget.max,
      );
      widget.onRangeChanged?.call(JustRangeValues(_currentStart, newEnd));
    }
  }

  void _jumpSingle(double target) {
    if (!_isInteractive || widget.max <= widget.min) return;
    widget.onChanged?.call(target.clamp(widget.min, widget.max));
  }

  void _jumpRangeThumb(int thumbIndex, double target) {
    if (!_isInteractive || widget.max <= widget.min) return;
    if (thumbIndex == 0) {
      widget.onRangeChanged?.call(
        JustRangeValues(target.clamp(widget.min, _currentEnd), _currentEnd),
      );
    } else {
      widget.onRangeChanged?.call(
        JustRangeValues(_currentStart, target.clamp(_currentStart, widget.max)),
      );
    }
  }

  KeyEventResult _handleKeyEvent(
    KeyEvent event, {
    required bool isRtl,
    int? rangeThumbIndex,
  }) {
    if (!_isInteractive ||
        (event is! KeyDownEvent && event is! KeyRepeatEvent)) {
      return .ignored;
    }
    final double step = _stepSize;
    final double? delta = switch (event.logicalKey) {
      .arrowLeft => isRtl ? step : -step,
      .arrowRight => isRtl ? -step : step,
      .arrowUp => step,
      .arrowDown => -step,
      _ => null,
    };
    if (delta != null) {
      if (rangeThumbIndex != null) {
        _adjustRangeThumb(rangeThumbIndex, delta);
      } else {
        _adjustSingle(delta);
      }
      return .handled;
    }
    if (event.logicalKey == .home) {
      if (rangeThumbIndex == 0) {
        _jumpRangeThumb(0, widget.min);
      } else if (rangeThumbIndex == 1) {
        _jumpRangeThumb(1, _currentStart);
      } else {
        _jumpSingle(widget.min);
      }
      return .handled;
    }
    if (event.logicalKey == .end) {
      if (rangeThumbIndex == 0) {
        _jumpRangeThumb(0, _currentEnd);
      } else if (rangeThumbIndex == 1) {
        _jumpRangeThumb(1, widget.max);
      } else {
        _jumpSingle(widget.max);
      }
      return .handled;
    }
    return .ignored;
  }

  String _formatSemanticValue(double value) {
    final String Function(double)? formatter = widget.semanticFormatterCallback;
    return formatter != null ? formatter(value) : value.toStringAsFixed(1);
  }

  @override
  Widget build(BuildContext context) {
    final JustPresetTokens presetTokens = context.justPresetTokens;
    final JustColorScheme colors = context.justColors;
    final JustTypographyScheme typo = context.justTypo;
    final JustSpacingScheme spacing = context.justSpacing;
    final JustRadiusScheme radius = context.justRadius;
    final JustMotionProfile motion = context.justAnimations.resolve(context);
    final TextDirection textDirection = Directionality.of(context);
    final bool isRtl = textDirection == .rtl;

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

    final JustPresetParts parts = presetTokens.resolveParts(colors);
    final JustShadowScheme shadows = context.justShadows;

    // Resolve colors
    final Color activeTrackColor =
        widget.style?.activeTrackColor ??
        globalTheme?.style?.activeTrackColor ??
        colors.inverse;
    final Color inactiveTrackColor =
        widget.style?.inactiveTrackColor ??
        globalTheme?.style?.inactiveTrackColor ??
        colors.borderControl;
    final Color thumbColor =
        widget.style?.thumbColor ??
        globalTheme?.style?.thumbColor ??
        parts.primaryBg;
    final Color thumbBorderColor =
        widget.style?.thumbBorderColor ??
        globalTheme?.style?.thumbBorderColor ??
        parts.primaryBorder;
    final Color tickMarkColor =
        widget.style?.tickMarkColor ??
        globalTheme?.style?.tickMarkColor ??
        colors.onInverse;

    final BorderRadius trackBorderRadius =
        widget.style?.borderRadius ??
        globalTheme?.style?.borderRadius ??
        presetTokens.resolveBorderRadius(radius);

    const double sliderHeight = 48.0;

    final bool isInteractive = _isInteractive;

    final double rangeForSemantics = widget.max - widget.min;
    final double stepForSemantics = _hasValidDivisions
        ? rangeForSemantics / widget.divisions!
        : (rangeForSemantics > 0 ? rangeForSemantics / 20.0 : 1.0);

    final Widget sliderLayout = LayoutBuilder(
      builder: (BuildContext context, BoxConstraints constraints) {
        final bool hasFiniteWidth = constraints.maxWidth.isFinite;
        final double totalWidth = hasFiniteWidth ? constraints.maxWidth : 200.0;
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

        final Widget track = MouseRegion(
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
            onPanStart: isInteractive
                ? (DragStartDetails details) => _handleDragStart(
                    details.localPosition.dx,
                    totalWidth,
                    thumbSize,
                    usableWidth,
                    finalEnableHaptic,
                    isRtl: isRtl,
                  )
                : null,
            onPanUpdate: isInteractive
                ? (DragUpdateDetails details) => _handleDragUpdate(
                    details.localPosition.dx,
                    totalWidth,
                    thumbSize,
                    usableWidth,
                    finalEnableHaptic,
                    isRtl: isRtl,
                  )
                : null,
            onPanEnd: isInteractive ? (_) => _handleDragEnd() : null,
            onPanCancel: isInteractive ? _handleDragEnd : null,
            onTapDown: isInteractive
                ? (TapDownDetails details) {
                    _handleDragStart(
                      details.localPosition.dx,
                      totalWidth,
                      thumbSize,
                      usableWidth,
                      finalEnableHaptic,
                      isRtl: isRtl,
                    );
                    _handleDragUpdate(
                      details.localPosition.dx,
                      totalWidth,
                      thumbSize,
                      usableWidth,
                      finalEnableHaptic,
                      isRtl: isRtl,
                    );
                    _handleDragEnd();
                  }
                : null,
            child: SizedBox(
              width: hasFiniteWidth ? null : totalWidth,
              height: sliderHeight,
              child: Stack(
                clipBehavior: .none,
                alignment: .centerStart,
                children: <Widget>[
                  // 1. Inactive Track (Background)
                  Container(
                    height: trackHeight,
                    decoration: BoxDecoration(
                      color: inactiveTrackColor,
                      borderRadius: trackBorderRadius,
                    ),
                  ),

                  // 2. Active Track (Filled)
                  Positioned.directional(
                    textDirection: textDirection,
                    start: _isRange ? startPosition + thumbSize / 2 : 0.0,
                    width: _isRange
                        ? (endPosition - startPosition).clamp(0.0, totalWidth)
                        : (startPosition + thumbSize / 2).clamp(
                            0.0,
                            totalWidth,
                          ),
                    child: Container(
                      height: trackHeight,
                      decoration: BoxDecoration(
                        color: activeTrackColor,
                        borderRadius: trackBorderRadius,
                      ),
                    ),
                  ),

                  // 3. Division Ticks
                  if (_hasValidDivisions)
                    for (int i = 0; i <= widget.divisions!; i++)
                      Positioned.directional(
                        textDirection: textDirection,
                        start:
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
                      startPosition: startPosition,
                      value: _currentStart,
                      thumbSize: thumbSize,
                      textDirection: textDirection,
                      isRtl: isRtl,
                      isInteractive: isInteractive,
                      stepForSemantics: stepForSemantics,
                      colors: colors,
                      typo: typo,
                      thumbColor: thumbColor,
                      thumbBorderColor: thumbBorderColor,
                      presetTokens: presetTokens,
                      shadows: shadows,
                      motion: motion,
                      radius: radius,
                      spacing: spacing,
                    ),
                    _buildThumb(
                      index: 1,
                      startPosition: endPosition,
                      value: _currentEnd,
                      thumbSize: thumbSize,
                      textDirection: textDirection,
                      isRtl: isRtl,
                      isInteractive: isInteractive,
                      stepForSemantics: stepForSemantics,
                      colors: colors,
                      typo: typo,
                      thumbColor: thumbColor,
                      thumbBorderColor: thumbBorderColor,
                      presetTokens: presetTokens,
                      shadows: shadows,
                      motion: motion,
                      radius: radius,
                      spacing: spacing,
                    ),
                  ] else
                    _buildThumb(
                      index: 0,
                      startPosition: startPosition,
                      value: _currentStart,
                      thumbSize: thumbSize,
                      textDirection: textDirection,
                      isRtl: isRtl,
                      isInteractive: isInteractive,
                      stepForSemantics: stepForSemantics,
                      colors: colors,
                      typo: typo,
                      thumbColor: thumbColor,
                      thumbBorderColor: thumbBorderColor,
                      presetTokens: presetTokens,
                      shadows: shadows,
                      motion: motion,
                      radius: radius,
                      spacing: spacing,
                    ),
                ],
              ),
            ),
          ),
        );

        if (_isRange) {
          return track;
        }

        return Focus(
          focusNode: _focusNode,
          canRequestFocus: isInteractive,
          onKeyEvent: (FocusNode node, KeyEvent event) =>
              _handleKeyEvent(event, isRtl: isRtl),
          child: FocusIndicator(
            isFocused: _isFocused && _isFocusVisibleMode,
            borderRadius: trackBorderRadius,
            child: track,
          ),
        );
      },
    );

    if (_isRange) {
      return sliderLayout;
    }

    return Semantics(
      slider: true,
      label: widget.semanticLabel,
      enabled: isInteractive,
      value: _formatSemanticValue(_currentStart),
      increasedValue: isInteractive
          ? _formatSemanticValue(
              (_currentStart + stepForSemantics).clamp(widget.min, widget.max),
            )
          : null,
      decreasedValue: isInteractive
          ? _formatSemanticValue(
              (_currentStart - stepForSemantics).clamp(widget.min, widget.max),
            )
          : null,
      onIncrease: isInteractive ? () => _adjustSingle(_stepSize) : null,
      onDecrease: isInteractive ? () => _adjustSingle(-_stepSize) : null,
      child: sliderLayout,
    );
  }

  Widget _buildThumb({
    required int index,
    required double startPosition,
    required double value,
    required double thumbSize,
    required TextDirection textDirection,
    required bool isRtl,
    required bool isInteractive,
    required double stepForSemantics,
    required JustColorScheme colors,
    required JustTypographyScheme typo,
    required Color thumbColor,
    required Color thumbBorderColor,
    required JustPresetTokens presetTokens,
    required JustShadowScheme shadows,
    required JustMotionProfile motion,
    required JustRadiusScheme radius,
    required JustSpacingScheme spacing,
  }) {
    final bool isPressed = _activeThumbIndex == index;
    final BorderRadius thumbRadius = presetTokens.resolveBorderRadius(radius);

    final List<BoxShadow> baseShadows =
        presetTokens.selectedDropsShadow && thumbColor == colors.inverse
        ? const <BoxShadow>[]
        : shadows.sm;
    final Offset pressOffset = baseShadows.isEmpty
        ? .zero
        : baseShadows.last.offset;
    Widget thumbWidget = presetTokens.buildPressEffect(
      isPressed: isPressed,
      animations: motion,
      customOffset: pressOffset,
      customScale: 1.15,
      child: AnimatedContainer(
        duration: motion.instant,
        curve: motion.defaultCurve,
        width: thumbSize,
        height: thumbSize,
        decoration: BoxDecoration(
          color: thumbColor,
          borderRadius: thumbRadius,
          border: .all(
            color: thumbBorderColor,
            width: presetTokens.containerBorderWidth,
          ),
          boxShadow: presetTokens.resolvePressedShadows(
            baseShadows,
            isPressed: isPressed,
          ),
        ),
      ),
    );

    if (_isRange) {
      final bool isStart = index == 0;
      final String? baseLabel = widget.semanticLabel;
      final String thumbLabel = baseLabel != null
          ? '$baseLabel ${isStart ? 'start' : 'end'}'
          : (isStart ? 'Start' : 'End');
      final double minBound = isStart ? widget.min : _currentStart;
      final double maxBound = isStart ? _currentEnd : widget.max;
      final bool thumbFocusVisible =
          (isStart ? _isStartFocused : _isEndFocused) && _isFocusVisibleMode;

      thumbWidget = Semantics(
        slider: true,
        label: thumbLabel,
        enabled: isInteractive,
        value: _formatSemanticValue(value),
        increasedValue: isInteractive
            ? _formatSemanticValue(
                (value + stepForSemantics).clamp(minBound, maxBound),
              )
            : null,
        decreasedValue: isInteractive
            ? _formatSemanticValue(
                (value - stepForSemantics).clamp(minBound, maxBound),
              )
            : null,
        onIncrease: isInteractive
            ? () => _adjustRangeThumb(index, _stepSize)
            : null,
        onDecrease: isInteractive
            ? () => _adjustRangeThumb(index, -_stepSize)
            : null,
        child: Focus(
          focusNode: isStart ? _startFocusNode : _endFocusNode,
          canRequestFocus: isInteractive,
          onKeyEvent: (FocusNode node, KeyEvent event) =>
              _handleKeyEvent(event, isRtl: isRtl, rangeThumbIndex: index),
          child: FocusIndicator(
            isFocused: thumbFocusVisible,
            borderRadius: thumbRadius,
            child: thumbWidget,
          ),
        ),
      );
    }

    return Positioned.directional(
      textDirection: textDirection,
      start: startPosition,
      child: Stack(
        clipBehavior: .none,
        alignment: .center,
        children: <Widget>[
          thumbWidget,
          if (widget.showTooltip && isPressed)
            Positioned(
              top: -36.0,
              child: _buildTooltip(value, colors, typo, thumbRadius, spacing),
            ),
        ],
      ),
    );
  }

  Widget _buildTooltip(
    double value,
    JustColorScheme colors,
    JustTypographyScheme typo,
    BorderRadius radius,
    JustSpacingScheme spacing,
  ) {
    return Container(
      padding: .symmetric(horizontal: spacing.sm, vertical: spacing.xxs),
      decoration: BoxDecoration(color: colors.inverse, borderRadius: radius),
      child: Text(
        value.toStringAsFixed(_hasValidDivisions ? 0 : 1),
        style: typo.caption.copyWith(
          color: colors.onInverse,
          fontWeight: .w500,
        ),
      ),
    );
  }

  void _handleDragStart(
    double localX,
    double totalWidth,
    double thumbSize,
    double usableWidth,
    bool enableHaptic, {
    required bool isRtl,
  }) {
    if (!_isInteractive || usableWidth <= 0) return;

    final double effectiveLocalX = isRtl ? (totalWidth - localX) : localX;
    // Find the touch position fraction using the same center offset as drag update.
    final double touchFraction =
        ((effectiveLocalX - thumbSize / 2) / usableWidth).clamp(0.0, 1.0);
    final double touchValue =
        widget.min + touchFraction * (widget.max - widget.min);

    if (_isRange) {
      // Determine which thumb is closer
      final double distToStart = (touchValue - _currentStart).abs();
      final double distToEnd = (touchValue - _currentEnd).abs();
      _activeThumbIndex = distToStart <= distToEnd ? 0 : 1;
      (_activeThumbIndex == 0 ? _startFocusNode : _endFocusNode).requestFocus();
    } else {
      _activeThumbIndex = 0;
      _focusNode.requestFocus();
    }

    setState(() {});
    if (enableHaptic) {
      HapticFeedback.selectionClick();
    }
  }

  void _handleDragUpdate(
    double localX,
    double totalWidth,
    double thumbSize,
    double usableWidth,
    bool enableHaptic, {
    required bool isRtl,
  }) {
    if (!_isInteractive ||
        _activeThumbIndex == -1 ||
        usableWidth <= 0 ||
        widget.max <= widget.min) {
      return;
    }

    final double effectiveLocalX = isRtl ? (totalWidth - localX) : localX;
    final double fraction = ((effectiveLocalX - thumbSize / 2) / usableWidth)
        .clamp(0.0, 1.0);
    double newValue = widget.min + fraction * (widget.max - widget.min);

    // Apply divisions snapping
    if (_hasValidDivisions) {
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
    if (_activeThumbIndex == -1) return;
    setState(() {
      _activeThumbIndex = -1;
    });
  }

  void _triggerHapticIfNeeded(JustRangeValues newValues, bool enableHaptic) {
    if (!enableHaptic) return;

    if (_hasValidDivisions) {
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

    if (_hasValidDivisions) {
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
