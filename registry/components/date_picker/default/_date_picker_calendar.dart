import 'package:material_ui/material_ui.dart' show Icons;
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
import '../shared/_shared_pressable.dart';
import 'just_date_picker_style.dart';
import 'just_date_picker_theme.dart';
import 'just_date_picker_variants.dart';

/// Returns the number of days in the given month and year.
int _getDaysInMonth(int year, int month) => DateTime(year, month + 1, 0).day;

/// Returns true if [a] and [b] represent the same calendar day.
bool _isSameDay(DateTime? a, DateTime? b) =>
    a != null &&
    b != null &&
    a.year == b.year &&
    a.month == b.month &&
    a.day == b.day;

/// Internal shared calendar grid widget that powers both single date
/// selection and date range selection.
class DatePickerCalendar extends StatefulWidget {
  /// Currently selected single date (for single selection mode).
  final DateTime? selectedDate;

  /// Currently selected date range (for range selection mode).
  final JustDateTimeRange? selectedRange;

  /// Callback when a single date is selected.
  final ValueChanged<DateTime>? onDateSelected;

  /// Callback when a range of dates is selected.
  final ValueChanged<JustDateTimeRange>? onRangeSelected;

  /// Earliest selectable date.
  final DateTime? firstDate;

  /// Latest selectable date.
  final DateTime? lastDate;

  /// Predicate function to determine if a date is selectable.
  final bool Function(DateTime)? selectableDayPredicate;

  /// Initial view of the calendar (day, month, or year).
  final JustCalendarView initialView;

  /// Whether to display week numbers column.
  final bool showWeekNumbers;

  /// First day of the week (1 = Monday, 7 = Sunday).
  final int firstDayOfWeek;

  /// Custom builder for day cells.
  final Widget Function(BuildContext context, DateTime date, bool isSelected)?
  dayBuilder;

  /// Custom builder for header navigation bar.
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

  /// Whether to render the outer card container (background, border, shadow).
  final bool showContainer;

  /// Per-instance style overrides.
  final JustDatePickerStyle? style;

  /// Whether to trigger haptic feedback on selection.
  final bool? enableHaptic;

  /// Creates a [DatePickerCalendar] widget.
  const DatePickerCalendar({
    super.key,
    this.selectedDate,
    this.selectedRange,
    this.onDateSelected,
    this.onRangeSelected,
    this.firstDate,
    this.lastDate,
    this.selectableDayPredicate,
    this.initialView = .day,
    this.showWeekNumbers = false,
    this.firstDayOfWeek = 7,
    this.dayBuilder,
    this.headerBuilder,
    this.locale = const JustDatePickerLocale(),
    this.showContainer = true,
    this.style,
    this.enableHaptic,
  });

  @override
  State<DatePickerCalendar> createState() => _DatePickerCalendarState();
}

class _DatePickerCalendarState extends State<DatePickerCalendar> {
  late DateTime _activeDate;
  late JustCalendarView _currentView;
  late DateTime _focusedDate;
  late int _yearPageStart;
  final FocusNode _focusNode = FocusNode();
  bool _isGridFocusVisible = false;
  TextDirection _textDirection = .ltr;

  // Range selection intermediate state (first tap sets start)
  DateTime? _rangeStart;

  @override
  void initState() {
    super.initState();
    _activeDate =
        widget.selectedDate ?? widget.selectedRange?.start ?? DateTime.now();
    _focusedDate = _activeDate;
    _yearPageStart = _activeDate.year - 5;
    _currentView = widget.initialView;
    _focusNode.addListener(_updateGridFocusVisible);
    FocusManager.instance.addHighlightModeListener(_onHighlightModeChanged);
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _textDirection = Directionality.of(context);
  }

