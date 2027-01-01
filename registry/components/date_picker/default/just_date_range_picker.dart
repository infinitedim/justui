import 'package:flutter/widgets.dart';
import 'package:just_ui_core/just_ui_core.dart';

import '../shared/_shared_focus_indicator.dart';
import '../shared/_shared_pressable.dart';
import '_date_picker_calendar.dart';
import 'just_date_picker_style.dart';
import 'just_date_picker_variants.dart';

export 'just_date_picker_variants.dart';

/// A date range selection component supporting multi-day selection and quick presets.
class JustDateRangePicker extends StatelessWidget {
  /// Currently selected range.
  final JustDateTimeRange? value;

  /// Callback executed when a new range is selected.
  final ValueChanged<JustDateTimeRange>? onChanged;

  /// Earliest selectable date.
  final DateTime? firstDate;

  /// Latest selectable date.
  final DateTime? lastDate;

  /// Predicate function for disabling dates.
  final bool Function(DateTime)? selectableDayPredicate;

  /// List of quick preset ranges (e.g. 'Last 7 Days', 'This Month').
  final List<JustDateRangePreset>? presets;

  /// Whether to display week numbers column.
  final bool showWeekNumbers;

  /// First day of week (1=Mon, 7=Sun).
  final int firstDayOfWeek;

  /// Custom day cell builder.
  final Widget Function(BuildContext context, DateTime date, bool isSelected)?
  dayBuilder;

  /// Custom header builder.
  final Widget Function(
    BuildContext context,
    DateTime activeDate,
    JustCalendarView view,
    VoidCallback toggleView,
    VoidCallback onPrev,
    VoidCallback onNext,
  )?
  headerBuilder;

  /// Custom locale names provider.
  final JustDatePickerLocale locale;

  /// Per-instance style overrides.
  final JustDatePickerStyle? style;

  /// Whether to enable haptic feedback on selection.
  final bool? enableHaptic;

  /// Creates a [JustDateRangePicker] component.
  const JustDateRangePicker({
    super.key,
    this.value,
    this.onChanged,
    this.firstDate,
    this.lastDate,
    this.selectableDayPredicate,
    this.presets,
    this.showWeekNumbers = false,
    this.firstDayOfWeek = 7,
    this.dayBuilder,
    this.headerBuilder,
    this.locale = const JustDatePickerLocale(),
    this.style,
    this.enableHaptic,
  });

  /// Default list of common range presets.
  static List<JustDateRangePreset> defaultPresets() {
    final DateTime now = .now();
    final DateTime today = DateTime(now.year, now.month, now.day);

    return <JustDateRangePreset>[
      JustDateRangePreset(
        label: 'Today',
        resolve: () => JustDateTimeRange(start: today, end: today),
      ),
      JustDateRangePreset(
        label: 'Last 7 Days',
        resolve: () => JustDateTimeRange(
          start: DateTime(today.year, today.month, today.day - 6),
          end: today,
        ),
      ),
      JustDateRangePreset(
        label: 'Last 30 Days',
        resolve: () => JustDateTimeRange(
          start: DateTime(today.year, today.month, today.day - 29),
          end: today,
        ),
      ),
      JustDateRangePreset(
        label: 'This Month',
        resolve: () {
          final DateTime start = DateTime(today.year, today.month, 1);
          final DateTime end = DateTime(today.year, today.month + 1, 0);
          return JustDateTimeRange(start: start, end: end);
        },
      ),
      JustDateRangePreset(
        label: 'This Year',
        resolve: () {
          final DateTime start = DateTime(today.year, 1, 1);
          final DateTime end = DateTime(today.year, 12, 31);
          return JustDateTimeRange(start: start, end: end);
        },
      ),
    ];
  }

  @override
  Widget build(BuildContext context) {
    final JustColorScheme colors = context.justColors;
    final JustTypographyScheme typo = context.justTypo;
    final JustSpacingScheme spacing = context.justSpacing;
    final JustRadiusScheme radius = context.justRadius;
    final JustPresetTokens presetTokens = context.justPresetTokens;

    final DatePickerCalendar calendar = DatePickerCalendar(
      selectedRange: value,
      onRangeSelected: onChanged,
      firstDate: firstDate,
      lastDate: lastDate,
      selectableDayPredicate: selectableDayPredicate,
      showWeekNumbers: showWeekNumbers,
      firstDayOfWeek: firstDayOfWeek,
      dayBuilder: dayBuilder,
      headerBuilder: headerBuilder,
      locale: locale,
      style: style,
      enableHaptic: enableHaptic,
    );

    if (presets == null || presets!.isEmpty) {
      return calendar;
    }

    final double presetWidth = MediaQuery.textScalerOf(context)
        .scale(140.0)
        .clamp(140.0, 220.0);
    final BorderRadius presetButtonRadius = .all(radius.sm);

    return LayoutBuilder(
      builder: (BuildContext context, BoxConstraints constraints) {
        final bool isMobile =
            constraints.maxWidth < (presetWidth + 340.0 + spacing.sm);

        final Container presetsColumn = Container(
          padding: .all(spacing.sm),
          decoration: BoxDecoration(
            color: colors.raised,
            borderRadius: presetTokens.resolveBorderRadius(radius),
            border: .all(
              color: presetTokens.resolveContainerBorderColor(colors),
              width: presetTokens.containerBorderWidth,
            ),
          ),
          child: Column(
            mainAxisSize: .min,
            crossAxisAlignment: .start,
            children: presets!
                .map(
                  (JustDateRangePreset preset) => Padding(
                    padding: .only(bottom: spacing.xs),
                    child: Semantics(
                      button: true,
                      label: preset.label,
                      excludeSemantics: true,
                      child: JustPressable(
                        onTap: () {
                          final JustDateTimeRange range = preset.resolve();
                          onChanged?.call(range);
                        },
                        builder:
                            (BuildContext context, JustInteractionState state) {
                              return FocusIndicator(
                                isFocused: state.isFocusVisible,
                                borderRadius: presetButtonRadius,
                                child: Container(
                                  width: .infinity,
                                  padding: .symmetric(
                                    horizontal: spacing.sm,
                                    vertical: spacing.xs,
                                  ),
                                  decoration: BoxDecoration(
                                    color: state.isHovered
                                        ? colors.hoverFill
                                        : const Color(0x00000000),
                                    borderRadius: presetButtonRadius,
                                  ),
                                  child: Text(
                                    preset.label,
                                    style: typo.bodySm.copyWith(
                                      color: colors.textPrimary,
                                      fontWeight: .w500,
                                    ),
                                  ),
                                ),
                              );
                            },
                      ),
                    ),
                  ),
                )
                .toList(),
          ),
        );

        if (isMobile) {
          return Column(
            mainAxisSize: .min,
            children: <Widget>[
              presetsColumn,
              SizedBox(height: spacing.sm),
              calendar,
            ],
          );
        }

        return Row(
          mainAxisSize: .min,
          crossAxisAlignment: .start,
          children: <Widget>[
            SizedBox(width: presetWidth, child: presetsColumn),
            SizedBox(width: spacing.sm),
            Flexible(child: calendar),
          ],
        );
      },
    );
  }
}
