import 'dart:async' show Timer;
import 'dart:math' as math;

import 'package:flutter/rendering.dart' show SemanticsService, TextDirection;
import 'package:flutter/services.dart'
    show
        HapticFeedback,
        KeyDownEvent,
        KeyEvent,
        KeyRepeatEvent,
        LogicalKeyboardKey,
        PhysicalKeyboardKey,
        SystemMouseCursors;
import 'package:flutter/widgets.dart';
import 'package:just_ui_core/just_ui_core.dart';

import '../shared/_shared_focus_indicator.dart';
import 'just_time_picker_style.dart';
import 'just_time_picker_theme.dart';
import 'just_time_picker_variants.dart';

/// Interactive circular clock face dial for [JustTimePicker].
///
/// Features a two-layer [RepaintBoundary] architecture, smooth shortest-arc
/// hand animations, dual concentric rings in 24-hour mode, responsive drag
/// gestures with atan2 angle resolution, and WCAG-compliant keyboard and
/// screen reader accessibility.
class TimePickerDial extends StatefulWidget {
  /// Currently selected time value.
  final JustTimeOfDay? selectedTime;

  /// Callback fired when the selected time changes.
  final ValueChanged<JustTimeOfDay>? onChanged;

  /// Earliest selectable time (inclusive).
  final JustTimeOfDay? firstTime;

  /// Latest selectable time (inclusive).
  final JustTimeOfDay? lastTime;

  /// Predicate to selectively disable specific times.
  final bool Function(JustTimeOfDay)? selectableTimePredicate;

  /// Time format (12-hour or 24-hour).
  final JustTimeFormat timeFormat;

  /// Minute selection interval (e.g. 1, 5, 10, 15, 30).
  final int minuteInterval;

  /// Currently active segment (hour or minute).
  final JustTimePickerSegment activeSegment;

  /// Callback when segment changes (e.g. auto-advance from hour to minute).
  final ValueChanged<JustTimePickerSegment>? onSegmentChanged;

  /// Whether selecting an hour automatically advances to minute selection.
  final bool autoAdvance;

  /// Locale strings for semantic announcements and tooltips.
  final JustTimePickerLocale locale;

  /// Per-instance style overrides.
  final JustTimePickerStyle? style;

  /// Whether haptic feedback is enabled.
  final bool? enableHaptic;

  /// Creates a [TimePickerDial] widget.
  const TimePickerDial({
    super.key,
    this.selectedTime,
    this.onChanged,
    this.firstTime,
    this.lastTime,
    this.selectableTimePredicate,
    this.timeFormat = .twelveHour,
    this.minuteInterval = 1,
    this.activeSegment = .hour,
    this.onSegmentChanged,
    this.autoAdvance = true,
    this.locale = const JustTimePickerLocale(),
    this.style,
    this.enableHaptic,
  });

  @override
  State<TimePickerDial> createState() => _TimePickerDialState();
}

