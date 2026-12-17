import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:just_ui_core/just_ui_core.dart';
import 'package:just_ui_core/src/components/badge/just_badge.dart';
import 'package:just_ui_core/src/components/button/just_button.dart';
import 'package:just_ui_core/src/components/input/just_input.dart';
import 'package:just_ui_core/src/components/select/just_select.dart';
import 'package:just_ui_core/src/components/shared/_shared_focus_indicator.dart';
import 'package:material_ui/material_ui.dart';

Widget _app(JustThemeData theme, Widget child, {bool highContrast = false}) =>
    MaterialApp(
      home: MediaQuery(
        data: MediaQueryData(
          highContrast: highContrast,
          disableAnimations: true,
        ),
        child: JustThemeProvider(
          lightTheme: theme,
          child: Scaffold(
            body: Center(child: SizedBox(width: 240, child: child)),
          ),
        ),
      ),
    );

BoxDecoration _decoration(WidgetTester tester, Type control) =>
    tester
            .widget<AnimatedContainer>(
              find
                  .descendant(
                    of: find.byType(control),
                    matching: find.byType(AnimatedContainer),
                  )
                  .last,
            )
            .decoration!
        as BoxDecoration;

void main() {
  for (final JustThemePreset preset in JustThemePreset.values) {
    for (final Brightness brightness in Brightness.values) {
      final JustThemeData theme = JustThemeData.inkAndPaper(
        preset: preset,
        brightness: brightness,
      );
      final JustPresetTokens tokens = preset.tokens;
      final String mode = '${preset.name} ${brightness.name}';

      testWidgets('primary button keeps fill and shadow separate in $mode', (
        WidgetTester tester,
      ) async {
        await tester.pumpWidget(
          _app(theme, JustButton(label: 'Save', onPressed: () {})),
        );
        final bool raised = tokens.primaryEmphasis == .elevatedSurface;
        final BoxDecoration rest = _decoration(tester, JustButton);
        expect(
          rest.color,
          raised ? theme.colors.surface : theme.colors.inverse,
        );
        expect(
          rest.boxShadow?.single.offset,
          raised ? const Offset(4, 4) : null,
        );
        final FontWeight expectedWeight = raised ? .w700 : .w500;
        expect(
          tester.widget<Text>(find.text('Save')).style?.fontWeight,
          expectedWeight,
        );

        final TestGesture gesture = await tester.startGesture(
          tester.getCenter(find.text('Save')),
        );
        await tester.pumpAndSettle();
        final BoxDecoration pressed = _decoration(tester, JustButton);
        expect(
          pressed.color,
          raised ? theme.colors.surface : theme.colors.inversePressed,
        );
        expect(pressed.boxShadow?.single.offset, raised ? Offset.zero : null);
        await gesture.up();
      });

      testWidgets('status glyphs and labels remain visible in $mode', (
        WidgetTester tester,
      ) async {
        await tester.pumpWidget(
          _app(
            theme,
            Column(
              children: <Widget>[
                JustButton.destructive(label: 'Delete item', onPressed: () {}),
                // ignore: deprecated_member_use_from_same_package, legacy status variant
                const JustBadge.dot(color: .success),
              ],
            ),
          ),
        );
        expect(find.byIcon(Icons.cancel_outlined), findsOneWidget);
        expect(find.byIcon(Icons.check_circle_outline), findsOneWidget);
        expect(find.text('Delete item'), findsOneWidget);
        expect(find.text('Success'), findsOneWidget);
      });

      testWidgets(
        'input uses error width and a separate keyboard ring in $mode',
        (WidgetTester tester) async {
          final FocusNode node = FocusNode();
          addTearDown(node.dispose);
          await tester.pumpWidget(
            _app(
              theme,
              JustInput(
                hint: 'Email',
                focusNode: node,
                errorText: 'Invalid address',
              ),
            ),
          );
          final BoxDecoration decoration = _decoration(tester, JustInput);
          expect(
            (decoration.border! as Border).top.width,
            tokens.errorBorderWidth,
          );
          expect((decoration.border! as Border).top.color, theme.colors.error);
          expect(find.byIcon(Icons.cancel_outlined), findsOneWidget);
          expect(
            tester.widget<Text>(find.text('Email')).style?.color,
            theme.colors.textTertiary,
          );

          node.requestFocus();
          await tester.pumpAndSettle();
          final Finder painterFinder = find.descendant(
            of: find.byType(FocusIndicator),
            matching: find.byWidgetPredicate(
              (Widget widget) =>
                  widget is CustomPaint && widget.foregroundPainter != null,
            ),
          );
          expect(painterFinder, findsOneWidget);
          expect(
            (_decoration(tester, JustInput).border! as Border).top.color,
            theme.colors.error,
          );
        },
      );

      testWidgets(
        'selected option has an ink check and neutral hover fill in $mode',
        (WidgetTester tester) async {
          await tester.pumpWidget(
            _app(
              theme,
              JustSelect<int>(
                value: 1,
                onChanged: (int value) {},
                options: const <JustSelectOption<int>>[
                  JustSelectOption<int>(value: 1, label: 'Daily'),
                  JustSelectOption<int>(value: 2, label: 'Weekly'),
                ],
              ),
            ),
          );
          await tester.sendKeyEvent(LogicalKeyboardKey.tab);
          await tester.sendKeyEvent(LogicalKeyboardKey.enter);
          await tester.pumpAndSettle();
          final Finder check = find.byIcon(Icons.check);
          expect(check, findsOneWidget);
          expect(tester.widget<Icon>(check).color, theme.colors.textPrimary);
          final Finder option = find.ancestor(
            of: check,
            matching: find.byType(Container),
          );
          expect(
            tester
                .widgetList<Container>(option)
                .any((Container c) => c.color == theme.colors.hoverFill),
            isTrue,
          );
        },
      );
    }

    for (final bool highContrast in <bool>[false, true]) {
      testWidgets(
        'focus ring uses the visible gap in ${preset.name}, high contrast $highContrast',
        (WidgetTester tester) async {
          final JustThemeData theme = JustThemeData.inkAndPaper(
            preset: preset,
            brightness: .light,
          );
          await tester.pumpWidget(
            _app(
              theme,
              const FocusIndicator(
                isFocused: true,
                borderRadius: .zero,
                child: SizedBox(width: 240, height: 30),
              ),
              highContrast: highContrast,
            ),
          );
          await tester.pumpAndSettle();
          final Finder finder = find.descendant(
            of: find.byType(FocusIndicator),
            matching: find.byWidgetPredicate(
              (Widget widget) =>
                  widget is CustomPaint && widget.foregroundPainter != null,
            ),
          );
          final CustomPainter painter = tester
              .widget<CustomPaint>(finder)
              .foregroundPainter!;
          final double width = highContrast
              ? 3.0
              : preset.tokens.focusRingWidth;
          final double offset = 2.0 + width / 2;
          expect(
            (Canvas canvas) => painter.paint(canvas, const Size(240, 30)),
            paints..rrect(
              rrect: .fromRectAndRadius(
                const Rect.fromLTWH(0, 0, 240, 30).inflate(offset),
                .circular(offset),
              ),
              color: highContrast ? null : theme.colors.focusRing,
              strokeWidth: width,
              style: .stroke,
            ),
          );
        },
      );
    }
  }
}