  @override
  void didUpdateWidget(covariant DatePickerCalendar oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.selectedDate != oldWidget.selectedDate &&
        widget.selectedDate != null) {
      _activeDate = widget.selectedDate!;
      _focusedDate = widget.selectedDate!;
      _yearPageStart = _activeDate.year - 5;
    } else if (widget.selectedRange != oldWidget.selectedRange &&
        widget.selectedRange != null) {
      _activeDate = widget.selectedRange!.start;
      _focusedDate = widget.selectedRange!.start;
      _yearPageStart = _activeDate.year - 5;
    }
  }

  @override
  void dispose() {
    FocusManager.instance.removeHighlightModeListener(_onHighlightModeChanged);
    _focusNode.removeListener(_updateGridFocusVisible);
    _focusNode.dispose();
    super.dispose();
  }

  void _onHighlightModeChanged(FocusHighlightMode mode) {
    _updateGridFocusVisible();
  }

  void _updateGridFocusVisible() {
    final bool visible =
        _focusNode.hasPrimaryFocus &&
        FocusManager.instance.highlightMode == .traditional;
    if (mounted && visible != _isGridFocusVisible) {
      setState(() {
        _isGridFocusVisible = visible;
      });
    }
  }

  bool _isDateSelectable(DateTime date) {
    if (widget.firstDate != null &&
        date.isBefore(
          DateTime(
            widget.firstDate!.year,
            widget.firstDate!.month,
            widget.firstDate!.day,
          ),
        )) {
      return false;
    }
    if (widget.lastDate != null &&
        date.isAfter(
          DateTime(
            widget.lastDate!.year,
            widget.lastDate!.month,
            widget.lastDate!.day,
            23,
            59,
            59,
          ),
        )) {
      return false;
    }
    if (widget.selectableDayPredicate != null &&
        !widget.selectableDayPredicate!(date)) {
      return false;
    }
    return true;
  }

  void _onDayTapped(DateTime date) {
    if (!_isDateSelectable(date)) return;

    final JustThemeData theme = context.readTheme();
    final bool haptic =
        widget.enableHaptic ?? theme.presetTokens.selectionHapticDefault;
    if (haptic) {
      HapticFeedback.lightImpact();
    }

    setState(() {
      _focusedDate = date;
    });

    if (widget.onRangeSelected != null) {
      if (_rangeStart == null) {
        // First tap: set range start
        setState(() {
          _rangeStart = date;
        });
      } else {
        // Second tap: set range end
        final DateTime start = _rangeStart!.isBefore(date)
            ? _rangeStart!
            : date;
        final DateTime end = _rangeStart!.isBefore(date) ? date : _rangeStart!;
        setState(() {
          _rangeStart = null;
        });
        widget.onRangeSelected!(JustDateTimeRange(start: start, end: end));
      }
    } else {
      widget.onDateSelected?.call(date);
    }
  }

  void _onPrevClicked() {
    setState(() {
      switch (_currentView) {
        case .day:
          _activeDate = DateTime(_activeDate.year, _activeDate.month - 1, 1);
          break;
        case .month:
          _activeDate = DateTime(_activeDate.year - 1, _activeDate.month, 1);
          break;
        case .year:
          _yearPageStart -= 12;
          _activeDate = DateTime(_activeDate.year - 12, _activeDate.month, 1);
          break;
      }
    });
  }

  void _onNextClicked() {
    setState(() {
      switch (_currentView) {
        case .day:
          _activeDate = DateTime(_activeDate.year, _activeDate.month + 1, 1);
          break;
        case .month:
          _activeDate = DateTime(_activeDate.year + 1, _activeDate.month, 1);
          break;
        case .year:
          _yearPageStart += 12;
          _activeDate = DateTime(_activeDate.year + 12, _activeDate.month, 1);
          break;
      }
    });
  }

  void _toggleViewHeader() {
    setState(() {
      switch (_currentView) {
        case .day:
          _currentView = .month;
          break;
        case .month:
          _yearPageStart = _activeDate.year - 5;
          _currentView = .year;
          break;
        case .year:
          _currentView = .day;
          break;
      }
    });
  }

  KeyEventResult _handleKeyEvent(FocusNode node, KeyEvent event) {
    if (event is! KeyDownEvent && event is! KeyRepeatEvent) return .ignored;

    final bool isRtl = _textDirection == .rtl;
    final int leftStep = isRtl ? 1 : -1;
    final int rightStep = isRtl ? -1 : 1;

    if (_currentView == .day) {
      return _handleDayKeyEvent(node, event.logicalKey, leftStep, rightStep);
    }
    if (_currentView == .month) {
      return _handleMonthKeyEvent(node, event.logicalKey, leftStep, rightStep);
    }
    return _handleYearKeyEvent(node, event.logicalKey, leftStep, rightStep);
  }

  KeyEventResult _handleDayKeyEvent(
    FocusNode node,
    LogicalKeyboardKey key,
    int leftStep,
    int rightStep,
  ) {
    final Map<LogicalKeyboardKey, VoidCallback> actions =
        <LogicalKeyboardKey, VoidCallback>{
          .arrowLeft: () => _moveFocusedDate(leftStep),
          .arrowRight: () => _moveFocusedDate(rightStep),
          .arrowUp: () => _moveFocusedDate(-7),
          .arrowDown: () => _moveFocusedDate(7),
          .pageUp: _onPrevClicked,
          .pageDown: _onNextClicked,
          .home: () => setState(() {
            _focusedDate = DateTime(_activeDate.year, _activeDate.month, 1);
          }),
          .end: () {
            final int daysInMonth = _getDaysInMonth(
              _activeDate.year,
              _activeDate.month,
            );
            setState(() {
              _focusedDate = DateTime(
                _activeDate.year,
                _activeDate.month,
                daysInMonth,
              );
            });
          },
          .enter: () => _onDayTapped(_focusedDate),
          .space: () => _onDayTapped(_focusedDate),
        };

    final VoidCallback? action = actions[key];
    if (action != null) {
      action();
      if (key != .enter && key != .space) {
        node.requestFocus();
      }
      return .handled;
    }
    return .ignored;
  }

  KeyEventResult _handleMonthKeyEvent(
    FocusNode node,
    LogicalKeyboardKey key,
    int leftStep,
    int rightStep,
  ) {
    final int? delta = switch (key) {
      .arrowLeft => leftStep,
      .arrowRight => rightStep,
      .arrowUp => -4,
      .arrowDown => 4,
      _ => null,
    };
    if (delta != null) {
      setState(() {
        _activeDate = DateTime(_activeDate.year, _activeDate.month + delta, 1);
      });
      node.requestFocus();
      return .handled;
    }
    if (key == .pageUp) {
      _onPrevClicked();
      return .handled;
    }
    if (key == .pageDown) {
      _onNextClicked();
      return .handled;
    }
    if (key == .home) {
      setState(() => _activeDate = DateTime(_activeDate.year, 1, 1));
      return .handled;
    }
    if (key == .end) {
      setState(() => _activeDate = DateTime(_activeDate.year, 12, 1));
      return .handled;
    }
    if (key == .enter || key == .space) {
      setState(() => _currentView = .day);
      return .handled;
    }
    return .ignored;
  }

  KeyEventResult _handleYearKeyEvent(
    FocusNode node,
    LogicalKeyboardKey key,
    int leftStep,
    int rightStep,
  ) {
    final int? delta = switch (key) {
      .arrowLeft => leftStep,
      .arrowRight => rightStep,
      .arrowUp => -4,
      .arrowDown => 4,
      _ => null,
    };
    if (delta != null) {
      setState(() {
        final int nextYear = _activeDate.year + delta;
        _activeDate = DateTime(nextYear, _activeDate.month, 1);
        if (nextYear < _yearPageStart) {
          _yearPageStart -= 12;
        } else if (nextYear >= _yearPageStart + 12) {
          _yearPageStart += 12;
        }
      });
      node.requestFocus();
      return .handled;
    }
    if (key == .pageUp) {
      _onPrevClicked();
      return .handled;
    }
    if (key == .pageDown) {
      _onNextClicked();
      return .handled;
    }
    if (key == .home) {
      setState(
        () => _activeDate = DateTime(_yearPageStart, _activeDate.month, 1),
      );
      return .handled;
    }
    if (key == .end) {
      setState(
        () => _activeDate = DateTime(_yearPageStart + 11, _activeDate.month, 1),
      );
      return .handled;
    }
    if (key == .enter || key == .space) {
      setState(() => _currentView = .month);
      return .handled;
    }
    return .ignored;
  }

  void _moveFocusedDate(int dayDelta) {
    final DateTime next = DateTime(
      _focusedDate.year,
      _focusedDate.month,
      _focusedDate.day + dayDelta,
    );
    if (_isDateSelectable(next)) {
      setState(() {
        _focusedDate = next;
        if (next.month != _activeDate.month || next.year != _activeDate.year) {
          _activeDate = DateTime(next.year, next.month, 1);
        }
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final JustColorScheme colors = context.justColors;
    final JustTypographyScheme typo = context.justTypo;
    final JustSpacingScheme spacing = context.justSpacing;
    final JustRadiusScheme radius = context.justRadius;
    final JustShadowScheme shadows = context.justShadows;
    final JustMotionProfile animations = context.justMotion;
    final JustPresetTokens presetTokens = context.justPresetTokens;
    final double textScale = MediaQuery.textScalerOf(context).scale(1.0);

    // Theme & Style overrides
    final JustDatePickerTheme? themeExtension = context
        .justThemeExtension<JustDatePickerTheme>();
    final JustDatePickerStyle? style = widget.style;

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
        .all(spacing.md);
    final double borderWidth = presetTokens.containerBorderWidth;

    return Container(
      constraints: const BoxConstraints(maxWidth: 340.0),
      padding: widget.showContainer ? padding : .zero,
      decoration: widget.showContainer
          ? BoxDecoration(
              color: bgColor,
              borderRadius: borderRadius,
              border: .all(color: borderColor, width: borderWidth),
              boxShadow: presetTokens.resolveShadow(
                shadows,
                .md,
                isPressed: false,
              ),
            )
          : null,
      child: Column(
        mainAxisSize: .min,
        children: <Widget>[
          // Navigation Header
          widget.headerBuilder != null
              ? widget.headerBuilder!(
                  context,
                  _activeDate,
                  _currentView,
                  _toggleViewHeader,
                  _onPrevClicked,
                  _onNextClicked,
                )
              : _buildHeader(colors, typo, spacing),
          SizedBox(height: spacing.sm),
          // View Content (Day / Month / Year) as a single roving-tabindex Focus stop
          Focus(
            focusNode: _focusNode,
            onKeyEvent: _handleKeyEvent,
            child: AnimatedSwitcher(
              duration: animations.fast,
              child: _buildCurrentView(
                colors,
                typo,
                spacing,
                radius,
                presetTokens,
                textScale,
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildHeader(
    JustColorScheme colors,
    JustTypographyScheme typo,
    JustSpacingScheme spacing,
  ) {
    final String headerText;
    final String prevLabel;
    final String nextLabel;
    final String toggleLabel;
    switch (_currentView) {
      case .day:
        headerText =
            '${widget.locale.monthNames[_activeDate.month - 1]} ${_activeDate.year}';
        prevLabel = 'Previous month';
        nextLabel = 'Next month';
        toggleLabel = '$headerText, switch to month view';
        break;
      case .month:
        headerText = '${_activeDate.year}';
        prevLabel = 'Previous year';
        nextLabel = 'Next year';
        toggleLabel = '$headerText, switch to year view';
        break;
      case .year:
        final int endYear = _yearPageStart + 11;
        headerText = '$_yearPageStart - $endYear';
        prevLabel = 'Previous 12 years';
        nextLabel = 'Next 12 years';
        toggleLabel = '$headerText, switch to day view';
        break;
    }

    final bool isRtl = _textDirection == .rtl;
    final BorderRadius borderRadius = .all(context.justRadius.sm);
    return Row(
      mainAxisAlignment: .spaceBetween,
      children: <Widget>[
        Semantics(
          button: true,
          label: prevLabel,
          excludeSemantics: true,
          child: JustPressable(
            onTap: _onPrevClicked,
            builder: (BuildContext context, JustInteractionState state) {
              return FocusIndicator(
                isFocused: state.isFocusVisible,
                borderRadius: borderRadius,
                child: Container(
                  constraints: const BoxConstraints(
                    minWidth: 44.0,
                    minHeight: 44.0,
                  ),
                  alignment: .center,
                  decoration: BoxDecoration(
                    color: state.isHovered
                        ? colors.hoverFill
                        : const Color(0x00000000),
                    borderRadius: borderRadius,
                  ),
                  child: Icon(
                    isRtl
                        ? Icons.chevron_right_rounded
                        : Icons.chevron_left_rounded,
                    size: 20.0,
                    color: colors.textPrimary,
                  ),
                ),
              );
            },
          ),
        ),
        Flexible(
          child: Semantics(
            button: true,
            label: toggleLabel,
            excludeSemantics: true,
            child: JustPressable(
              onTap: _toggleViewHeader,
              builder: (BuildContext context, JustInteractionState state) {
                return FocusIndicator(
                  isFocused: state.isFocusVisible,
                  borderRadius: borderRadius,
                  child: Container(
                    constraints: const BoxConstraints(minHeight: 44.0),
                    padding: .symmetric(
                      horizontal: spacing.sm,
                      vertical: spacing.xs,
                    ),
                    alignment: .center,
                    decoration: BoxDecoration(
                      color: state.isHovered
                          ? colors.hoverFill
                          : const Color(0x00000000),
                      borderRadius: borderRadius,
                    ),
                    child: Text(
                      headerText,
                      overflow: .ellipsis,
                      style: typo.headingSm.copyWith(color: colors.textPrimary),
                    ),
                  ),
                );
              },
            ),
          ),
        ),
        Semantics(
          button: true,
          label: nextLabel,
          excludeSemantics: true,
          child: JustPressable(
            onTap: _onNextClicked,
            builder: (BuildContext context, JustInteractionState state) {
              return FocusIndicator(
                isFocused: state.isFocusVisible,
                borderRadius: borderRadius,
                child: Container(
                  constraints: const BoxConstraints(
                    minWidth: 44.0,
                    minHeight: 44.0,
                  ),
                  alignment: .center,
                  decoration: BoxDecoration(
                    color: state.isHovered
                        ? colors.hoverFill
                        : const Color(0x00000000),
                    borderRadius: borderRadius,
                  ),
                  child: Icon(
                    isRtl
                        ? Icons.chevron_left_rounded
                        : Icons.chevron_right_rounded,
                    size: 20.0,
                    color: colors.textPrimary,
                  ),
                ),
              );
            },
          ),
        ),
      ],
    );
  }

  Widget _buildCurrentView(
    JustColorScheme colors,
    JustTypographyScheme typo,
    JustSpacingScheme spacing,
    JustRadiusScheme radius,
    JustPresetTokens presetTokens,
    double textScale,
  ) {
    switch (_currentView) {
      case .day:
        return _buildDayView(
          colors,
          typo,
          spacing,
          radius,
          presetTokens,
          textScale,
        );
      case .month:
        return _buildMonthView(textScale);
      case .year:
        return _buildYearView(textScale);
    }
  }

  Widget _buildDayView(
    JustColorScheme colors,
    JustTypographyScheme typo,
    JustSpacingScheme spacing,
    JustRadiusScheme radius,
    JustPresetTokens presetTokens,
    double textScale,
  ) {
    final DateTime firstDayOfMonth = DateTime(
      _activeDate.year,
      _activeDate.month,
      1,
    );
    final int daysInMonth = _getDaysInMonth(
      _activeDate.year,
      _activeDate.month,
    );

    // Calculate weekday offset (ISO weekday 1 = Monday ... 7 = Sunday)
    int firstWeekdayOffset = firstDayOfMonth.weekday - widget.firstDayOfWeek;
    if (firstWeekdayOffset < 0) firstWeekdayOffset += 7;

    // Shift weekday headers according to firstDayOfWeek
    final List<({String header, bool isSunday})> shiftedWeekdayHeaders =
        <({String header, bool isSunday})>[];
    for (int i = 0; i < 7; i++) {
      final int idx = (widget.firstDayOfWeek - 1 + i) % 7;
      shiftedWeekdayHeaders.add((
        header: widget.locale.weekdayHeaders[idx],
        isSunday: idx == 6,
      ));
    }

    // Always render 6 rows (42 cells: 6 rows x 7 days) for constant height across all months
    const int totalItems = 42;
    const int daysPerWeek = 7;
    const double gridSpacing = 4.0;
    final double? explicitCellSize = widget.style?.cellSize;
    final double fallbackCellSize = presetTokens.resolveDatePickerCellSize();

    return KeyedSubtree(
      key: ValueKey<String>(
        'day_view_${_activeDate.year}_${_activeDate.month}',
      ),
      child: Column(
        mainAxisSize: .min,
        children: <Widget>[
          // Weekday Header Labels
          Row(
            children: shiftedWeekdayHeaders
                .map(
                  (({String header, bool isSunday}) item) => Expanded(
                    child: Center(
                      child: FittedBox(
                        fit: .scaleDown,
                        child: Text(
                          item.header,
                          maxLines: 1,
                          style: typo.caption.copyWith(
                            color: item.isSunday
                                ? (widget.style?.sundayTextColor ??
                                      colors.textPrimary)
                                : colors.textSecondary,
                            fontWeight: .w600,
                          ),
                        ),
                      ),
                    ),
                  ),
                )
                .toList(),
          ),
          SizedBox(height: spacing.xs),
          // Days Grid (roving tabindex: cells excluded from Tab traversal)
          ExcludeFocus(
            child: LayoutBuilder(
              builder: (BuildContext context, BoxConstraints constraints) {
                // Keep cells square at narrow widths when no explicit cellSize
                // is set; grow vertically only for larger text scaling.
                final double squareCellSize = constraints.hasBoundedWidth
                    ? (constraints.maxWidth - gridSpacing * (daysPerWeek - 1)) /
                          daysPerWeek
                    : fallbackCellSize;
                final double baseCellHeight =
                    explicitCellSize ??
                    (squareCellSize > 0.0 ? squareCellSize : fallbackCellSize);
                final double maxCellHeight = baseCellHeight > 72.0
                    ? baseCellHeight
                    : 72.0;
                final double cellHeight = (baseCellHeight * textScale).clamp(
                  baseCellHeight,
                  maxCellHeight,
                );
                return GridView.builder(
                  shrinkWrap: true,
                  physics: const NeverScrollableScrollPhysics(),
                  gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
                    crossAxisCount: daysPerWeek,
                    mainAxisSpacing: gridSpacing,
                    crossAxisSpacing: gridSpacing,
                    mainAxisExtent: cellHeight,
                  ),
                  itemCount: totalItems,
                  itemBuilder: (BuildContext context, int index) {
                    if (index < firstWeekdayOffset ||
                        index >= firstWeekdayOffset + daysInMonth) {
                      return const SizedBox.shrink();
                    }
                    final int day = index - firstWeekdayOffset + 1;
                    final DateTime date = DateTime(
                      _activeDate.year,
                      _activeDate.month,
                      day,
                    );
                    return _buildDayCell(
                      date,
                      colors,
                      typo,
                      radius,
                      presetTokens,
                    );
                  },
                );
              },
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildDayCell(
    DateTime date,
    JustColorScheme colors,
    JustTypographyScheme typo,
    JustRadiusScheme radius,
    JustPresetTokens presetTokens,
  ) {
    final DateTime now = .now();
    final bool isToday = _isSameDay(date, now);
    final bool isSelected =
        widget.selectedDate != null && _isSameDay(date, widget.selectedDate!);
    final bool isFocused = _isSameDay(date, _focusedDate);
    final bool isSelectable = _isDateSelectable(date);

    // Range checking: prioritize an in-progress first tap over any prior range.
    bool isRangeStart = false;
    bool isRangeEnd = false;
    bool isInRange = false;
    bool isPendingStart = false;

    if (_rangeStart != null) {
      isPendingStart = _isSameDay(date, _rangeStart!);
      isRangeStart = isPendingStart;
    } else if (widget.selectedRange != null) {
      final DateTime start = widget.selectedRange!.start;
      final DateTime end = widget.selectedRange!.end;
      isRangeStart = _isSameDay(date, start);
      isRangeEnd = _isSameDay(date, end);
      isInRange = date.isAfter(start) && date.isBefore(end);
    }

    if (widget.dayBuilder != null) {
      return widget.dayBuilder!(
        context,
        date,
        isSelected || isRangeStart || isRangeEnd,
      );
    }

    final bool isHighlight = isSelected || isRangeStart || isRangeEnd;
    final bool isCircular = presetTokens.datePickerCircularSelection;

    final BorderRadius cellBorderRadius = isCircular
        ? presetTokens.resolveBorderRadius(radius, isCircle: true)
        : presetTokens.resolveBorderRadius(radius);

    Color cellBgColor = const Color(0x00000000);
    if (isHighlight) {
      cellBgColor = widget.style?.selectedDayColor ?? colors.inverse;
    } else if (isInRange) {
      cellBgColor = widget.style?.rangeHighlightColor ?? colors.hoverFill;
    }

    final bool isSunday = date.weekday == DateTime.sunday;

    Color cellTextColor = isSunday
        ? (widget.style?.sundayTextColor ?? colors.textPrimary)
        : (widget.style?.dayTextColor ?? colors.textPrimary);
    if (isHighlight) {
      cellTextColor = widget.style?.selectedDayTextColor ?? colors.onInverse;
    } else if (!isSelectable) {
      cellTextColor = colors.textDisabled;
    }

    final Border? border = isToday && !isHighlight
        ? .all(
            color:
                widget.style?.todayBorderColor ??
                presetTokens.resolveControlBorderColor(colors),
            width: presetTokens.containerBorderWidth > 0
                ? presetTokens.containerBorderWidth
                : 1.0,
          )
        : null;

    return Semantics(
      label: widget.locale.dayLabelFor(date),
      selected: isHighlight || isInRange,
      enabled: isSelectable,
      child: JustPressable(
        enabled: isSelectable,
        onTap: () => _onDayTapped(date),
        builder: (BuildContext context, JustInteractionState state) {
          return FocusIndicator(
            isFocused:
                state.isFocusVisible || (isFocused && _isGridFocusVisible),
            borderRadius: cellBorderRadius,
            child: Container(
              decoration: BoxDecoration(
                color: state.isHovered && !isHighlight
                    ? colors.hoverFill
                    : cellBgColor,
                borderRadius: cellBorderRadius,
                border: border,
                boxShadow: isPendingStart
                    ? <BoxShadow>[
                        // Paint the outer ring first, then punch the inner gap.
                        BoxShadow(color: colors.focusRing, spreadRadius: 3.0),
                        BoxShadow(color: colors.raised, spreadRadius: 1.5),
                      ]
                    : null,
              ),
              child: Center(
                child: FittedBox(
                  fit: .scaleDown,
                  child: Text(
                    '${date.day}',
                    maxLines: 1,
                    style: typo.bodySm.copyWith(
                      color: cellTextColor,
                      fontFeatures: const <FontFeature>[.tabularFigures()],
                      fontWeight: isHighlight
                          ? .w700
                          : (isToday ? .w600 : .w400),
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

  Widget _buildMonthView(double textScale) {
    final double optionHeight = (44.0 * textScale).clamp(44.0, 80.0);
    return KeyedSubtree(
      key: ValueKey<String>('month_view_${_activeDate.year}'),
      child: ExcludeFocus(
        child: GridView.builder(
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
            crossAxisCount: 4,
            mainAxisSpacing: 8.0,
            crossAxisSpacing: 8.0,
            mainAxisExtent: optionHeight,
          ),
          itemCount: 12,
          itemBuilder: (BuildContext context, int index) {
            final String monthName = widget.locale.shortMonthNames[index];
            final bool isSelectedMonth = _activeDate.month == (index + 1);

            return _CalendarOption(
              label: monthName,
              selected: isSelectedMonth,
              isKeyboardFocused: isSelectedMonth && _isGridFocusVisible,
              onTap: () {
                setState(() {
                  _activeDate = DateTime(_activeDate.year, index + 1, 1);
                  _currentView = .day;
                });
              },
            );
          },
        ),
      ),
    );
  }

  Widget _buildYearView(double textScale) {
    final int startYear = _yearPageStart;
    final double optionHeight = (44.0 * textScale).clamp(44.0, 80.0);

    return KeyedSubtree(
      key: ValueKey<String>('year_view_$startYear'),
      child: ExcludeFocus(
        child: GridView.builder(
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
            crossAxisCount: 4,
            mainAxisSpacing: 8.0,
            crossAxisSpacing: 8.0,
            mainAxisExtent: optionHeight,
          ),
          itemCount: 12,
          itemBuilder: (BuildContext context, int index) {
            final int year = startYear + index;
            final bool isSelectedYear = _activeDate.year == year;

            return _CalendarOption(
              label: '$year',
              selected: isSelectedYear,
              isKeyboardFocused: isSelectedYear && _isGridFocusVisible,
              onTap: () {
                setState(() {
                  _activeDate = DateTime(year, _activeDate.month, 1);
                  _currentView = .month;
                });
              },
            );
          },
        ),
      ),
    );
  }
}

class const _CalendarOption({
  required final String label,
  required final bool selected,
  required final VoidCallback onTap,
  final bool isKeyboardFocused = false,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final JustColorScheme colors = context.justColors;
    final BorderRadius borderRadius = context.justPresetTokens
        .resolveBorderRadius(context.justRadius);
    final TextStyle style = context.justTypo.bodySm.copyWith(
      color: selected ? colors.onInverse : colors.textPrimary,
      fontWeight: selected ? .w700 : .w500,
      fontFeatures: const <FontFeature>[.tabularFigures()],
    );
    return Semantics(
      button: true,
      selected: selected,
      child: JustPressable(
        onTap: onTap,
        builder: (BuildContext context, JustInteractionState state) {
          return FocusIndicator(
            isFocused: state.isFocusVisible || isKeyboardFocused,
            borderRadius: borderRadius,
            child: Container(
              decoration: BoxDecoration(
                color: selected
                    ? colors.inverse
                    : (state.isHovered ? colors.hoverFill : null),
                borderRadius: borderRadius,
              ),
              child: Center(
                child: FittedBox(
                  fit: .scaleDown,
                  child: Text(label, maxLines: 1, style: style),
                ),
              ),
            ),
          );
        },
      ),
    );
  }
}
