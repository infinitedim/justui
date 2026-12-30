import 'dart:async';

import 'package:flutter/rendering.dart' show SemanticsService, TextDirection;
import 'package:flutter/services.dart'
    show
        HapticFeedback,
        KeyDownEvent,
        KeyEvent,
        KeyRepeatEvent,
        LogicalKeyboardKey;
import 'package:flutter/widgets.dart';
import 'package:just_ui_core/just_ui_core.dart';

import '../shared/_shared_focus_indicator.dart';
import 'just_time_picker_style.dart';
import 'just_time_picker_theme.dart';
import 'just_time_picker_variants.dart';

/// A 3-column scrollable wheel time picker using [ListWheelScrollView].
///
/// Columns present hours, minutes, and (in 12-hour mode) an AM/PM period
/// selector with magnetic snapping via [FixedExtentScrollPhysics].
/// Features an overlay selection lens, WCAG 2.5.5 touch targets (minimum 44dp),
/// keyboard navigation support, and full semantic accessibility.
class TimePickerSpinner extends StatefulWidget {
  /// The currently selected time value.
  final JustTimeOfDay? value;

  /// Callback fired when the selected time changes.
  final ValueChanged<JustTimeOfDay>? onChanged;

  /// Earliest selectable time (inclusive).
  final JustTimeOfDay? firstTime;

  /// Latest selectable time (inclusive).
  final JustTimeOfDay? lastTime;

  /// Predicate to selectively disable specific times.
  final bool Function(JustTimeOfDay)? selectableTimePredicate;

  /// Time format: 12-hour (with AM/PM column) or 24-hour.
  final JustTimeFormat timeFormat;

  /// Minute selection interval (e.g. 1, 5, 10, 15, 30). Must divide 60 evenly.
  final int minuteInterval;

  /// Initial active segment when focused.
  final JustTimePickerSegment initialSegment;

  /// Locale strings for labels, headers, and tooltips.
  final JustTimePickerLocale locale;

  /// Per-instance style overrides.
  final JustTimePickerStyle? style;

  /// Whether haptic feedback is triggered on value changes.
  /// When null, defaults to theme extension or preset token configuration.
  final bool? enableHaptic;

  /// Whether to render the outer card container around the spinner.
  final bool showContainer;

  /// Creates a [TimePickerSpinner] widget.
  const TimePickerSpinner({
    super.key,
    this.value,
    this.onChanged,
    this.firstTime,
    this.lastTime,
    this.selectableTimePredicate,
    this.timeFormat = .twelveHour,
    this.minuteInterval = 1,
    this.initialSegment = .hour,
    this.locale = const JustTimePickerLocale(),
    this.style,
    this.enableHaptic,
    this.showContainer = true,
  }) : assert(60 % minuteInterval == 0, 'minuteInterval must evenly divide 60');

  /// Whether the picker is operating in 24-hour format.
  bool get is24Hour => timeFormat == .twentyFourHour;

  @override
  State<TimePickerSpinner> createState() => _TimePickerSpinnerState();
}

class _TimePickerSpinnerState extends State<TimePickerSpinner> {
  late FixedExtentScrollController _hourController;
  late FixedExtentScrollController _minuteController;
  late FixedExtentScrollController _periodController;

  late JustTimeOfDay _currentTime;
  late JustTimePickerSegment _focusedSegment;
  final FocusNode _focusNode = FocusNode();
  bool _isFocusVisible = false;

  bool _isProgrammaticUpdate = false;
  int _lastHapticHour = -1;
  int _lastHapticMinute = -1;
  int _lastHapticPeriod = -1;
  Timer? _announceTimer;
  JustMotionProfile _motion = .standard;
  bool? _themeEnableHaptic;
  bool _presetHapticDefault = false;
  bool _resolvedEnableHaptic = false;
  TextDirection _textDirection = .ltr;

