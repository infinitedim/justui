import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:just_ui_core/just_ui_core.dart';
import 'package:just_ui_core/src/components/accordion/just_accordion.dart';
import 'package:just_ui_core/src/components/avatar/just_avatar.dart';
import 'package:just_ui_core/src/components/badge/just_badge.dart';
import 'package:just_ui_core/src/components/card/just_card.dart';
import 'package:just_ui_core/src/components/carousel/just_carousel.dart';
import 'package:just_ui_core/src/components/checkbox/just_checkbox.dart';
import 'package:just_ui_core/src/components/date_picker/just_date_picker.dart';
import 'package:just_ui_core/src/components/dialog/just_dialog.dart';
import 'package:just_ui_core/src/components/progress/just_progress.dart';
import 'package:just_ui_core/src/components/radio/just_radio.dart';
import 'package:just_ui_core/src/components/separator/just_separator.dart';
import 'package:just_ui_core/src/components/sheet/just_sheet.dart';
import 'package:just_ui_core/src/components/skeleton/just_skeleton.dart';
import 'package:just_ui_core/src/components/slider/just_slider.dart';
import 'package:just_ui_core/src/components/switch/just_switch.dart';
import 'package:just_ui_core/src/components/time_picker/just_time_picker.dart';
import 'package:just_ui_core/src/components/toggle/just_toggle.dart';
import 'package:just_ui_core/src/components/tooltip/just_tooltip.dart';
import 'package:material_ui/material_ui.dart' show MaterialApp, Scaffold;

Widget _matrixApp(
  Widget child, {
  required JustThemeData theme,
  bool disableAnimations = false,
}) {
  return JustThemeProvider(
    lightTheme: theme,
    darkTheme: theme,
    initialThemeMode: .dark,
    child: MaterialApp(
      theme: theme.toThemeData(),
      builder: (BuildContext context, Widget? appChild) {
        final MediaQueryData mq = MediaQuery.of(context);
        return MediaQuery(
          data: mq.copyWith(disableAnimations: disableAnimations),
          child: appChild!,
        );
      },
      home: Scaffold(
        body: Align(alignment: .topCenter, child: child),
      ),
    ),
  );
}

