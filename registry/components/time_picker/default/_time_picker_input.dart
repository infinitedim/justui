import 'package:flutter/services.dart' show HapticFeedback;
import 'package:flutter/widgets.dart';
import 'package:just_ui_core/just_ui_core.dart';

import '../input/just_input.dart';
import '../shared/_shared_focus_indicator.dart';
import '../shared/_shared_pressable.dart';
import 'just_time_picker_style.dart';
import 'just_time_picker_theme.dart';
import 'just_time_picker_variants.dart';

/// Direct numeric text input fallback mode for [JustTimePicker].
///
/// Provides a WCAG-compliant keyboard-first interface consisting of two
/// [JustInput.number] fields for hour and minute with stepper controls,
/// automatic focus traversal, input sanitization, and an AM/PM segmented toggle.
class TimePickerInput extends StatefulWidget {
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

  /// Locale strings for labels and tooltips.
  final JustTimePickerLocale locale;

  /// Per-instance style overrides.
  final JustTimePickerStyle? style;

  /// Whether to autofocus the hour input field.
  final bool autofocus;

  /// Whether haptic feedback is enabled.
  final bool? enableHaptic;

  /// Creates a [TimePickerInput] widget.
  const TimePickerInput({
    super.key,
    this.selectedTime,
    this.onChanged,
    this.firstTime,
    this.lastTime,
    this.selectableTimePredicate,
    this.timeFormat = .twelveHour,
    this.minuteInterval = 1,
    this.locale = const JustTimePickerLocale(),
    this.style,
    this.autofocus = false,
    this.enableHaptic,
  });

  @override
  State<TimePickerInput> createState() => _TimePickerInputState();
}

class _TimePickerInputState extends State<TimePickerInput> {
  late TextEditingController _hourController;
  late TextEditingController _minuteController;
  late FocusNode _hourFocusNode;
  late FocusNode _minuteFocusNode;

  late JustTimeOfDay _currentTime;
  bool _isInternalUpdate = false;
  bool? _themeEnableHaptic;
  bool _presetHapticDefault = false;
  bool _resolvedEnableHaptic = false;

  @override
  void initState() {
    super.initState();
    _currentTime =
        widget.selectedTime ?? const JustTimeOfDay(hour: 12, minute: 0);

    _hourController = TextEditingController(text: _formatHour(_currentTime));
    _minuteController = TextEditingController(
      text: _formatMinute(_currentTime),
    );

    _hourFocusNode = FocusNode();
    _minuteFocusNode = FocusNode();

    _hourFocusNode.addListener(_onHourFocusChange);
    _minuteFocusNode.addListener(_onMinuteFocusChange);
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _themeEnableHaptic = context
        .justThemeExtension<JustTimePickerTheme>()
        ?.enableHaptic;
    _presetHapticDefault = context.justPresetTokens.selectionHapticDefault;
    _resolvedEnableHaptic =
        widget.enableHaptic ?? _themeEnableHaptic ?? _presetHapticDefault;
  }

