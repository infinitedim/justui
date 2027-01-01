import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart' show LogicalKeyboardKey;
import 'package:flutter_test/flutter_test.dart';
import 'package:just_ui_core/just_ui_core.dart';
import 'package:just_ui_core/src/components/date_picker/_date_picker_calendar.dart';
import 'package:just_ui_core/src/components/date_picker/just_date_picker.dart';
import 'package:just_ui_core/src/components/date_picker/just_date_picker_style.dart';
import 'package:just_ui_core/src/components/date_picker/just_date_range_picker.dart';
import 'package:just_ui_core/src/components/shared/_shared_focus_indicator.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  Widget buildTestApp(Widget child, {JustThemeData? theme}) {
    return MaterialApp(
      home: JustThemeProvider(
        lightTheme: theme ?? .light,
        child: Scaffold(body: Center(child: child)),
      ),
    );
  }

  for (final JustThemePreset preset in JustThemePreset.values) {
    for (final Brightness brightness in Brightness.values) {
      testWidgets(
        'Calendar paints range endpoints and middle ($preset, $brightness)',
        (WidgetTester tester) async {
          final JustThemeData theme = JustThemeData.inkAndPaper(
            preset: preset,
            brightness: brightness,
          );
          final DateTime start = DateTime(2026, 8, 15);
          final DateTime end = DateTime(2026, 8, 17);
          await tester.pumpWidget(
            buildTestApp(
              JustDateRangePicker(
                value: JustDateTimeRange(start: start, end: end),
                firstDate: start,
              ),
              theme: theme,
            ),
          );

          BoxDecoration dayDecoration(String day) {
            return tester
                    .widget<Container>(
                      find
                          .ancestor(
                            of: find.text(day),
                            matching: find.byType(Container),
                          )
                          .first,
                    )
                    .decoration!
                as BoxDecoration;
          }

          expect(dayDecoration('15').color, theme.colors.inverse);
          expect(dayDecoration('16').color, theme.colors.hoverFill);
          expect(dayDecoration('17').color, theme.colors.inverse);
          expect(
            tester.widget<Text>(find.text('15')).style?.color,
            theme.colors.onInverse,
          );
          expect(
            tester.widget<Text>(find.text('14')).style?.color,
            theme.colors.textDisabled,
          );
        },
      );
    }
  }

  group('JustDatePicker Widget Tests', () {
    testWidgets('Renders inline date picker and selects a date', (
      WidgetTester tester,
    ) async {
      DateTime? selectedDate;
      final DateTime initialDate = DateTime(2026, 8, 15);

      await tester.pumpWidget(
        buildTestApp(
          JustDatePicker.inline(
            value: initialDate,
            onChanged: (DateTime date) => selectedDate = date,
          ),
        ),
      );

      expect(find.byType(DatePickerCalendar), findsOneWidget);
      expect(find.text('August 2026'), findsOneWidget);
      expect(find.text('15'), findsOneWidget);

      // Tap day 20
      await tester.tap(find.text('20'));
      await tester.pumpAndSettle();

      expect(selectedDate, equals(DateTime(2026, 8, 20)));
    });

    testWidgets('Restricts date selection with firstDate and lastDate', (
      WidgetTester tester,
    ) async {
      DateTime? selectedDate;
      final DateTime initialDate = DateTime(2026, 8, 15);
      final DateTime firstDate = DateTime(2026, 8, 10);
      final DateTime lastDate = DateTime(2026, 8, 25);

      await tester.pumpWidget(
        buildTestApp(
          JustDatePicker.inline(
            value: initialDate,
            firstDate: firstDate,
            lastDate: lastDate,
            onChanged: (DateTime date) => selectedDate = date,
          ),
        ),
      );

      // Tap day 5 (before firstDate -> disabled)
      await tester.tap(find.text('5'));
      await tester.pumpAndSettle();
      expect(selectedDate, isNull);

      // Tap day 20 (within range -> selected)
      await tester.tap(find.text('20'));
      await tester.pumpAndSettle();
      expect(selectedDate, equals(DateTime(2026, 8, 20)));
    });

    testWidgets('Navigates months using chevron arrows', (
      WidgetTester tester,
    ) async {
      final DateTime initialDate = DateTime(2026, 8, 15);

      await tester.pumpWidget(
        buildTestApp(JustDatePicker.inline(value: initialDate)),
      );

      expect(find.text('August 2026'), findsOneWidget);

      // Tap next month (chevron right icon)
      await tester.tap(find.byIcon(Icons.chevron_right_rounded));
      await tester.pumpAndSettle();

      expect(find.text('September 2026'), findsOneWidget);

      // Tap prev month (chevron left icon)
      await tester.tap(find.byIcon(Icons.chevron_left_rounded));
      await tester.pumpAndSettle();

      expect(find.text('August 2026'), findsOneWidget);
    });

    testWidgets('Supports custom headerBuilder', (WidgetTester tester) async {
      final DateTime initialDate = DateTime(2026, 8, 15);

      await tester.pumpWidget(
        buildTestApp(
          JustDatePicker.inline(
            value: initialDate,
            headerBuilder:
                (
                  BuildContext context,
                  DateTime activeDate,
                  JustCalendarView view,
                  VoidCallback toggleView,
                  void Function() onPrev,
                  void Function() onNext,
                ) {
                  return Text(
                    'Custom Header ${activeDate.month}/${activeDate.year}',
                  );
                },
          ),
        ),
      );

      expect(find.text('Custom Header 8/2026'), findsOneWidget);
    });

    testWidgets('Renders dropdown variant and toggles popup overlay', (
      WidgetTester tester,
    ) async {
      final DateTime initialDate = DateTime(2026, 8, 15);

      await tester.pumpWidget(
        buildTestApp(
          JustDatePicker.dropdown(
            value: initialDate,
            placeholder: 'Select date',
            onChanged: (DateTime date) {},
          ),
        ),
      );

      expect(find.text('15 Aug 2026'), findsOneWidget);
      expect(find.byType(DatePickerCalendar), findsNothing);

      // Tap trigger to open dropdown
      await tester.tap(find.text('15 Aug 2026'));
      await tester.pumpAndSettle();

      expect(find.byType(DatePickerCalendar), findsOneWidget);
    });
  });

  group('JustDateRangePicker Widget Tests', () {
    testWidgets('Selects date range via two taps', (WidgetTester tester) async {
      JustDateTimeRange? selectedRange;

      await tester.pumpWidget(
        buildTestApp(
          JustDateRangePicker(
            value: JustDateTimeRange(
              start: DateTime(2026, 8, 1),
              end: DateTime(2026, 8, 1),
            ),
            onChanged: (JustDateTimeRange range) => selectedRange = range,
          ),
        ),
      );

      // First tap sets range start (day 10)
      await tester.tap(find.text('10'));
      await tester.pumpAndSettle();

      // Second tap sets range end (day 20)
      await tester.tap(find.text('20'));
      await tester.pumpAndSettle();

      expect(selectedRange, isNotNull);
      expect(selectedRange!.start, equals(DateTime(2026, 8, 10)));
      expect(selectedRange!.end, equals(DateTime(2026, 8, 20)));
    });

    testWidgets(
      'First tap shows pending start indicator even when an initial range exists',
      (WidgetTester tester) async {
        final JustThemeData theme = JustThemeData.inkAndPaper(
          preset: .default_,
          brightness: .light,
        );
        await tester.pumpWidget(
          buildTestApp(
            JustDateRangePicker(
              value: JustDateTimeRange(
                start: DateTime(2026, 8, 16),
                end: DateTime(2026, 8, 18),
              ),
              onChanged: (_) {},
            ),
            theme: theme,
          ),
        );

        BoxDecoration dayDecoration(String day) =>
            tester
                    .widget<Container>(
                      find
                          .ancestor(
                            of: find.text(day),
                            matching: find.byType(Container),
                          )
                          .first,
                    )
                    .decoration!
                as BoxDecoration;

        // First tap on day 10 starts a new pending range immediately.
        await tester.tap(find.text('10'));
        await tester.pumpAndSettle();

        expect(dayDecoration('10').color, equals(theme.colors.inverse));
        expect(dayDecoration('10').boxShadow, isNotEmpty);
        expect(dayDecoration('16').color, equals(const Color(0x00000000)));
        expect(dayDecoration('17').color, equals(const Color(0x00000000)));
        expect(dayDecoration('18').color, equals(const Color(0x00000000)));
      },
    );

    testWidgets('Triggers range preset button selection', (
      WidgetTester tester,
    ) async {
      JustDateTimeRange? selectedRange;

      await tester.pumpWidget(
        buildTestApp(
          JustDateRangePicker(
            presets: JustDateRangePicker.defaultPresets(),
            onChanged: (JustDateTimeRange range) => selectedRange = range,
          ),
        ),
      );

      expect(find.text('Today'), findsOneWidget);
      expect(find.text('Last 7 Days'), findsOneWidget);
      expect(find.text('This Month'), findsOneWidget);

      await tester.tap(find.text('Last 7 Days'));
      await tester.pumpAndSettle();

      expect(selectedRange, isNotNull);
    });
  });

  group('JustDateTimeRange Unit Tests', () {
    test('Calculates duration accurately and formats toString', () {
      final DateTime start = DateTime(2026, 8, 1, 10, 0);
      final DateTime end = DateTime(2026, 8, 5, 12, 30);
      final JustDateTimeRange range = JustDateTimeRange(start: start, end: end);

      expect(range.start, equals(start));
      expect(range.end, equals(end));
      expect(
        range.duration,
        equals(const Duration(days: 4, hours: 2, minutes: 30)),
      );
      expect(range.toString(), equals('$start - $end'));
    });

    test('Throws AssertionError when start is after end', () {
      expect(
        () => JustDateTimeRange(
          start: DateTime(2026, 8, 10),
          end: DateTime(2026, 8, 5),
        ),
        throwsAssertionError,
      );
    });

    test('Value equality and hashCode', () {
      final JustDateTimeRange range1 = JustDateTimeRange(
        start: DateTime(2026, 8, 1),
        end: DateTime(2026, 8, 10),
      );
      final JustDateTimeRange range2 = JustDateTimeRange(
        start: DateTime(2026, 8, 1),
        end: DateTime(2026, 8, 10),
      );
      final JustDateTimeRange range3 = JustDateTimeRange(
        start: DateTime(2026, 8, 2),
        end: DateTime(2026, 8, 10),
      );

      expect(range1, equals(range2));
      expect(range1.hashCode, equals(range2.hashCode));
      expect(range1, isNot(equals(range3)));
    });

    test('Calendar leap year and month days calculation', () {
      // Leap year 2024
      expect(DateTime(2024, 3, 0).day, equals(29));
      // Non-leap year 2026
      expect(DateTime(2026, 3, 0).day, equals(28));
      // 30-day month
      expect(DateTime(2026, 5, 0).day, equals(30));
      // 31-day month
      expect(DateTime(2026, 9, 0).day, equals(31));
    });
  });

  group('Neobrutalism Theme Preset Integration', () {
    testWidgets('Renders DatePicker under Neobrutalism preset', (
      WidgetTester tester,
    ) async {
      await tester.pumpWidget(
        buildTestApp(
          JustDatePicker.inline(value: DateTime(2026, 8, 15)),
          theme: JustThemeData.neobrutalismLight,
        ),
      );

      expect(find.byType(DatePickerCalendar), findsOneWidget);
      expect(find.text('August 2026'), findsOneWidget);
    });
  });

  group('Wave 1 Regression Tests', () {
    testWidgets(
      'JustDatePicker dropdown toggles chevron, exposes semantics, handles Escape and focus return, and follows live theme',
      (WidgetTester tester) async {
        final SemanticsHandle handle = tester.ensureSemantics();
        JustThemeData activeTheme = JustThemeData.light;
        late StateSetter setOuterState;

        await tester.pumpWidget(
          StatefulBuilder(
            builder: (BuildContext context, StateSetter setState) {
              setOuterState = setState;
              return JustThemeProvider(
                lightTheme: activeTheme,
                child: MaterialApp(
                  home: Scaffold(
                    body: Center(
                      child: JustDatePicker.dropdown(
                        label: 'Start date',
                        value: DateTime(2026, 8, 15),
                        onChanged: (_) {},
                      ),
                    ),
                  ),
                ),
              );
            },
          ),
        );

        final Semantics closedSemantics = tester.widget<Semantics>(
          find.byWidgetPredicate(
            (Widget w) =>
                w is Semantics &&
                w.properties.label == 'Start date: 15 Aug 2026' &&
                w.properties.button == true,
          ),
        );
        expect(closedSemantics.properties.expanded, isFalse);
        expect(find.byIcon(Icons.keyboard_arrow_down_rounded), findsOneWidget);

        await tester.tap(find.text('15 Aug 2026'));
        await tester.pumpAndSettle();

        expect(find.byType(DatePickerCalendar), findsOneWidget);
        expect(find.byIcon(Icons.keyboard_arrow_up_rounded), findsOneWidget);

        // Live theme update while dropdown is open must propagate.
        setOuterState(() {
          activeTheme = JustThemeData.dark;
        });
        await tester.pumpAndSettle();

        final Container calendarContainer = tester
            .widgetList<Container>(
              find.descendant(
                of: find.byType(DatePickerCalendar),
                matching: find.byType(Container),
              ),
            )
            .firstWhere(
              (Container c) =>
                  c.decoration is BoxDecoration &&
                  (c.decoration! as BoxDecoration).border != null &&
                  (c.decoration! as BoxDecoration).boxShadow != null,
            );
        expect(
          (calendarContainer.decoration! as BoxDecoration).color,
          equals(JustThemeData.dark.colors.raised),
        );

        await tester.sendKeyEvent(LogicalKeyboardKey.escape);
        await tester.pumpAndSettle();

        expect(find.byType(DatePickerCalendar), findsNothing);
        expect(find.byIcon(Icons.keyboard_arrow_down_rounded), findsOneWidget);

        final FocusNode triggerFocus = tester
            .widget<Focus>(
              find
                  .descendant(
                    of: find.byType(JustDatePicker),
                    matching: find.byType(Focus),
                  )
                  .first,
            )
            .focusNode!;
        expect(triggerFocus.hasFocus, isTrue);

        handle.dispose();
      },
    );

    testWidgets(
      'JustDatePicker modal forwards initialView, firstDayOfWeek, and custom headerBuilder',
      (WidgetTester tester) async {
        await tester.pumpWidget(
          buildTestApp(
            JustDatePicker(
              variant: .modal,
              value: DateTime(2026, 8, 15),
              initialView: .year,
              firstDayOfWeek: 1,
              headerBuilder:
                  (
                    BuildContext context,
                    DateTime activeDate,
                    JustCalendarView view,
                    VoidCallback toggleView,
                    VoidCallback onPrev,
                    VoidCallback onNext,
                  ) {
                    return Text('Forwarded ${view.name}');
                  },
            ),
          ),
        );

        await tester.tap(find.text('15 Aug 2026'));
        await tester.pumpAndSettle();

        expect(find.text('Forwarded year'), findsOneWidget);
      },
    );

    testWidgets(
      'DatePickerCalendar header buttons have semantics labels and >= 44px targets',
      (WidgetTester tester) async {
        final SemanticsHandle handle = tester.ensureSemantics();
        await tester.pumpWidget(
          buildTestApp(JustDatePicker.inline(value: DateTime(2026, 8, 15))),
        );

        final Finder prevFinder = find.byWidgetPredicate(
          (Widget w) =>
              w is Semantics && w.properties.label == 'Previous month',
        );
        final Finder nextFinder = find.byWidgetPredicate(
          (Widget w) => w is Semantics && w.properties.label == 'Next month',
        );
        expect(prevFinder, findsOneWidget);
        expect(nextFinder, findsOneWidget);
        expect(tester.getSize(prevFinder).width, greaterThanOrEqualTo(44.0));
        expect(tester.getSize(prevFinder).height, greaterThanOrEqualTo(44.0));
        expect(tester.getSize(nextFinder).width, greaterThanOrEqualTo(44.0));
        expect(tester.getSize(nextFinder).height, greaterThanOrEqualTo(44.0));

        handle.dispose();
      },
    );

    testWidgets(
      'DatePickerCalendar supports RTL arrows, roving tabindex, and month/year keyboard nav',
      (WidgetTester tester) async {
        DateTime? selected;
        await tester.pumpWidget(
          buildTestApp(
            Directionality(
              textDirection: .rtl,
              child: JustDatePicker.inline(
                value: DateTime(2026, 8, 15),
                onChanged: (DateTime d) => selected = d,
              ),
            ),
          ),
        );

        // Day grid is a single Focus stop (roving tabindex), not 31 Focus nodes.
        final FocusNode gridFocus = tester
            .widget<Focus>(
              find
                  .ancestor(
                    of: find.descendant(
                      of: find.byType(DatePickerCalendar),
                      matching: find.byType(AnimatedSwitcher),
                    ),
                    matching: find.byType(Focus),
                  )
                  .first,
            )
            .focusNode!;
        gridFocus.requestFocus();
        await tester.pumpAndSettle();

        // In RTL, ArrowLeft advances +1 day (15 -> 16).
        await tester.sendKeyEvent(LogicalKeyboardKey.arrowLeft);
        await tester.sendKeyEvent(LogicalKeyboardKey.enter);
        await tester.pumpAndSettle();
        expect(selected, equals(DateTime(2026, 8, 16)));

        // Switch to month view and navigate with ArrowLeft (+1 month in RTL: Aug -> Sep).
        await tester.tap(find.text('August 2026'));
        await tester.pumpAndSettle();
        gridFocus.requestFocus();
        await tester.pumpAndSettle();
        await tester.sendKeyEvent(LogicalKeyboardKey.arrowLeft);
        await tester.sendKeyEvent(LogicalKeyboardKey.enter);
        await tester.pumpAndSettle();
        expect(find.text('September 2026'), findsOneWidget);
      },
    );

    testWidgets('DatePickerCalendar uses preset border width for today cell', (
      WidgetTester tester,
    ) async {
      final DateTime now = DateTime.now();
      await tester.pumpWidget(
        buildTestApp(
          JustDatePicker.inline(value: DateTime(now.year, now.month, 1)),
          theme: JustThemeData.neobrutalismLight,
        ),
      );
      await tester.pumpAndSettle();

      // Skip when today is day 1 (highlighted as selected, not today outline).
      if (now.day != 1) {
        final Container todayContainer = tester.widget<Container>(
          find
              .ancestor(
                of: find.text('${now.day}'),
                matching: find.byType(Container),
              )
              .first,
        );
        final BoxDecoration dec = todayContainer.decoration! as BoxDecoration;
        expect(
          (dec.border! as Border).top.width,
          equals(
            JustThemeData.neobrutalismLight.presetTokens.containerBorderWidth,
          ),
        );
      }
    });

    testWidgets(
      'DatePickerCalendar and JustDateRangePicker avoid overflow at TextScaler 2.0 and show FocusIndicator on presets',
      (WidgetTester tester) async {
        await tester.pumpWidget(
          MediaQuery(
            data: const MediaQueryData(textScaler: TextScaler.linear(2.0)),
            child: buildTestApp(
              SingleChildScrollView(
                child: SizedBox(
                  width: 360.0,
                  child: JustDateRangePicker(
                    presets: JustDateRangePicker.defaultPresets(),
                    onChanged: (_) {},
                  ),
                ),
              ),
            ),
          ),
        );
        await tester.pumpAndSettle();

        expect(tester.takeException(), isNull);
        expect(
          find.descendant(
            of: find.byType(JustDateRangePicker),
            matching: find.byType(FocusIndicator),
          ),
          findsWidgets,
        );
      },
    );

    testWidgets(
      'JustDatePicker hides open dropdown safely when switching variant to modal',
      (WidgetTester tester) async {
        JustDatePickerVariant variant = .dropdown;
        late StateSetter setOuterState;

        await tester.pumpWidget(
          StatefulBuilder(
            builder: (BuildContext context, StateSetter setState) {
              setOuterState = setState;
              return buildTestApp(
                JustDatePicker(
                  variant: variant,
                  value: DateTime(2026, 8, 15),
                  onChanged: (_) {},
                ),
              );
            },
          ),
        );

        await tester.tap(find.text('15 Aug 2026'));
        await tester.pumpAndSettle();
        expect(find.byType(DatePickerCalendar), findsOneWidget);

        setOuterState(() {
          variant = .modal;
        });
        await tester.pumpAndSettle();

        expect(tester.takeException(), isNull);
        expect(find.byType(DatePickerCalendar), findsNothing);
      },
    );

    for (final JustThemePreset preset in JustThemePreset.values) {
      testWidgets(
        'DatePickerCalendar keeps square day cells within 328px height at 280px width (${preset.name})',
        (WidgetTester tester) async {
          final JustThemeData theme = JustThemeData.inkAndPaper(
            preset: preset,
            brightness: .light,
          );
          await tester.pumpWidget(
            buildTestApp(
              SizedBox(
                width: 280.0,
                child: JustDatePicker.inline(value: DateTime(2025, 10, 17)),
              ),
              theme: theme,
            ),
          );
          await tester.pumpAndSettle();

          final Size calendarSize = tester.getSize(
            find.byType(DatePickerCalendar),
          );
          final Size dayCellSize = tester.getSize(
            find
                .ancestor(of: find.text('17'), matching: find.byType(Container))
                .first,
          );
          expect(dayCellSize.height, closeTo(dayCellSize.width, 0.01));
          expect(calendarSize.height, lessThanOrEqualTo(328.0));
        },
      );
    }

    testWidgets(
      'DatePickerCalendar honors explicit JustDatePickerStyle.cellSize',
      (WidgetTester tester) async {
        await tester.pumpWidget(
          buildTestApp(
            SizedBox(
              width: 280.0,
              child: JustDatePicker.inline(
                value: DateTime(2025, 10, 17),
                style: const JustDatePickerStyle(cellSize: 48.0),
              ),
            ),
          ),
        );
        await tester.pumpAndSettle();

        final Size dayCellSize = tester.getSize(
          find
              .ancestor(of: find.text('17'), matching: find.byType(Container))
              .first,
        );
        expect(dayCellSize.height, closeTo(48.0, 0.01));
      },
    );
  });
}