void main() {
  final List<(String, JustThemeData)> darkThemes = <(String, JustThemeData)>[
    ('dark', JustThemeData.dark),
    ('neobrutalismDark', JustThemeData.neobrutalismDark),
  ];

  group('Reduced motion (disableAnimations: true)', () {
    testWidgets('JustBadge pulsing dot stops repeating animation', (
      WidgetTester tester,
    ) async {
      await tester.pumpWidget(
        _matrixApp(
          const JustBadge.dot(color: .primary, pulse: true),
          theme: JustThemeData.dark,
          disableAnimations: true,
        ),
      );
      expect(tester.takeException(), isNull);
      expect(find.byType(Flow), findsNothing);
      await tester.pumpAndSettle();
    });

    testWidgets('JustProgress indeterminate stops repeating animation', (
      WidgetTester tester,
    ) async {
      await tester.pumpWidget(
        _matrixApp(
          const Column(
            children: <Widget>[
              SizedBox(width: 200.0, child: JustProgress()),
              JustProgress.circular(),
            ],
          ),
          theme: JustThemeData.dark,
          disableAnimations: true,
        ),
      );
      expect(tester.takeException(), isNull);
      await tester.pumpAndSettle();
    });

    testWidgets('JustCarousel disables autoScroll under reduced motion', (
      WidgetTester tester,
    ) async {
      final JustCarouselController controller = JustCarouselController();
      addTearDown(controller.dispose);
      await tester.pumpWidget(
        _matrixApp(
          SizedBox(
            width: 320.0,
            height: 180.0,
            child: JustCarousel(
              controller: controller,
              autoScroll: const JustCarouselAutoScroll(
                interval: Duration(milliseconds: 200),
              ),
              children: const <Widget>[Text('Slide 1'), Text('Slide 2')],
            ),
          ),
          theme: JustThemeData.dark,
          disableAnimations: true,
        ),
      );
      await tester.pump(const Duration(seconds: 2));
      expect(tester.takeException(), isNull);
      expect(controller.currentIndex, equals(0));
    });

    testWidgets('JustSkeleton stops shimmer ticker under reduced motion', (
      WidgetTester tester,
    ) async {
      await tester.pumpWidget(
        _matrixApp(
          const JustSkeleton(
            loading: true,
            child: SizedBox(width: 120.0, height: 24.0),
          ),
          theme: JustThemeData.dark,
          disableAnimations: true,
        ),
      );
      expect(tester.takeException(), isNull);
      await tester.pumpAndSettle();
    });

    testWidgets('JustDialog and JustSheet settle immediately', (
      WidgetTester tester,
    ) async {
      final JustDialogController dialogCtrl = JustDialogController();
      final JustSheetController sheetCtrl = JustSheetController();
      addTearDown(dialogCtrl.dispose);
      addTearDown(sheetCtrl.dispose);

      await tester.pumpWidget(
        _matrixApp(
          JustDialogScope(
            controller: dialogCtrl,
            child: JustSheetScope(
              controller: sheetCtrl,
              child: const Text('Host'),
            ),
          ),
          theme: JustThemeData.dark,
          disableAnimations: true,
        ),
      );
      dialogCtrl.show<void>(content: const Text('Dialog body'));
      await tester.pump();
      expect(find.text('Dialog body'), findsOneWidget);
      dialogCtrl.dismiss();
      await tester.pump();
      expect(tester.takeException(), isNull);

      sheetCtrl.show<void>(content: const Text('Sheet body'));
      await tester.pump();
      expect(find.text('Sheet body'), findsOneWidget);
      sheetCtrl.dismiss();
      await tester.pump();
      expect(tester.takeException(), isNull);
    });

    testWidgets('Controls settle immediately under reduced motion', (
      WidgetTester tester,
    ) async {
      bool sw = false;
      bool? cb = false;
      bool tgl = false;
      double val = 0.2;
      final OverlayPortalController tipCtrl = OverlayPortalController();

      await tester.pumpWidget(
        _matrixApp(
          SingleChildScrollView(
            child: Column(
              children: <Widget>[
                JustSwitch(value: sw, onChanged: (bool v) => sw = v),
                JustCheckbox(value: cb, onChanged: (bool? v) => cb = v),
                JustRadio<int>(value: 1, groupValue: 0, onChanged: (_) {}),
                const JustAccordion(
                  items: <JustAccordionItem>[
                    JustAccordionItem(title: 'Item', content: Text('Body')),
                  ],
                ),
                JustSlider(value: val, onChanged: (double v) => val = v),
                JustToggle(
                  selected: tgl,
                  onPressed: () => tgl = !tgl,
                  child: const Text('Toggle'),
                ),
                JustTooltip(
                  message: 'Tip',
                  controller: tipCtrl,
                  child: const Text('TipTarget'),
                ),
              ],
            ),
          ),
          theme: JustThemeData.dark,
          disableAnimations: true,
        ),
      );
      tipCtrl.show();
      await tester.pump();
      expect(tester.takeException(), isNull);
      expect(find.text('Tip'), findsOneWidget);
      await tester.tap(find.text('Item'));
      await tester.pump();
      expect(find.text('Body'), findsOneWidget);
      await tester.pumpAndSettle();
    });
  });

  for (final (String label, JustThemeData theme) in darkThemes) {
    group('Dark mode matrix ($label)', () {
      testWidgets('renders all core surfaces and controls with dark borders', (
        WidgetTester tester,
      ) async {
        final JustDialogController dialogCtrl = JustDialogController();
        final JustSheetController sheetCtrl = JustSheetController();
        final OverlayPortalController tipCtrl = OverlayPortalController();
        addTearDown(dialogCtrl.dispose);
        addTearDown(sheetCtrl.dispose);

        await tester.pumpWidget(
          _matrixApp(
            JustDialogScope(
              controller: dialogCtrl,
              child: JustSheetScope(
                controller: sheetCtrl,
                child: SingleChildScrollView(
                  child: Column(
                    children: <Widget>[
                      const JustCard(
                        header: JustCardHeader(
                          child: JustCardTitle(child: Text('Dark card')),
                        ),
                        child: Text('Content'),
                      ),
                      const SizedBox(width: 240.0, child: JustSeparator()),
                      const JustBadge.dot(color: .primary, pulse: true),
                      const SizedBox(width: 200.0, child: JustProgress()),
                      JustSwitch(value: true, onChanged: (_) {}),
                      JustCheckbox(value: true, onChanged: (_) {}),
                      JustRadio<int>(
                        value: 1,
                        groupValue: 1,
                        onChanged: (_) {},
                      ),
                      const SizedBox(
                        width: 280.0,
                        height: 120.0,
                        child: JustCarousel(
                          children: <Widget>[Text('C1'), Text('C2')],
                        ),
                      ),
                      const JustAccordion(
                        items: <JustAccordionItem>[
                          JustAccordionItem(
                            title: 'Dark acc',
                            content: Text('Acc body'),
                          ),
                        ],
                      ),
                      const JustSkeleton(
                        loading: true,
                        child: SizedBox(width: 120.0, height: 20.0),
                      ),
                      JustSlider(value: 0.5, onChanged: (_) {}),
                      JustToggle(
                        selected: true,
                        onPressed: () {},
                        child: const Text('Tgl'),
                      ),
                      JustTooltip(
                        message: 'Dark tip',
                        controller: tipCtrl,
                        child: const Text('Hover'),
                      ),
                      const JustAvatar(name: 'Dark User', statusDot: .online),
                      JustDatePicker.inline(value: DateTime(2025, 10, 17)),
                      const JustTimePicker.inline(
                        value: JustTimeOfDay(hour: 10, minute: 15),
                      ),
                    ],
                  ),
                ),
              ),
            ),
            theme: theme,
            disableAnimations: true,
          ),
        );
        tipCtrl.show();
        await tester.pumpAndSettle();
        expect(tester.takeException(), isNull);

        final Color expectedBorder = theme.presetTokens
            .resolveContainerBorderColor(theme.colors);
        final Container cardBox = tester
            .widgetList<Container>(
              find.descendant(
                of: find.byType(JustCard),
                matching: find.byType(Container),
              ),
            )
            .firstWhere((Container c) {
              final Decoration? d = c.decoration;
              return d is BoxDecoration && d.border is Border;
            });
        final Border border =
            (cardBox.decoration! as BoxDecoration).border! as Border;
        expect(border.top.color, equals(expectedBorder));

        final Container sepLine = tester
            .widgetList<Container>(
              find.descendant(
                of: find.byType(JustSeparator),
                matching: find.byType(Container),
              ),
            )
            .first;
        expect(sepLine.color, equals(expectedBorder));

        dialogCtrl.show<void>(content: const Text('Dark dialog'));
        await tester.pumpAndSettle();
        expect(tester.takeException(), isNull);
        expect(find.text('Dark dialog'), findsOneWidget);
        dialogCtrl.dismiss();
        await tester.pumpAndSettle();

        sheetCtrl.show<void>(content: const Text('Dark sheet'));
        await tester.pumpAndSettle();
        expect(tester.takeException(), isNull);
        expect(find.text('Dark sheet'), findsOneWidget);
        sheetCtrl.dismiss();
        await tester.pumpAndSettle();
      });
    });
  }
}