class _TimePickerDialState extends State<TimePickerDial>
    with SingleTickerProviderStateMixin {
  late JustTimePickerSegment _activeSegment;
  late JustTimeOfDay _currentTime;
  late double _currentAngle;
  late double _currentRadius;
  bool _isDragging = false;
  int? _lastHapticValue;
  Offset _lastTouchPosition = .zero;

  late final AnimationController _handController;
  double _startAngle = 0.0;
  double _deltaAngle = 0.0;
  double _startRadius = 0.0;
  double _targetAngle = -1.0;
  double _targetRadius = 0.0;

  Timer? _autoAdvanceTimer;
  Timer? _announceTimer;
  final FocusNode _focusNode = FocusNode();
  bool _isFocusVisible = false;
  JustMotionProfile _motion = .standard;
  bool? _themeEnableHaptic;
  bool _presetHapticDefault = false;
  bool _resolvedEnableHaptic = false;
  TextDirection _textDirection = .ltr;

  @override
  void initState() {
    super.initState();
    _activeSegment = widget.activeSegment;
    _currentTime =
        widget.selectedTime ?? const JustTimeOfDay(hour: 12, minute: 0);
    _handController = AnimationController(vsync: this, duration: .zero)
      ..addListener(_onAnimationTick);

    _focusNode.addListener(_onFocusChange);
    FocusManager.instance.addHighlightModeListener(_onHighlightModeChanged);

    final double initialSize = widget.style?.dialSize ?? 240.0;
    _currentAngle = _angleForTime(
      _currentTime,
      _activeSegment,
      widget.timeFormat,
    );
    _targetAngle = _currentAngle;
    _currentRadius = _radiusForTime(
      _currentTime,
      _activeSegment,
      widget.timeFormat,
      _resolveOuterRadius(initialSize),
      _resolveInnerRadius(initialSize),
    );
    _targetRadius = _currentRadius;
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _motion = context.justMotion;
    _textDirection = Directionality.of(context);
    _themeEnableHaptic = context
        .justThemeExtension<JustTimePickerTheme>()
        ?.enableHaptic;
    _presetHapticDefault = context.justPresetTokens.selectionHapticDefault;
    _resolvedEnableHaptic =
        widget.enableHaptic ?? _themeEnableHaptic ?? _presetHapticDefault;
  }

  @override
  void didUpdateWidget(covariant TimePickerDial oldWidget) {
    super.didUpdateWidget(oldWidget);

    if (widget.enableHaptic != oldWidget.enableHaptic) {
      _resolvedEnableHaptic =
          widget.enableHaptic ?? _themeEnableHaptic ?? _presetHapticDefault;
    }

    final double size = widget.style?.dialSize ?? 240.0;
    final double outerR = _resolveOuterRadius(size);
    final double innerR = _resolveInnerRadius(size);

    bool needsAnimate = false;
    if (widget.selectedTime != null &&
        widget.selectedTime != _currentTime &&
        !_isDragging) {
      _currentTime = widget.selectedTime!;
      needsAnimate = true;
    }
    if (widget.activeSegment != oldWidget.activeSegment) {
      _activeSegment = widget.activeSegment;
      needsAnimate = true;
    }
    if (widget.timeFormat != oldWidget.timeFormat ||
        widget.style?.dialSize != oldWidget.style?.dialSize) {
      needsAnimate = true;
    }

    if (needsAnimate) {
      final double targetAngle = _angleForTime(
        _currentTime,
        _activeSegment,
        widget.timeFormat,
      );
      final double targetRadius = _radiusForTime(
        _currentTime,
        _activeSegment,
        widget.timeFormat,
        outerR,
        innerR,
      );
      _animateHandTo(targetAngle, targetRadius);
    }
  }

  @override
  void dispose() {
    _autoAdvanceTimer?.cancel();
    _announceTimer?.cancel();
    FocusManager.instance.removeHighlightModeListener(_onHighlightModeChanged);
    _focusNode.removeListener(_onFocusChange);
    _focusNode.dispose();
    _handController.removeListener(_onAnimationTick);
    _handController.dispose();
    super.dispose();
  }

  void _onFocusChange() {
    _updateFocusVisible();
  }

  void _onHighlightModeChanged(FocusHighlightMode mode) {
    _updateFocusVisible();
  }

  void _updateFocusVisible() {
    final bool visible =
        _focusNode.hasFocus &&
        FocusManager.instance.highlightMode == .traditional;
    if (mounted && visible != _isFocusVisible) {
      setState(() {
        _isFocusVisible = visible;
      });
    }
  }

  void _onAnimationTick() {
    setState(() {
      final double curve = _motion.enter.transform(_handController.value);
      _currentAngle = _startAngle + _deltaAngle * curve;
      _currentRadius = _startRadius + (_targetRadius - _startRadius) * curve;
    });
  }

  double _resolveOuterRadius(double dialSize) => (dialSize / 2) - 24.0;
  double _resolveInnerRadius(double dialSize) =>
      _resolveOuterRadius(dialSize) * 0.68;

  double _angleForTime(
    JustTimeOfDay time,
    JustTimePickerSegment segment,
    JustTimeFormat format,
  ) {
    if (segment == .hour) {
      if (format == .twentyFourHour) {
        final int sector = time.hour % 12;
        return (sector * 2 * math.pi) / 12;
      } else {
        final int h12 = time.hourOfPeriod == 0 ? 12 : time.hourOfPeriod;
        return (h12 % 12) * (2 * math.pi) / 12;
      }
    } else {
      return (time.minute * 2 * math.pi) / 60;
    }
  }

  double _radiusForTime(
    JustTimeOfDay time,
    JustTimePickerSegment segment,
    JustTimeFormat format,
    double outerR,
    double innerR,
  ) {
    if (segment == .hour && format == .twentyFourHour) {
      if (time.hour == 0 || time.hour >= 13) {
        return innerR;
      }
    }
    return outerR;
  }

  void _animateHandTo(
    double targetAngle,
    double targetRadius, {
    Duration? duration,
  }) {
    _handController.stop();
    _startAngle = _currentAngle;
    _targetAngle = targetAngle;
    // Shortest angular delta: (target - start + pi) % (2pi) - pi
    _deltaAngle =
        (targetAngle - _startAngle + math.pi) % (2 * math.pi) - math.pi;
    _startRadius = _currentRadius;
    _targetRadius = targetRadius;

    final Duration resolved = duration ?? _motion.normal;
    _handController.duration = _motion.normal == .zero ? .zero : resolved;
    if (_handController.duration == .zero) {
      _handController.value = 1.0;
      setState(() {
        _currentAngle = _targetAngle;
        _currentRadius = _targetRadius;
      });
    } else {
      _handController.forward(from: 0.0);
    }
  }

  bool _isTimeAllowed(JustTimeOfDay time) {
    if (!time.isWithin(widget.firstTime, widget.lastTime)) {
      return false;
    }
    if (widget.selectableTimePredicate != null &&
        !widget.selectableTimePredicate!(time)) {
      return false;
    }
    return true;
  }

  void _triggerHaptic() {
    if (_resolvedEnableHaptic) {
      HapticFeedback.selectionClick();
    }
  }

  void _announceTime(JustTimeOfDay time) {
    _announceTimer?.cancel();
    final TextDirection textDirection = _textDirection;
    _announceTimer = Timer(const Duration(milliseconds: 300), () {
      if (!mounted) return;
      final String periodStr = time.period == .am
          ? widget.locale.amLabel
          : widget.locale.pmLabel;
      final String hourStr = widget.timeFormat == .twentyFourHour
          ? time.hour.toString().padLeft(2, '0')
          : (time.hourOfPeriod == 0 ? 12 : time.hourOfPeriod).toString();
      final String minuteStr = time.minute.toString().padLeft(2, '0');
      final String message = widget.timeFormat == .twentyFourHour
          ? '$hourStr:$minuteStr'
          : '$hourStr:$minuteStr $periodStr';
      SemanticsService.sendAnnouncement(
        View.of(context),
        message,
        textDirection,
      );
    });
  }

  void _scheduleAutoAdvance(int selectedHour) {
    _autoAdvanceTimer?.cancel();
    final TextDirection textDirection = _textDirection;
    _autoAdvanceTimer = Timer(const Duration(milliseconds: 400), () {
      if (!mounted || _isDragging) return;
      setState(() {
        _activeSegment = .minute;
        final JustTimeOfDay time =
            widget.selectedTime ?? const JustTimeOfDay(hour: 12, minute: 0);
        final double size = widget.style?.dialSize ?? 240.0;
        final double outerR = _resolveOuterRadius(size);
        final double innerR = _resolveInnerRadius(size);
        final double targetAngle = _angleForTime(
          time,
          .minute,
          widget.timeFormat,
        );
        final double targetRadius = _radiusForTime(
          time,
          .minute,
          widget.timeFormat,
          outerR,
          innerR,
        );
        _animateHandTo(targetAngle, targetRadius);
      });
      widget.onSegmentChanged?.call(.minute);
      SemanticsService.sendAnnouncement(
        View.of(context),
        '${widget.locale.hourLabel} $selectedHour selected. Now select ${widget.locale.minuteLabel.toLowerCase()}s.',
        textDirection,
      );
    });
  }

  void _handleTouch(Offset localPosition, Size size, {required bool isFinal}) {
    _lastTouchPosition = localPosition;
    final Offset center = Offset(size.width / 2, size.height / 2);
    final double dx = localPosition.dx - center.dx;
    final double dy = localPosition.dy - center.dy;
    final double r = math.sqrt(dx * dx + dy * dy);

    // atan2(dy, dx) returns angle from +X axis clockwise
    final double rawTheta = math.atan2(dy, dx);
    final double clockTheta = rawTheta + (math.pi / 2);
    final double theta =
        (clockTheta % (2 * math.pi) + (2 * math.pi)) % (2 * math.pi);

    final double outerR = _resolveOuterRadius(size.width);
    final double innerR = _resolveInnerRadius(size.width);
    final double thresholdR = (outerR + innerR) / 2;

    final JustTimeOfDay currentTime = _currentTime;
    JustTimeOfDay newTime;
    double targetAngle;
    double targetRadius;
    int hapticVal;
    int? justSelectedHour;

    if (_activeSegment == .hour) {
      if (widget.timeFormat == .twentyFourHour) {
        final int sector = ((theta * 12) / (2 * math.pi)).round() % 12;
        final int base12 = sector == 0 ? 12 : sector;
        final bool isInner = r < thresholdR;
        final int hour24 = isInner ? (base12 == 12 ? 0 : base12 + 12) : base12;
        newTime = currentTime.replacing(hour: hour24);
        targetAngle = (sector * 2 * math.pi) / 12;
        targetRadius = isInner ? innerR : outerR;
        hapticVal = hour24;
        justSelectedHour = hour24;
      } else {
        final int sector = ((theta * 12) / (2 * math.pi)).round() % 12;
        final int hour12 = sector == 0 ? 12 : sector;
        final JustDayPeriod period = currentTime.period;
        newTime = currentTime.withHour12(hour12, period);
        targetAngle = (sector * 2 * math.pi) / 12;
        targetRadius = outerR;
        hapticVal = hour12;
        justSelectedHour = hour12;
      }
    } else {
      final int stepCount = 60 ~/ widget.minuteInterval;
      final int stepIndex =
          ((theta * stepCount) / (2 * math.pi)).round() % stepCount;
      final int minute = (stepIndex * widget.minuteInterval) % 60;
      newTime = currentTime.replacing(minute: minute);
      targetAngle = (minute * 2 * math.pi) / 60;
      targetRadius = outerR;
      hapticVal = minute;
    }

    if (!_isTimeAllowed(newTime)) {
      if (isFinal) {
        _isDragging = false;
      }
      return;
    }

    if (hapticVal != _lastHapticValue) {
      _lastHapticValue = hapticVal;
      _triggerHaptic();
    }

    if (isFinal) {
      _isDragging = false;
      setState(() {
        _currentTime = newTime;
      });
      _animateHandTo(targetAngle, targetRadius, duration: _motion.normal);
      widget.onChanged?.call(newTime);
      _announceTime(newTime);

      if (_activeSegment == .hour &&
          widget.autoAdvance &&
          justSelectedHour != null) {
        _scheduleAutoAdvance(justSelectedHour);
      }
    } else {
      _autoAdvanceTimer?.cancel();
      _isDragging = true;
      setState(() {
        _currentTime = newTime;
      });
      if (targetAngle != _targetAngle || targetRadius != _targetRadius) {
        _animateHandTo(targetAngle, targetRadius, duration: _motion.fast);
      } else if (!_handController.isAnimating) {
        setState(() {
          _currentAngle = targetAngle;
          _currentRadius = targetRadius;
        });
      }
      widget.onChanged?.call(newTime);
      _announceTime(newTime);
    }
  }

  KeyEventResult _handleKeyEvent(FocusNode node, KeyEvent event) {
    if (event is! KeyDownEvent && event is! KeyRepeatEvent) return .ignored;

    final JustTimeOfDay currentTime = _currentTime;
    final double size = widget.style?.dialSize ?? 240.0;
    final double outerR = _resolveOuterRadius(size);
    final double innerR = _resolveInnerRadius(size);

    JustTimeOfDay? nextTime;

    if (event.logicalKey == LogicalKeyboardKey.arrowUp ||
        event.logicalKey == LogicalKeyboardKey.arrowRight) {
      if (_activeSegment == .hour) {
        final int newHour = (currentTime.hour + 1) % 24;
        nextTime = currentTime.replacing(hour: newHour);
      } else {
        final int snapped =
            ((currentTime.minute ~/ widget.minuteInterval) + 1) *
            widget.minuteInterval;
        nextTime = currentTime.replacing(minute: snapped % 60);
      }
    } else if (event.logicalKey == LogicalKeyboardKey.arrowDown ||
        event.logicalKey == LogicalKeyboardKey.arrowLeft) {
      if (_activeSegment == .hour) {
        final int newHour = (currentTime.hour - 1 + 24) % 24;
        nextTime = currentTime.replacing(hour: newHour);
      } else {
        final int currentSteps = currentTime.minute ~/ widget.minuteInterval;
        final int snapped =
            (currentSteps - 1 + (60 ~/ widget.minuteInterval)) *
            widget.minuteInterval;
        nextTime = currentTime.replacing(minute: snapped % 60);
      }
    } else if (event.logicalKey == LogicalKeyboardKey.pageUp) {
      final int newHour = (currentTime.hour + 1) % 24;
      nextTime = currentTime.replacing(hour: newHour);
    } else if (event.logicalKey == LogicalKeyboardKey.pageDown) {
      final int newHour = (currentTime.hour - 1 + 24) % 24;
      nextTime = currentTime.replacing(hour: newHour);
    } else if (event.logicalKey == LogicalKeyboardKey.home) {
      nextTime = widget.firstTime ?? const JustTimeOfDay(hour: 0, minute: 0);
    } else if (event.logicalKey == LogicalKeyboardKey.end) {
      nextTime = widget.lastTime ?? const JustTimeOfDay(hour: 23, minute: 59);
    } else if (event.logicalKey == LogicalKeyboardKey.enter ||
        event.logicalKey == LogicalKeyboardKey.space) {
      if (_activeSegment == .hour) {
        setState(() {
          _activeSegment = .minute;
          final double targetAngle = _angleForTime(
            currentTime,
            .minute,
            widget.timeFormat,
          );
          final double targetRadius = _radiusForTime(
            currentTime,
            .minute,
            widget.timeFormat,
            outerR,
            innerR,
          );
          _animateHandTo(targetAngle, targetRadius);
        });
        widget.onSegmentChanged?.call(.minute);
        return .handled;
      }
    }

    if (nextTime != null && _isTimeAllowed(nextTime)) {
      _triggerHaptic();
      setState(() {
        _currentTime = nextTime!;
      });
      widget.onChanged?.call(nextTime);
      final double targetAngle = _angleForTime(
        nextTime,
        _activeSegment,
        widget.timeFormat,
      );
      final double targetRadius = _radiusForTime(
        nextTime,
        _activeSegment,
        widget.timeFormat,
        outerR,
        innerR,
      );
      _animateHandTo(targetAngle, targetRadius);
      _announceTime(nextTime);
      return .handled;
    }

    return .ignored;
  }

  @override
  Widget build(BuildContext context) {
    final JustColorScheme colors = context.justColors;
    final JustTypographyScheme typo = context.justTypo;
    final JustPresetTokens presetTokens = context.justPresetTokens;
    final JustTimePickerTheme? themeExtension = context
        .justThemeExtension<JustTimePickerTheme>();

    final double dialSize =
        widget.style?.dialSize ??
        themeExtension?.inlineStyle?.dialSize ??
        presetTokens.resolveTimePickerDialSize();
    final JustTimeOfDay time =
        widget.selectedTime ?? const JustTimeOfDay(hour: 12, minute: 0);
    final Color dialFaceColor =
        widget.style?.dialFaceColor ??
        themeExtension?.inlineStyle?.dialFaceColor ??
        colors.sunken;
    final Color handColor =
        widget.style?.handColor ??
        themeExtension?.inlineStyle?.handColor ??
        colors.inverse;
    final Color dialTextColor =
        widget.style?.dialTextColor ??
        themeExtension?.inlineStyle?.dialTextColor ??
        colors.textPrimary;
    final Color selectedTextColor =
        widget.style?.selectedTextColor ??
        themeExtension?.inlineStyle?.selectedTextColor ??
        colors.onInverse;
    final Color borderColor =
        widget.style?.borderColor ??
        themeExtension?.inlineStyle?.borderColor ??
        presetTokens.resolveControlBorderColor(colors);

    final String selectedValueLabel = _activeSegment == .hour
        ? (widget.timeFormat == .twentyFourHour
              ? time.hour.toString().padLeft(2, '0')
              : (time.hourOfPeriod == 0 ? 12 : time.hourOfPeriod).toString())
        : time.minute.toString().padLeft(2, '0');

    final double outerR = _resolveOuterRadius(dialSize);
    final double innerR = _resolveInnerRadius(dialSize);

    return FocusIndicator(
      isFocused: _isFocusVisible,
      borderRadius: .circular(dialSize / 2),
      child: Focus(
        focusNode: _focusNode,
        onKeyEvent: _handleKeyEvent,
        child: Semantics(
          container: true,
          label: _activeSegment == .hour
              ? widget.locale.hourLabel
              : widget.locale.minuteLabel,
          value: selectedValueLabel,
          increasedValue: widget.locale.nextValueLabel,
          decreasedValue: widget.locale.previousValueLabel,
          onIncrease: () => _handleKeyEvent(
            _focusNode,
            const KeyDownEvent(
              logicalKey: LogicalKeyboardKey.arrowUp,
              physicalKey: PhysicalKeyboardKey.arrowUp,
              timeStamp: .zero,
            ),
          ),
          onDecrease: () => _handleKeyEvent(
            _focusNode,
            const KeyDownEvent(
              logicalKey: LogicalKeyboardKey.arrowDown,
              physicalKey: PhysicalKeyboardKey.arrowDown,
              timeStamp: .zero,
            ),
          ),
          child: GestureDetector(
            behavior: .opaque,
            onPanStart: (DragStartDetails d) => _handleTouch(
              d.localPosition,
              Size(dialSize, dialSize),
              isFinal: false,
            ),
            onPanUpdate: (DragUpdateDetails d) => _handleTouch(
              d.localPosition,
              Size(dialSize, dialSize),
              isFinal: false,
            ),
            onPanEnd: (_) => _handleTouch(
              _lastTouchPosition,
              Size(dialSize, dialSize),
              isFinal: true,
            ),
            onPanCancel: () {
              _isDragging = false;
            },
            onTapUp: (TapUpDetails d) => _handleTouch(
              d.localPosition,
              Size(dialSize, dialSize),
              isFinal: true,
            ),
            child: MouseRegion(
              cursor: SystemMouseCursors.click,
              child: SizedBox(
                width: dialSize,
                height: dialSize,
                child: Stack(
                  children: <Widget>[
                    // Layer 1 -- Static dial face background & ticks & numbers (RepaintBoundary)
                    RepaintBoundary(
                      child: CustomPaint(
                        size: Size(dialSize, dialSize),
                        painter: _ClockFacePainter(
                          dialFaceColor: dialFaceColor,
                          borderColor: borderColor,
                          borderWidth: presetTokens.containerBorderWidth,
                          tickColor: colors.textDisabled,
                          numberColor: dialTextColor,
                          disabledNumberColor: colors.textDisabled,
                          timeFormat: widget.timeFormat,
                          activeSegment: _activeSegment,
                          minuteInterval: widget.minuteInterval,
                          currentTime: time,
                          firstTime: widget.firstTime,
                          lastTime: widget.lastTime,
                          selectableTimePredicate:
                              widget.selectableTimePredicate,
                          outerRadius: outerR,
                          innerRadius: innerR,
                          textStyle: typo.bodySm.copyWith(
                            fontFeatures: const <FontFeature>[
                              .tabularFigures(),
                            ],
                          ),
                          innerTextStyle: typo.caption.copyWith(
                            fontFeatures: const <FontFeature>[
                              .tabularFigures(),
                            ],
                          ),
                          isNeobrutalism:
                              !presetTokens.timePickerCircularSelection,
                        ),
                      ),
                    ),
                    // Layer 2 -- Dynamic foreground hand & selection bubble
                    CustomPaint(
                      size: Size(dialSize, dialSize),
                      painter: _ClockHandPainter(
                        angle: _currentAngle,
                        radius: _currentRadius,
                        handColor: handColor,
                        selectedTextColor: selectedTextColor,
                        selectedLabel: selectedValueLabel,
                        isUnlabelledMinute:
                            _activeSegment == .minute && (time.minute % 5 != 0),
                        isCircularSelection:
                            presetTokens.timePickerCircularSelection,
                        borderWidth: presetTokens.containerBorderWidth,
                        borderColor: handColor,
                        selectedTextStyle: typo.bodySm.copyWith(
                          color: selectedTextColor,
                          fontWeight: .w700,
                          fontFeatures: const <FontFeature>[.tabularFigures()],
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// Static painter for the clock dial background, tick marks, and hour/minute numbers.
class _ClockFacePainter extends CustomPainter {
  final Color dialFaceColor;
  final Color borderColor;
  final double borderWidth;
  final Color tickColor;
  final Color numberColor;
  final Color disabledNumberColor;
  final JustTimeFormat timeFormat;
  final JustTimePickerSegment activeSegment;
  final int minuteInterval;
  final JustTimeOfDay currentTime;
  final JustTimeOfDay? firstTime;
  final JustTimeOfDay? lastTime;
  final bool Function(JustTimeOfDay)? selectableTimePredicate;
  final double outerRadius;
  final double innerRadius;
  final TextStyle textStyle;
  final TextStyle innerTextStyle;
  final bool isNeobrutalism;

  _ClockFacePainter({
    required this.dialFaceColor,
    required this.borderColor,
    required this.borderWidth,
    required this.tickColor,
    required this.numberColor,
    required this.disabledNumberColor,
    required this.timeFormat,
    required this.activeSegment,
    required this.minuteInterval,
    required this.currentTime,
    required this.firstTime,
    required this.lastTime,
    required this.selectableTimePredicate,
    required this.outerRadius,
    required this.innerRadius,
    required this.textStyle,
    required this.innerTextStyle,
    required this.isNeobrutalism,
  });

  bool _isNumberAllowed(int value, bool isInnerRing) {
    JustTimeOfDay testTime;
    if (activeSegment == .hour) {
      if (timeFormat == .twentyFourHour) {
        testTime = currentTime.replacing(hour: value);
      } else {
        final JustDayPeriod period = currentTime.period;
        testTime = currentTime.withHour12(value, period);
      }
    } else {
      testTime = currentTime.replacing(minute: value);
    }

    if (!testTime.isWithin(firstTime, lastTime)) {
      return false;
    }
    if (selectableTimePredicate != null &&
        !selectableTimePredicate!(testTime)) {
      return false;
    }
    return true;
  }

  @override
  void paint(Canvas canvas, Size size) {
    final Offset center = Offset(size.width / 2, size.height / 2);
    final double dialRadius = size.width / 2;

    // 1. Dial Face Background
    final Paint bgPaint = Paint()
      ..color = dialFaceColor
      ..style = .fill;
    canvas.drawCircle(center, dialRadius, bgPaint);

    // 2. Outer Border
    final Paint borderPaint = Paint()
      ..color = borderColor
      ..style = .stroke
      ..strokeWidth = borderWidth;
    canvas.drawCircle(center, dialRadius - (borderWidth / 2), borderPaint);

    // 3. Tick Marks (60 ticks around the circumference)
    final Paint majorTickPaint = Paint()
      ..color = tickColor
      ..strokeWidth = 2.0
      ..strokeCap = .round;

    final Paint minorTickPaint = Paint()
      ..color = tickColor
      ..strokeWidth = 1.0
      ..strokeCap = .round;

    final double tickMargin = borderWidth + 2.0;
    final double tickEndRadius = dialRadius - tickMargin;

    for (int i = 0; i < 60; i++) {
      final double angle = (i * 2 * math.pi) / 60;
      final bool isMajor = i % 5 == 0;
      final double tickLength = isMajor ? 6.0 : 3.0;
      final double tickStartRadius = tickEndRadius - tickLength;

      final double startX = center.dx + tickStartRadius * math.sin(angle);
      final double startY = center.dy - tickStartRadius * math.cos(angle);
      final double endX = center.dx + tickEndRadius * math.sin(angle);
      final double endY = center.dy - tickEndRadius * math.cos(angle);

      canvas.drawLine(
        Offset(startX, startY),
        Offset(endX, endY),
        isMajor ? majorTickPaint : minorTickPaint,
      );
    }

    // 4. Numbers
    if (activeSegment == .hour) {
      if (timeFormat == .twentyFourHour) {
        // Outer ring: 1..12
        for (int h = 1; h <= 12; h++) {
          final int sector = h % 12;
          final double angle = (sector * 2 * math.pi) / 12;
          final double x = center.dx + outerRadius * math.sin(angle);
          final double y = center.dy - outerRadius * math.cos(angle);
          final bool allowed = _isNumberAllowed(h, false);

          _drawText(
            canvas: canvas,
            text: h.toString(),
            center: Offset(x, y),
            style: textStyle.copyWith(
              color: allowed ? numberColor : disabledNumberColor,
              fontWeight: .w500,
            ),
          );
        }

        // Inner ring: 00, 13..23
        for (int i = 0; i < 12; i++) {
          final int hour24 = i == 0 ? 0 : i + 12;
          final double angle = (i * 2 * math.pi) / 12;
          final double x = center.dx + innerRadius * math.sin(angle);
          final double y = center.dy - innerRadius * math.cos(angle);
          final bool allowed = _isNumberAllowed(hour24, true);

          _drawText(
            canvas: canvas,
            text: hour24.toString().padLeft(2, '0'),
            center: Offset(x, y),
            style: innerTextStyle.copyWith(
              color: allowed ? numberColor : disabledNumberColor,
              fontWeight: .w500,
            ),
          );
        }
      } else {
        // 12-Hour mode: 1..12
        for (int h = 1; h <= 12; h++) {
          final int sector = h % 12;
          final double angle = (sector * 2 * math.pi) / 12;
          final double x = center.dx + outerRadius * math.sin(angle);
          final double y = center.dy - outerRadius * math.cos(angle);
          final bool allowed = _isNumberAllowed(h, false);

          _drawText(
            canvas: canvas,
            text: h.toString(),
            center: Offset(x, y),
            style: textStyle.copyWith(
              color: allowed ? numberColor : disabledNumberColor,
              fontWeight: .w500,
            ),
          );
        }
      }
    } else {
      // Minute mode: 00, 05, 10, ... 55
      for (int m = 0; m < 60; m += 5) {
        final double angle = (m * 2 * math.pi) / 60;
        final double x = center.dx + outerRadius * math.sin(angle);
        final double y = center.dy - outerRadius * math.cos(angle);
        final bool allowed = _isNumberAllowed(m, false);

        _drawText(
          canvas: canvas,
          text: m.toString().padLeft(2, '0'),
          center: Offset(x, y),
          style: textStyle.copyWith(
            color: allowed ? numberColor : disabledNumberColor,
            fontWeight: .w500,
          ),
        );
      }
    }
  }

  void _drawText({
    required Canvas canvas,
    required String text,
    required Offset center,
    required TextStyle style,
  }) {
    final TextPainter textPainter = TextPainter(
      text: TextSpan(text: text, style: style),
      textDirection: .ltr,
    )..layout();

    final Offset textOffset = Offset(
      center.dx - (textPainter.width / 2),
      center.dy - (textPainter.height / 2),
    );
    textPainter.paint(canvas, textOffset);
  }

  @override
  bool shouldRepaint(covariant _ClockFacePainter oldDelegate) {
    return dialFaceColor != oldDelegate.dialFaceColor ||
        borderColor != oldDelegate.borderColor ||
        borderWidth != oldDelegate.borderWidth ||
        tickColor != oldDelegate.tickColor ||
        numberColor != oldDelegate.numberColor ||
        disabledNumberColor != oldDelegate.disabledNumberColor ||
        timeFormat != oldDelegate.timeFormat ||
        activeSegment != oldDelegate.activeSegment ||
        minuteInterval != oldDelegate.minuteInterval ||
        currentTime != oldDelegate.currentTime ||
        firstTime != oldDelegate.firstTime ||
        lastTime != oldDelegate.lastTime ||
        outerRadius != oldDelegate.outerRadius ||
        innerRadius != oldDelegate.innerRadius ||
        textStyle != oldDelegate.textStyle ||
        innerTextStyle != oldDelegate.innerTextStyle ||
        isNeobrutalism != oldDelegate.isNeobrutalism ||
        selectableTimePredicate != oldDelegate.selectableTimePredicate;
  }
}

/// Dynamic foreground painter that draws the animated clock hand, center pin,
/// and selection indicator bubble.
class _ClockHandPainter extends CustomPainter {
  final double angle;
  final double radius;
  final Color handColor;
  final Color selectedTextColor;
  final String selectedLabel;
  final bool isUnlabelledMinute;
  final bool isCircularSelection;
  final double borderWidth;
  final Color borderColor;
  final TextStyle selectedTextStyle;

  _ClockHandPainter({
    required this.angle,
    required this.radius,
    required this.handColor,
    required this.selectedTextColor,
    required this.selectedLabel,
    required this.isUnlabelledMinute,
    required this.isCircularSelection,
    required this.borderWidth,
    required this.borderColor,
    required this.selectedTextStyle,
  });

  @override
  void paint(Canvas canvas, Size size) {
    final Offset center = Offset(size.width / 2, size.height / 2);
    final double thumbX = center.dx + radius * math.sin(angle);
    final double thumbY = center.dy - radius * math.cos(angle);
    final Offset thumbCenter = Offset(thumbX, thumbY);

    // 1. Center Pin
    if (isCircularSelection) {
      final Paint pinPaint = Paint()
        ..color = handColor
        ..style = .fill;
      canvas.drawCircle(center, 4.0, pinPaint);
    } else {
      // Neobrutalism square pin
      final Rect pinRect = Rect.fromCenter(
        center: center,
        width: 8.0,
        height: 8.0,
      );
      final Paint fillPaint = Paint()
        ..color = handColor
        ..style = .fill;
      canvas.drawRect(pinRect, fillPaint);

      final Paint borderPaint = Paint()
        ..color = borderColor
        ..style = .stroke
        ..strokeWidth = borderWidth;
      canvas.drawRect(pinRect, borderPaint);
    }

    // 2. Hand Line (from center to thumb edge)
    final Paint handPaint = Paint()
      ..color = handColor
      ..style = .stroke
      ..strokeWidth = isCircularSelection ? 2.0 : borderWidth
      ..strokeCap = .round;
    canvas.drawLine(center, thumbCenter, handPaint);

    // 3. Thumb Selector Bubble
    const double thumbRadius = 20.0;
    if (isCircularSelection) {
      final Paint thumbPaint = Paint()
        ..color = handColor
        ..style = .fill;
      canvas.drawCircle(thumbCenter, thumbRadius, thumbPaint);
    } else {
      // Neobrutalism sharp box selector
      final Rect thumbRect = Rect.fromCenter(
        center: thumbCenter,
        width: thumbRadius * 2,
        height: thumbRadius * 2,
      );
      final Paint fillPaint = Paint()
        ..color = handColor
        ..style = .fill;
      canvas.drawRect(thumbRect, fillPaint);

      final Paint borderPaint = Paint()
        ..color = borderColor
        ..style = .stroke
        ..strokeWidth = borderWidth;
      canvas.drawRect(thumbRect, borderPaint);
    }

    // 4. Content inside Thumb (Label or Unlabelled Dot)
    if (isUnlabelledMinute) {
      final Paint dotPaint = Paint()
        ..color = selectedTextColor
        ..style = .fill;
      canvas.drawCircle(thumbCenter, 3.0, dotPaint);
    } else {
      final TextPainter textPainter = TextPainter(
        text: TextSpan(text: selectedLabel, style: selectedTextStyle),
        textDirection: .ltr,
      )..layout();

      final Offset textOffset = Offset(
        thumbCenter.dx - (textPainter.width / 2),
        thumbCenter.dy - (textPainter.height / 2),
      );
      textPainter.paint(canvas, textOffset);
    }
  }

  @override
  bool shouldRepaint(covariant _ClockHandPainter oldDelegate) {
    return angle != oldDelegate.angle ||
        radius != oldDelegate.radius ||
        handColor != oldDelegate.handColor ||
        selectedTextColor != oldDelegate.selectedTextColor ||
        selectedLabel != oldDelegate.selectedLabel ||
        isUnlabelledMinute != oldDelegate.isUnlabelledMinute ||
        isCircularSelection != oldDelegate.isCircularSelection ||
        borderWidth != oldDelegate.borderWidth ||
        borderColor != oldDelegate.borderColor ||
        selectedTextStyle != oldDelegate.selectedTextStyle;
  }
}