  @override
  void initState() {
    super.initState();
    final JustTimeOfDay rawTime =
        widget.value ?? const JustTimeOfDay(hour: 12, minute: 0);
    _currentTime = _clampAndSnapTime(rawTime);
    _focusedSegment = widget.initialSegment;

    final int initialHourIndex = _calculateHourIndex(_currentTime);
    final int initialMinuteIndex = _calculateMinuteIndex(_currentTime);
    final int initialPeriodIndex = _calculatePeriodIndex(_currentTime);

    _hourController = FixedExtentScrollController(
      initialItem: initialHourIndex,
    );
    _minuteController = FixedExtentScrollController(
      initialItem: initialMinuteIndex,
    );
    _periodController = FixedExtentScrollController(
      initialItem: initialPeriodIndex,
    );

    _lastHapticHour = initialHourIndex;
    _lastHapticMinute = initialMinuteIndex;
    _lastHapticPeriod = initialPeriodIndex;

    _focusNode.addListener(_onFocusChanged);
    FocusManager.instance.addHighlightModeListener(_onHighlightModeChanged);
  }

  void _onFocusChanged() {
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
  void didUpdateWidget(covariant TimePickerSpinner oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.enableHaptic != oldWidget.enableHaptic) {
      _resolvedEnableHaptic =
          widget.enableHaptic ?? _themeEnableHaptic ?? _presetHapticDefault;
    }

    final bool formatChanged = widget.timeFormat != oldWidget.timeFormat;
    final bool intervalChanged =
        widget.minuteInterval != oldWidget.minuteInterval;
    if (formatChanged || intervalChanged) {
      if (widget.is24Hour && _focusedSegment == .period) {
        _focusedSegment = .hour;
      }
      final JustTimeOfDay clamped = _clampAndSnapTime(
        widget.value ?? _currentTime,
      );
      _currentTime = clamped;
      _lastHapticHour = _calculateHourIndex(clamped);
      _lastHapticMinute = _calculateMinuteIndex(clamped);
      _lastHapticPeriod = _calculatePeriodIndex(clamped);
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) {
          _syncControllers(_currentTime);
        }
      });
    } else if (widget.value != null &&
        widget.value != _currentTime &&
        !_isProgrammaticUpdate) {
      final JustTimeOfDay clamped = _clampAndSnapTime(widget.value!);
      _currentTime = clamped;
      _syncControllers(clamped);
    }
  }

  @override
  void dispose() {
    _announceTimer?.cancel();
    FocusManager.instance.removeHighlightModeListener(_onHighlightModeChanged);
    _focusNode.removeListener(_onFocusChanged);
    _focusNode.dispose();
    _hourController.dispose();
    _minuteController.dispose();
    _periodController.dispose();
    super.dispose();
  }

  int _calculateHourIndex(JustTimeOfDay time) {
    if (widget.is24Hour) {
      return time.hour;
    }
    final int hourOfPeriod = time.hourOfPeriod == 0 ? 12 : time.hourOfPeriod;
    return hourOfPeriod - 1;
  }

  int _calculateMinuteIndex(JustTimeOfDay time) {
    return time.minute ~/ widget.minuteInterval;
  }

  int _calculatePeriodIndex(JustTimeOfDay time) {
    return time.period == .am ? 0 : 1;
  }

  JustTimeOfDay _clampAndSnapTime(JustTimeOfDay time) {
    JustTimeOfDay result = time.snapMinute(widget.minuteInterval);
    if (widget.firstTime != null &&
        result.totalMinutes < widget.firstTime!.totalMinutes) {
      result = widget.firstTime!.snapMinute(widget.minuteInterval);
    }
    if (widget.lastTime != null &&
        result.totalMinutes > widget.lastTime!.totalMinutes) {
      result = widget.lastTime!.snapMinute(widget.minuteInterval);
    }
    return result;
  }

  void _syncControllers(JustTimeOfDay time) {
    _isProgrammaticUpdate = true;
    try {
      final int targetHourIndex = _calculateHourIndex(time);
      final int hourCount = widget.is24Hour ? 24 : 12;
      if (_hourController.hasClients) {
        final int current = _hourController.selectedItem;
        final int currentNorm = ((current % hourCount) + hourCount) % hourCount;
        final int diff = targetHourIndex - currentNorm;
        _hourController.jumpToItem(current + diff);
      }

      final int targetMinuteIndex = _calculateMinuteIndex(time);
      final int minuteCount = 60 ~/ widget.minuteInterval;
      if (_minuteController.hasClients) {
        final int current = _minuteController.selectedItem;
        final int currentNorm =
            ((current % minuteCount) + minuteCount) % minuteCount;
        final int diff = targetMinuteIndex - currentNorm;
        _minuteController.jumpToItem(current + diff);
      }

      if (!widget.is24Hour && _periodController.hasClients) {
        final int targetPeriod = _calculatePeriodIndex(time);
        _periodController.jumpToItem(targetPeriod);
      }
    } finally {
      _isProgrammaticUpdate = false;
    }
  }

  void _onHourChanged(int rawIndex) {
    if (_isProgrammaticUpdate) return;
    final int hourCount = widget.is24Hour ? 24 : 12;
    final int normIndex = ((rawIndex % hourCount) + hourCount) % hourCount;

    int newHour24;
    if (widget.is24Hour) {
      newHour24 = normIndex;
    } else {
      final int hour12 = normIndex + 1;
      final bool isAm = _currentTime.period == .am;
      newHour24 = isAm
          ? (hour12 == 12 ? 0 : hour12)
          : (hour12 == 12 ? 12 : hour12 + 12);
    }

    final JustTimeOfDay newTime = JustTimeOfDay(
      hour: newHour24,
      minute: _currentTime.minute,
    );
    if (_updateTime(newTime) && normIndex != _lastHapticHour) {
      _lastHapticHour = normIndex;
      _triggerHaptic();
    }
  }

  void _onMinuteChanged(int rawIndex) {
    if (_isProgrammaticUpdate) return;
    final int minuteCount = 60 ~/ widget.minuteInterval;
    final int normIndex =
        ((rawIndex % minuteCount) + minuteCount) % minuteCount;
    final int newMinute = normIndex * widget.minuteInterval;

    final JustTimeOfDay newTime = JustTimeOfDay(
      hour: _currentTime.hour,
      minute: newMinute,
    );
    if (_updateTime(newTime) && normIndex != _lastHapticMinute) {
      _lastHapticMinute = normIndex;
      _triggerHaptic();
    }
  }

  void _onPeriodChanged(int rawIndex) {
    if (_isProgrammaticUpdate) return;
    final int periodIndex = rawIndex.clamp(0, 1);
    final bool isAm = periodIndex == 0;

    final int hour12 = _currentTime.hourOfPeriod == 0
        ? 12
        : _currentTime.hourOfPeriod;
    final int newHour24 = isAm
        ? (hour12 == 12 ? 0 : hour12)
        : (hour12 == 12 ? 12 : hour12 + 12);

    final JustTimeOfDay newTime = JustTimeOfDay(
      hour: newHour24,
      minute: _currentTime.minute,
    );
    if (_updateTime(newTime) && periodIndex != _lastHapticPeriod) {
      _lastHapticPeriod = periodIndex;
      _triggerHaptic();
    }
  }

  bool _updateTime(JustTimeOfDay newTime) {
    if (!_isTimeAllowed(newTime)) {
      _syncControllers(_currentTime);
      return false;
    }
    setState(() {
      _currentTime = newTime;
    });
    widget.onChanged?.call(newTime);
    _announceTimeChange(newTime);
    return true;
  }

  bool _isTimeAllowed(JustTimeOfDay time) {
    if (widget.firstTime != null &&
        time.totalMinutes < widget.firstTime!.totalMinutes) {
      return false;
    }
    if (widget.lastTime != null &&
        time.totalMinutes > widget.lastTime!.totalMinutes) {
      return false;
    }
    if (widget.selectableTimePredicate != null &&
        !widget.selectableTimePredicate!(time)) {
      return false;
    }
    return true;
  }

  bool _isHourAllowed(int hour24) {
    final int minuteInterval = widget.minuteInterval;
    for (int m = 0; m < 60; m += minuteInterval) {
      final JustTimeOfDay time = JustTimeOfDay(hour: hour24, minute: m);
      if (_isTimeAllowed(time)) return true;
    }
    return false;
  }

  bool _isMinuteAllowed(int minute) {
    final JustTimeOfDay time = JustTimeOfDay(
      hour: _currentTime.hour,
      minute: minute,
    );
    return _isTimeAllowed(time);
  }

  bool _isPeriodAllowed(JustDayPeriod period) {
    final int hour12 = _currentTime.hourOfPeriod == 0
        ? 12
        : _currentTime.hourOfPeriod;
    final int hour24 = period == .am
        ? (hour12 == 12 ? 0 : hour12)
        : (hour12 == 12 ? 12 : hour12 + 12);
    return _isHourAllowed(hour24);
  }

  void _announceTimeChange(JustTimeOfDay time) {
    _announceTimer?.cancel();
    final TextDirection textDirection = _textDirection;
    _announceTimer = Timer(const Duration(milliseconds: 300), () {
      if (!mounted) return;
      final String periodStr = time.period == .am
          ? widget.locale.amLabel
          : widget.locale.pmLabel;
      final String hourStr = widget.is24Hour
          ? time.hour.toString().padLeft(2, '0')
          : (time.hourOfPeriod == 0 ? 12 : time.hourOfPeriod).toString();
      final String minuteStr = time.minute.toString().padLeft(2, '0');
      final String message = widget.is24Hour
          ? '$hourStr:$minuteStr'
          : '$hourStr:$minuteStr $periodStr';
      SemanticsService.sendAnnouncement(
        View.of(context),
        message,
        textDirection,
      );
    });
  }

  void _triggerHaptic() {
    if (_resolvedEnableHaptic) {
      HapticFeedback.selectionClick();
    }
  }

  void _moveSegmentLeft() {
    setState(() {
      if (_focusedSegment == .period) {
        _focusedSegment = .minute;
      } else if (_focusedSegment == .minute) {
        _focusedSegment = .hour;
      }
    });
  }

  void _moveSegmentRight() {
    setState(() {
      if (_focusedSegment == .hour) {
        _focusedSegment = .minute;
      } else if (_focusedSegment == .minute && !widget.is24Hour) {
        _focusedSegment = .period;
      }
    });
  }

  JustTimeOfDay _snapBoundaryUp(JustTimeOfDay time) {
    final int interval = widget.minuteInterval;
    final int remainder = time.minute % interval;
    if (remainder == 0) return time;
    final int total = time.totalMinutes + (interval - remainder);
    if (total >= JustTimeOfDay.hoursPerDay * 60) {
      return const JustTimeOfDay(hour: 23, minute: 59);
    }
    return JustTimeOfDay(hour: total ~/ 60, minute: total % 60);
  }

  JustTimeOfDay _snapBoundaryDown(JustTimeOfDay time) {
    final int interval = widget.minuteInterval;
    final int flooredMinute = (time.minute ~/ interval) * interval;
    return JustTimeOfDay(hour: time.hour, minute: flooredMinute);
  }

  KeyEventResult _handleKeyEvent(FocusNode node, KeyEvent event) {
    if (event is! KeyDownEvent && event is! KeyRepeatEvent) return .ignored;

    final LogicalKeyboardKey key = event.logicalKey;
    final bool isRtl = _textDirection == .rtl;
    if (key == .arrowLeft) {
      isRtl ? _moveSegmentRight() : _moveSegmentLeft();
      return .handled;
    }

    if (key == .arrowRight) {
      isRtl ? _moveSegmentLeft() : _moveSegmentRight();
      return .handled;
    }

    if (key == .arrowUp) {
      switch (_focusedSegment) {
        case .hour:
          _scrollHourUp();
        case .minute:
          _scrollMinuteUp();
        case .period:
          _animatePeriodTo(0);
      }
      return .handled;
    }

    if (key == .arrowDown) {
      switch (_focusedSegment) {
        case .hour:
          _scrollHourDown();
        case .minute:
          _scrollMinuteDown();
        case .period:
          _animatePeriodTo(1);
      }
      return .handled;
    }

    if (key == .pageUp) {
      _scrollHourUp();
      return .handled;
    }

    if (key == .pageDown) {
      _scrollHourDown();
      return .handled;
    }

    if (key == .home) {
      final JustTimeOfDay target = _snapBoundaryUp(
        widget.firstTime ?? const JustTimeOfDay(hour: 0, minute: 0),
      );
      if (_updateTime(target)) {
        _syncControllers(target);
      }
      return .handled;
    }

    if (key == .end) {
      final JustTimeOfDay target = _snapBoundaryDown(
        widget.lastTime ?? const JustTimeOfDay(hour: 23, minute: 59),
      );
      if (_updateTime(target)) {
        _syncControllers(target);
      }
      return .handled;
    }

    if ((key == .enter || key == .space) && _focusedSegment == .period) {
      _togglePeriod();
      return .handled;
    }

    return .ignored;
  }

  void _scrollControllerToItem(
    FixedExtentScrollController controller,
    int targetIndex,
  ) {
    final Duration duration = _motion.normal;
    if (duration == .zero) {
      controller.jumpToItem(targetIndex);
    } else {
      controller.animateToItem(
        targetIndex,
        duration: duration,
        curve: _motion.enter,
      );
    }
  }

  void _animateWheelToItem(
    FixedExtentScrollController controller,
    int targetIndex,
    int itemCount, {
    bool isLooping = true,
  }) {
    if (!controller.hasClients) return;
    if (!isLooping) {
      _scrollControllerToItem(controller, targetIndex.clamp(0, itemCount - 1));
      return;
    }

    final int current = controller.selectedItem;
    final int currentNorm = ((current % itemCount) + itemCount) % itemCount;
    int diff = targetIndex - currentNorm;

    if (diff > itemCount / 2) {
      diff -= itemCount;
    } else if (diff < -itemCount / 2) {
      diff += itemCount;
    }

    _scrollControllerToItem(controller, current + diff);
  }

  void _scrollHourUp() {
    if (_hourController.hasClients) {
      _scrollControllerToItem(
        _hourController,
        _hourController.selectedItem - 1,
      );
    }
  }

  void _scrollHourDown() {
    if (_hourController.hasClients) {
      _scrollControllerToItem(
        _hourController,
        _hourController.selectedItem + 1,
      );
    }
  }

  void _scrollMinuteUp() {
    if (_minuteController.hasClients) {
      _scrollControllerToItem(
        _minuteController,
        _minuteController.selectedItem - 1,
      );
    }
  }

  void _scrollMinuteDown() {
    if (_minuteController.hasClients) {
      _scrollControllerToItem(
        _minuteController,
        _minuteController.selectedItem + 1,
      );
    }
  }

  void _animatePeriodTo(int index) {
    if (!widget.is24Hour && _periodController.hasClients) {
      _scrollControllerToItem(_periodController, index.clamp(0, 1));
    }
  }

  void _togglePeriod() {
    final int nextIndex = _currentTime.period == .am ? 1 : 0;
    _animatePeriodTo(nextIndex);
  }

  String _formatCurrentHour() {
    if (widget.is24Hour) {
      return _currentTime.hour.toString().padLeft(2, '0');
    }
    final int h = _currentTime.hourOfPeriod == 0
        ? 12
        : _currentTime.hourOfPeriod;
    return h.toString().padLeft(2, '0');
  }

  String _nextHourLabel() {
    if (widget.is24Hour) {
      return ((_currentTime.hour + 1) % 24).toString().padLeft(2, '0');
    }
    final int current12 = _currentTime.hourOfPeriod == 0
        ? 12
        : _currentTime.hourOfPeriod;
    final int next12 = (current12 % 12) + 1;
    return next12.toString().padLeft(2, '0');
  }

  String _prevHourLabel() {
    if (widget.is24Hour) {
      return ((_currentTime.hour + 23) % 24).toString().padLeft(2, '0');
    }
    final int current12 = _currentTime.hourOfPeriod == 0
        ? 12
        : _currentTime.hourOfPeriod;
    final int prev12 = current12 <= 1 ? 12 : current12 - 1;
    return prev12.toString().padLeft(2, '0');
  }

  String _nextMinuteLabel() {
    final int count = 60 ~/ widget.minuteInterval;
    final int currentIdx = _currentTime.minute ~/ widget.minuteInterval;
    final int nextIdx = (currentIdx + 1) % count;
    return (nextIdx * widget.minuteInterval).toString().padLeft(2, '0');
  }

  String _prevMinuteLabel() {
    final int count = 60 ~/ widget.minuteInterval;
    final int currentIdx = _currentTime.minute ~/ widget.minuteInterval;
    final int prevIdx = (currentIdx - 1 + count) % count;
    return (prevIdx * widget.minuteInterval).toString().padLeft(2, '0');
  }

  @override
  Widget build(BuildContext context) {
    final JustColorScheme colors = context.justColors;
    final JustTypographyScheme typo = context.justTypo;
    final JustSpacingScheme spacing = context.justSpacing;
    final JustRadiusScheme radius = context.justRadius;
    final JustShadowScheme shadows = context.justShadows;
    final JustPresetTokens presetTokens = context.justPresetTokens;
    final JustMotionProfile motion = context.justAnimations.resolve(context);

    final JustTimePickerTheme? themeExtension = context
        .justThemeExtension<JustTimePickerTheme>();
    final JustTimePickerStyle? style = widget.style;

    final Color bgColor =
        style?.backgroundColor ??
        themeExtension?.inlineStyle?.backgroundColor ??
        colors.raised;
    final Color borderColor =
        style?.borderColor ??
        themeExtension?.inlineStyle?.borderColor ??
        presetTokens.resolveContainerBorderColor(colors);
    final BorderRadius borderRadius =
        style?.borderRadius ??
        themeExtension?.inlineStyle?.borderRadius ??
        presetTokens.resolveBorderRadius(radius);
    final EdgeInsets padding =
        style?.padding ??
        themeExtension?.inlineStyle?.padding ??
        .symmetric(horizontal: spacing.md, vertical: spacing.sm);
    final double borderWidth = presetTokens.containerBorderWidth;
    final double rowHeight =
        style?.spinnerRowHeight ??
        themeExtension?.inlineStyle?.spinnerRowHeight ??
        presetTokens.resolveTimePickerSpinnerRowHeight();
    final double offCenterOpacity =
        style?.overAndUnderCenterOpacity ??
        themeExtension?.inlineStyle?.overAndUnderCenterOpacity ??
        0.82;
    final Duration textAnimDuration = motion.normal;
    final double spinnerHeight = rowHeight * 5;

    Widget wrapSegmentFocus(JustTimePickerSegment segment, Widget wheel) {
      if (!_isFocusVisible || _focusedSegment != segment) {
        return wheel;
      }
      return DecoratedBox(
        key: Key('spinner_segment_focus_${segment.name}'),
        position: .foreground,
        decoration: BoxDecoration(
          borderRadius: borderRadius,
          border: .all(
            color: colors.focusRing,
            width: presetTokens.focusRingWidth,
          ),
        ),
        child: wheel,
      );
    }

    final Widget wheelStack = SizedBox(
      height: spinnerHeight,
      child: Stack(
        children: <Widget>[
          // Selection Highlight Lens Overlay (IgnorePointer)
          Positioned(
            left: 0,
            right: 0,
            top: (spinnerHeight - rowHeight) / 2,
            height: rowHeight,
            child: IgnorePointer(
              child: Container(
                margin: .symmetric(horizontal: spacing.xs),
                decoration: BoxDecoration(
                  color:
                      style?.periodActiveColor ??
                      themeExtension?.inlineStyle?.periodActiveColor ??
                      colors.selection,
                  borderRadius: presetTokens.resolveBorderRadius(radius),
                  border: .all(
                    color: presetTokens.resolveControlBorderColor(colors),
                    width: presetTokens.containerBorderWidth,
                  ),
                ),
              ),
            ),
          ),
          // 3 Columns: Hour, Colon, Minute, (optional) Period
          Positioned.fill(
            child: Row(
              mainAxisAlignment: .center,
              children: <Widget>[
                Expanded(
                  child: wrapSegmentFocus(
                    .hour,
                    _buildHourWheel(
                      itemExtent: rowHeight,
                      offCenterOpacity: offCenterOpacity,
                      textAnimDuration: textAnimDuration,
                      themeExtension: themeExtension,
                      colors: colors,
                      typo: typo,
                      locale: widget.locale,
                    ),
                  ),
                ),
                _buildColonSeparator(
                  colors: colors,
                  typo: typo,
                  themeExtension: themeExtension,
                ),
                Expanded(
                  child: wrapSegmentFocus(
                    .minute,
                    _buildMinuteWheel(
                      itemExtent: rowHeight,
                      offCenterOpacity: offCenterOpacity,
                      textAnimDuration: textAnimDuration,
                      themeExtension: themeExtension,
                      colors: colors,
                      typo: typo,
                      locale: widget.locale,
                    ),
                  ),
                ),
                if (!widget.is24Hour) ...<Widget>[
                  SizedBox(width: spacing.xs),
                  Expanded(
                    child: wrapSegmentFocus(
                      .period,
                      _buildPeriodWheel(
                        itemExtent: rowHeight,
                        offCenterOpacity: offCenterOpacity,
                        textAnimDuration: textAnimDuration,
                        themeExtension: themeExtension,
                        colors: colors,
                        typo: typo,
                        locale: widget.locale,
                      ),
                    ),
                  ),
                ],
              ],
            ),
          ),
        ],
      ),
    );

    final Widget content = widget.showContainer
        ? Container(
            padding: padding,
            decoration: BoxDecoration(
              color: bgColor,
              borderRadius: borderRadius,
              border: .all(color: borderColor, width: borderWidth),
              boxShadow: presetTokens.resolveShadow(
                shadows,
                .md,
                isPressed: false,
              ),
            ),
            child: wheelStack,
          )
        : wheelStack;

    return Focus(
      focusNode: _focusNode,
      onKeyEvent: _handleKeyEvent,
      child: FocusIndicator(
        isFocused: _isFocusVisible,
        borderRadius: borderRadius,
        child: content,
      ),
    );
  }

  Widget _buildHourWheel({
    required double itemExtent,
    required double offCenterOpacity,
    required Duration textAnimDuration,
    required JustTimePickerTheme? themeExtension,
    required JustColorScheme colors,
    required JustTypographyScheme typo,
    required JustTimePickerLocale locale,
  }) {
    final int hourCount = widget.is24Hour ? 24 : 12;
    return Semantics(
      container: true,
      slider: true,
      label: locale.hourLabel,
      value: _formatCurrentHour(),
      increasedValue: _nextHourLabel(),
      decreasedValue: _prevHourLabel(),
      onIncrease: _scrollHourDown,
      onDecrease: _scrollHourUp,
      child: ExcludeSemantics(
        child: ListWheelScrollView.useDelegate(
          controller: _hourController,
          physics: const FixedExtentScrollPhysics(),
          itemExtent: itemExtent,
          diameterRatio: 2.0,
          perspective: 0.003,
          offAxisFraction: -0.15,
          magnification: 1.12,
          overAndUnderCenterOpacity: offCenterOpacity,
          squeeze: 1.0,
          onSelectedItemChanged: _onHourChanged,
          childDelegate: ListWheelChildLoopingListDelegate(
            children: .generate(hourCount, (int i) {
              final int displayHour = widget.is24Hour ? i : i + 1;
              final int hour24 = widget.is24Hour
                  ? i
                  : (_currentTime.period == .am
                        ? (displayHour == 12 ? 0 : displayHour)
                        : (displayHour == 12 ? 12 : displayHour + 12));
              final bool isSelected = widget.is24Hour
                  ? displayHour == _currentTime.hour
                  : displayHour ==
                        (_currentTime.hourOfPeriod == 0
                            ? 12
                            : _currentTime.hourOfPeriod);
              final bool isAllowed = _isHourAllowed(hour24);

              return _buildWheelItem(
                text: displayHour.toString().padLeft(2, '0'),
                isSelected: isSelected,
                isDisabled: !isAllowed,
                colors: colors,
                typo: typo,
                itemExtent: itemExtent,
                textAnimDuration: textAnimDuration,
                themeExtension: themeExtension,
                onTap: () => _animateWheelToItem(_hourController, i, hourCount),
              );
            }),
          ),
        ),
      ),
    );
  }

  Widget _buildMinuteWheel({
    required double itemExtent,
    required double offCenterOpacity,
    required Duration textAnimDuration,
    required JustTimePickerTheme? themeExtension,
    required JustColorScheme colors,
    required JustTypographyScheme typo,
    required JustTimePickerLocale locale,
  }) {
    final int minuteCount = 60 ~/ widget.minuteInterval;
    return Semantics(
      container: true,
      slider: true,
      label: locale.minuteLabel,
      value: _currentTime.minute.toString().padLeft(2, '0'),
      increasedValue: _nextMinuteLabel(),
      decreasedValue: _prevMinuteLabel(),
      onIncrease: _scrollMinuteDown,
      onDecrease: _scrollMinuteUp,
      child: ExcludeSemantics(
        child: ListWheelScrollView.useDelegate(
          controller: _minuteController,
          physics: const FixedExtentScrollPhysics(),
          itemExtent: itemExtent,
          diameterRatio: 2.0,
          perspective: 0.003,
          offAxisFraction: 0.0,
          magnification: 1.12,
          overAndUnderCenterOpacity: offCenterOpacity,
          squeeze: 1.0,
          onSelectedItemChanged: _onMinuteChanged,
          childDelegate: ListWheelChildLoopingListDelegate(
            children: .generate(minuteCount, (int i) {
              final int minute = i * widget.minuteInterval;
              final bool isSelected = _currentTime.minute == minute;
              final bool isAllowed = _isMinuteAllowed(minute);

              return _buildWheelItem(
                text: minute.toString().padLeft(2, '0'),
                isSelected: isSelected,
                isDisabled: !isAllowed,
                colors: colors,
                typo: typo,
                itemExtent: itemExtent,
                textAnimDuration: textAnimDuration,
                themeExtension: themeExtension,
                onTap: () =>
                    _animateWheelToItem(_minuteController, i, minuteCount),
              );
            }),
          ),
        ),
      ),
    );
  }

  Widget _buildPeriodWheel({
    required double itemExtent,
    required double offCenterOpacity,
    required Duration textAnimDuration,
    required JustTimePickerTheme? themeExtension,
    required JustColorScheme colors,
    required JustTypographyScheme typo,
    required JustTimePickerLocale locale,
  }) {
    final bool isAm = _currentTime.period == .am;
    return Semantics(
      container: true,
      slider: true,
      label: locale.periodLabel,
      value: isAm ? locale.amLabel : locale.pmLabel,
      increasedValue: isAm ? locale.pmLabel : locale.amLabel,
      decreasedValue: isAm ? locale.pmLabel : locale.amLabel,
      onIncrease: () => _animatePeriodTo(1),
      onDecrease: () => _animatePeriodTo(0),
      child: ExcludeSemantics(
        child: ListWheelScrollView.useDelegate(
          controller: _periodController,
          physics: const FixedExtentScrollPhysics(),
          itemExtent: itemExtent,
          diameterRatio: 2.0,
          perspective: 0.003,
          offAxisFraction: 0.15,
          magnification: 1.12,
          overAndUnderCenterOpacity: offCenterOpacity,
          squeeze: 1.0,
          onSelectedItemChanged: _onPeriodChanged,
          childDelegate: ListWheelChildListDelegate(
            children: <Widget>[
              _buildWheelItem(
                text: locale.amLabel,
                isSelected: isAm,
                isDisabled: !_isPeriodAllowed(.am),
                colors: colors,
                typo: typo,
                itemExtent: itemExtent,
                textAnimDuration: textAnimDuration,
                themeExtension: themeExtension,
                onTap: () => _animatePeriodTo(0),
              ),
              _buildWheelItem(
                text: locale.pmLabel,
                isSelected: !isAm,
                isDisabled: !_isPeriodAllowed(.pm),
                colors: colors,
                typo: typo,
                itemExtent: itemExtent,
                textAnimDuration: textAnimDuration,
                themeExtension: themeExtension,
                onTap: () => _animatePeriodTo(1),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildWheelItem({
    required String text,
    required bool isSelected,
    required bool isDisabled,
    required JustColorScheme colors,
    required JustTypographyScheme typo,
    required double itemExtent,
    required Duration textAnimDuration,
    required JustTimePickerTheme? themeExtension,
    VoidCallback? onTap,
  }) {
    final Color selectedColor =
        widget.style?.selectedTextColor ??
        themeExtension?.inlineStyle?.selectedTextColor ??
        colors.textPrimary;
    final Color unselectedColor =
        widget.style?.dialTextColor ??
        themeExtension?.inlineStyle?.dialTextColor ??
        colors.textSecondary;

    final Color color = isDisabled
        ? colors.textDisabled
        : (isSelected ? selectedColor : unselectedColor);

    return GestureDetector(
      onTap: isDisabled ? null : onTap,
      behavior: .opaque,
      child: Container(
        height: itemExtent,
        alignment: .center,
        child: AnimatedDefaultTextStyle(
          duration: textAnimDuration,
          curve: _motion.enter,
          style: typo.headingSm.copyWith(
            fontFeatures: const <FontFeature>[.tabularFigures()],
            color: color,
            fontWeight: isSelected ? .w700 : .w400,
          ),
          textAlign: .center,
          child: Text(text),
        ),
      ),
    );
  }

  Widget _buildColonSeparator({
    required JustColorScheme colors,
    required JustTypographyScheme typo,
    required JustTimePickerTheme? themeExtension,
  }) {
    return ExcludeSemantics(
      child: Padding(
        padding: const .symmetric(horizontal: 4.0),
        child: Center(
          child: Text(
            ':',
            style: typo.headingLg.copyWith(
              color:
                  widget.style?.dialTextColor ??
                  themeExtension?.inlineStyle?.dialTextColor ??
                  colors.textPrimary,
              fontWeight: .w700,
            ),
          ),
        ),
      ),
    );
  }
}
