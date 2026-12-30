import 'package:flutter/services.dart' show LogicalKeyboardKey;
import 'package:flutter_test/flutter_test.dart';
import 'package:just_ui_core/just_ui_core.dart';
import 'package:just_ui_core/src/components/accordion/just_accordion.dart';
import 'package:just_ui_core/src/components/dialog/just_dialog.dart';
import 'package:just_ui_core/src/components/scroll/just_scroll_area.dart';
import 'package:just_ui_core/src/components/shared/_shared_focus_indicator.dart';
import 'package:just_ui_core/src/components/sheet/just_sheet.dart';
import 'package:just_ui_core/src/components/tooltip/just_tooltip.dart';
import 'package:just_ui_core/src/components/tooltip/just_tooltip_style.dart';
import 'package:material_ui/material_ui.dart';

void main() {
  for (final JustThemePreset preset in JustThemePreset.values) {
    for (final Brightness brightness in Brightness.values) {
      final JustThemeData theme = JustThemeData.inkAndPaper(
        brightness: brightness,
        preset: preset,
      );
      testWidgets('overlay surfaces and tooltip roles in $preset $brightness', (
        WidgetTester tester,
      ) async {
        await tester.pumpWidget(
          _app(
            theme,
            const Column(
              children: <Widget>[
                JustDialogSurface(child: Text('Dialog')),
                JustSheetSurface(child: Text('Sheet')),
                JustTooltipBubble(message: 'Tooltip'),
              ],
            ),
          ),
        );

        final Color border =
            brightness == .dark && preset != JustThemePreset.neobrutalism
            ? theme.colors.borderSubtle
            : theme.presetTokens.resolveContainerBorderColor(theme.colors);
        final double borderWidth =
            brightness == .dark && preset != JustThemePreset.neobrutalism
            ? 1.0
            : theme.presetTokens.containerBorderWidth;
        for (final Type surface in <Type>[
          JustDialogSurface,
          JustSheetSurface,
        ]) {
          final BoxDecoration decoration = _boxWithin(tester, surface);
          expect(decoration.color, theme.colors.raised);
          expect(
            decoration.border,
            Border.all(color: border, width: borderWidth),
          );
        }
        final BoxDecoration tooltip = _boxWithin(tester, JustTooltipBubble);
        expect(tooltip.color, theme.colors.inverse);
        expect(
          tester.widget<Text>(find.text('Tooltip')).style?.color,
          theme.colors.onInverse,
        );
        expect(
          tooltip.boxShadow?.any(
            (BoxShadow shadow) => shadow.color == tooltip.color,
          ),
          isFalse,
        );
      });

      testWidgets(
        'scrollbar thumb uses the control role in $preset $brightness',
        (WidgetTester tester) async {
          await tester.pumpWidget(
            _app(theme, const JustScrollArea(child: SizedBox(height: 1000))),
          );
          expect(
            tester.widget<RawScrollbar>(find.byType(RawScrollbar)).thumbColor,
            theme.colors.borderControl,
          );
        },
      );
    }
  }

  testWidgets('tooltip background override keeps the surface foreground', (
    WidgetTester tester,
  ) async {
    final JustThemeData theme = JustThemeData.light;
    await tester.pumpWidget(
      _app(
        theme,
        JustTooltipBubble(
          message: 'Custom background',
          style: JustTooltipStyle(backgroundColor: theme.colors.surface),
        ),
      ),
    );
    expect(
      tester.widget<Text>(find.text('Custom background')).style?.color,
      theme.colors.textPrimary,
    );
  });

  testWidgets('contained accordion does not clip the keyboard focus ring', (
    WidgetTester tester,
  ) async {
    await tester.pumpWidget(
      _app(
        JustThemeData.light,
        const JustAccordion(
          variant: .contained,
          items: <JustAccordionItem>[
            JustAccordionItem(title: 'Panel', content: Text('Content')),
          ],
        ),
      ),
    );
    await tester.sendKeyEvent(LogicalKeyboardKey.tab);
    await tester.pumpAndSettle();

    final Finder ring = find.byType(FocusIndicator);
    expect(tester.widget<FocusIndicator>(ring).isFocused, isTrue);
    final Finder accordionClip = find.descendant(
      of: find.byType(JustAccordion),
      matching: find.byWidgetPredicate(
        (Widget widget) => widget is ClipPath || widget is ClipRRect,
      ),
    );
    expect(find.ancestor(of: ring, matching: accordionClip), findsNothing);
  });
}

Widget _app(JustThemeData theme, Widget child) => JustThemeProvider(
  lightTheme: theme,
  child: MaterialApp(home: Scaffold(body: child)),
);

BoxDecoration _boxWithin(WidgetTester tester, Type surface) =>
    tester
            .widgetList<Container>(
              find.descendant(
                of: find.byType(surface),
                matching: find.byType(Container),
              ),
            )
            .firstWhere(
              (Container container) => container.decoration is BoxDecoration,
            )
            .decoration!
        as BoxDecoration;