  @override
  void didUpdateWidget(covariant TimePickerInput oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.enableHaptic != oldWidget.enableHaptic) {
      _resolvedEnableHaptic =
          widget.enableHaptic ?? _themeEnableHaptic ?? _presetHapticDefault;
    }
    if (widget.selectedTime != oldWidget.selectedTime &&
        widget.selectedTime != null &&
        !_isInternalUpdate) {
      _currentTime = widget.selectedTime!;
      _updateControllers();
    } else if (widget.timeFormat != oldWidget.timeFormat) {
      _updateControllers();
    }
  }

  @override
  void dispose() {
    _hourFocusNode.removeListener(_onHourFocusChange);
    _minuteFocusNode.removeListener(_onMinuteFocusChange);
    _hourFocusNode.dispose();
    _minuteFocusNode.dispose();
    _hourController.dispose();
    _minuteController.dispose();
    super.dispose();
  }

  String _formatHour(JustTimeOfDay time) {
    if (widget.timeFormat == .twentyFourHour) {
      return time.hour.toString().padLeft(2, '0');
    } else {
      final int h12 = time.hourOfPeriod == 0 ? 12 : time.hourOfPeriod;
      return h12.toString().padLeft(2, '0');
    }
  }

  String _formatMinute(JustTimeOfDay time) {
    return time.minute.toString().padLeft(2, '0');
  }

  void _updateControllers() {
    final String hourText = _formatHour(_currentTime);
    if (_hourController.text != hourText) {
      _hourController.text = hourText;
    }
    final String minuteText = _formatMinute(_currentTime);
    if (_minuteController.text != minuteText) {
      _minuteController.text = minuteText;
    }
  }

  void _onHourFocusChange() {
    if (!_hourFocusNode.hasFocus) {
      _commitHourText();
    }
  }

  void _onMinuteFocusChange() {
    if (!_minuteFocusNode.hasFocus) {
      _commitMinuteText();
    }
  }

  void _commitHourText() {
    final int? parsed = int.tryParse(_hourController.text);
    int validHour;

    if (widget.timeFormat == .twentyFourHour) {
      if (parsed == null) {
        validHour = _currentTime.hour;
      } else {
        validHour = parsed.clamp(0, 23);
      }
      _applyTimeChange(_currentTime.replacing(hour: validHour));
    } else {
      if (parsed == null) {
        validHour = _currentTime.hourOfPeriod == 0
            ? 12
            : _currentTime.hourOfPeriod;
      } else {
        validHour = parsed.clamp(1, 12);
      }
      _applyTimeChange(_currentTime.withHour12(validHour, _currentTime.period));
    }
    _hourController.text = _formatHour(_currentTime);
  }

  void _commitMinuteText() {
    final int? parsed = int.tryParse(_minuteController.text);
    int validMinute;

    if (parsed == null) {
      validMinute = _currentTime.minute;
    } else {
      validMinute = parsed.clamp(0, 59);
      if (widget.minuteInterval > 1) {
        final int snapped =
            ((validMinute / widget.minuteInterval).round() *
                widget.minuteInterval) %
            60;
        validMinute = snapped;
      }
    }

    _applyTimeChange(_currentTime.replacing(minute: validMinute));
    _minuteController.text = _formatMinute(_currentTime);
  }

  void _onHourChanged(String text) {
    String digits = text.replaceAll(RegExp(r'[^0-9]'), '');
    if (digits.length > 2) {
      digits = digits.substring(digits.length - 2);
      _hourController.value = TextEditingValue(
        text: digits,
        selection: TextSelection.collapsed(offset: digits.length),
      );
    }

    final int? val = int.tryParse(digits);
    if (val != null) {
      if (widget.timeFormat == .twentyFourHour) {
        if (val >= 0 && val <= 23) {
          _applyTimeChange(_currentTime.replacing(hour: val));
        }
      } else {
        if (val >= 1 && val <= 12) {
          _applyTimeChange(_currentTime.withHour12(val, _currentTime.period));
        }
      }

      // Auto-advance focus to minute after 2 digits are entered
      if (digits.length == 2) {
        _minuteFocusNode.requestFocus();
      }
    }
  }

  void _onMinuteChanged(String text) {
    String digits = text.replaceAll(RegExp(r'[^0-9]'), '');
    if (digits.length > 2) {
      digits = digits.substring(digits.length - 2);
      _minuteController.value = TextEditingValue(
        text: digits,
        selection: TextSelection.collapsed(offset: digits.length),
      );
    }

    final int? val = int.tryParse(digits);
    if (val != null && val >= 0 && val <= 59) {
      _applyTimeChange(_currentTime.replacing(minute: val));
    }
  }

  void _applyTimeChange(JustTimeOfDay newTime) {
    JustTimeOfDay validTime = newTime;

    if (!validTime.isWithin(widget.firstTime, widget.lastTime)) {
      validTime = validTime.clampTo(widget.firstTime, widget.lastTime);
    }

    if (widget.selectableTimePredicate != null &&
        !widget.selectableTimePredicate!(validTime)) {
      return;
    }

    if (validTime != _currentTime) {
      _isInternalUpdate = true;
      setState(() {
        _currentTime = validTime;
      });
      _triggerHaptic();
      widget.onChanged?.call(validTime);
      _isInternalUpdate = false;
    }
  }

  void _setPeriod(JustDayPeriod period) {
    if (_currentTime.period == period) return;

    final int hour12 = _currentTime.hourOfPeriod == 0
        ? 12
        : _currentTime.hourOfPeriod;
    final JustTimeOfDay newTime = _currentTime.withHour12(hour12, period);
    _applyTimeChange(newTime);
  }

  void _triggerHaptic() {
    if (_resolvedEnableHaptic) {
      HapticFeedback.selectionClick();
    }
  }

  @override
  Widget build(BuildContext context) {
    final JustColorScheme colors = context.justColors;
    final JustSpacingScheme spacing = context.justSpacing;
    final JustTypographyScheme typo = context.justTypo;
    final double textScale = MediaQuery.textScalerOf(context).scale(1.0);
    final EdgeInsets resolvedPadding =
        widget.style?.padding ?? .all(spacing.md);

    return Center(
      child: Padding(
        padding: resolvedPadding,
        child: LayoutBuilder(
          builder: (BuildContext context, BoxConstraints constraints) {
            final double maxFieldWidth = constraints.maxWidth.isFinite
                ? ((constraints.maxWidth - spacing.xs * 2 - 20.0) / 2).clamp(
                    112.0,
                    160.0,
                  )
                : 160.0;
            final double fieldWidth = (116.0 * textScale).clamp(
              112.0,
              maxFieldWidth,
            );

            return Wrap(
              alignment: .center,
              crossAxisAlignment: .center,
              spacing: spacing.sm,
              runSpacing: spacing.sm,
              children: <Widget>[
                Wrap(
                  alignment: .center,
                  crossAxisAlignment: .center,
                  spacing: spacing.xs,
                  runSpacing: spacing.sm,
                  children: <Widget>[
                    SizedBox(
                      width: fieldWidth,
                      child: Column(
                        mainAxisSize: .min,
                        crossAxisAlignment: .center,
                        children: <Widget>[
                          Semantics(
                            label: widget.locale.hourLabel,
                            child: JustInput.number(
                              controller: _hourController,
                              focusNode: _hourFocusNode,
                              autofocus: widget.autofocus,
                              textInputAction: .next,
                              onChanged: _onHourChanged,
                              onSubmitted: (_) =>
                                  _minuteFocusNode.requestFocus(),
                            ),
                          ),
                          SizedBox(height: spacing.xxs),
                          Text(
                            widget.locale.hourLabel,
                            style: typo.caption.copyWith(
                              color: colors.textSecondary,
                            ),
                          ),
                        ],
                      ),
                    ),
                    Padding(
                      padding: .only(
                        left: spacing.xs,
                        right: spacing.xs,
                        bottom: spacing.lg,
                      ),
                      child: Text(
                        ':',
                        style: typo.headingLg.copyWith(
                          fontWeight: .w700,
                          color: colors.textPrimary,
                        ),
                      ),
                    ),
                    SizedBox(
                      width: fieldWidth,
                      child: Column(
                        mainAxisSize: .min,
                        crossAxisAlignment: .center,
                        children: <Widget>[
                          Semantics(
                            label: widget.locale.minuteLabel,
                            child: JustInput.number(
                              controller: _minuteController,
                              focusNode: _minuteFocusNode,
                              textInputAction: .done,
                              onChanged: _onMinuteChanged,
                              onSubmitted: (_) {
                                _commitMinuteText();
                                _minuteFocusNode.unfocus();
                              },
                            ),
                          ),
                          SizedBox(height: spacing.xxs),
                          Text(
                            widget.locale.minuteLabel,
                            style: typo.caption.copyWith(
                              color: colors.textSecondary,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
                if (widget.timeFormat == .twelveHour)
                  Padding(
                    padding: .only(bottom: spacing.lg),
                    child: _buildPeriodToggle(context),
                  ),
              ],
            );
          },
        ),
      ),
    );
  }

  Widget _buildPeriodToggle(BuildContext context) {
    final JustColorScheme colors = context.justColors;
    final JustRadiusScheme radius = context.justRadius;
    final JustTypographyScheme typo = context.justTypo;
    final JustPresetTokens presetTokens = context.justPresetTokens;
    final JustMotionProfile motion = context.justAnimations.resolve(context);
    final JustTimePickerTheme? themeExtension = context
        .justThemeExtension<JustTimePickerTheme>();

    final Color activeBg =
        widget.style?.periodActiveColor ??
        themeExtension?.inlineStyle?.periodActiveColor ??
        colors.inverse;
    final Color activeFg =
        widget.style?.selectedTextColor ??
        themeExtension?.inlineStyle?.selectedTextColor ??
        colors.onInverse;
    final Color inactiveBg = colors.sunken;
    final Color inactiveFg =
        widget.style?.dialTextColor ??
        themeExtension?.inlineStyle?.dialTextColor ??
        colors.textSecondary;
    final Color borderColor =
        widget.style?.borderColor ??
        themeExtension?.inlineStyle?.borderColor ??
        presetTokens.resolveControlBorderColor(colors);
    final Duration toggleDuration = motion.fast;

    final BorderRadius resolvedRadius = presetTokens.resolveBorderRadius(
      radius,
    );

    return Container(
      decoration: BoxDecoration(
        color: inactiveBg,
        borderRadius: resolvedRadius,
        border: .all(
          color: borderColor,
          width: presetTokens.containerBorderWidth,
        ),
      ),
      child: Column(
        mainAxisSize: .min,
        children: <Widget>[
          for (final JustDayPeriod period in JustDayPeriod.values)
            _buildPeriodOption(
              period: period,
              label: period == .am
                  ? widget.locale.amLabel
                  : widget.locale.pmLabel,
              activeFill: activeBg,
              hoverFill: colors.hoverFill,
              labelStyle: typo.bodySm.copyWith(
                color: period == _currentTime.period ? activeFg : inactiveFg,
                fontWeight: period == _currentTime.period ? .w700 : .w500,
              ),
              borderRadius: resolvedRadius,
              duration: toggleDuration,
              curve: motion.defaultCurve,
            ),
        ],
      ),
    );
  }

  Widget _buildPeriodOption({
    required JustDayPeriod period,
    required String label,
    required Color activeFill,
    required Color hoverFill,
    required TextStyle labelStyle,
    required BorderRadius borderRadius,
    required Duration duration,
    required Curve curve,
  }) {
    final bool selected = period == _currentTime.period;
    return Semantics(
      button: true,
      label: label,
      selected: selected,
      excludeSemantics: true,
      child: JustPressable(
        onTap: () => _setPeriod(period),
        builder: (BuildContext context, JustInteractionState state) {
          return FocusIndicator(
            isFocused: state.isFocusVisible,
            borderRadius: borderRadius,
            child: AnimatedContainer(
              duration: duration,
              curve: curve,
              padding: const .symmetric(horizontal: 10.0, vertical: 6.0),
              decoration: BoxDecoration(
                color: selected
                    ? activeFill
                    : (state.isHovered ? hoverFill : null),
                borderRadius: borderRadius,
              ),
              child: Text(label, style: labelStyle),
            ),
          );
        },
      ),
    );
  }
}
