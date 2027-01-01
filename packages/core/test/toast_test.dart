import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:just_ui_core/just_ui_core.dart';
import 'package:just_ui_core/src/components/toast/just_toast.dart';
import 'package:just_ui_core/src/components/toast/just_toast_variants.dart';
import 'package:material_ui/material_ui.dart' show Icons, MaterialApp, Scaffold;

void main() {
  for (final JustThemePreset preset in JustThemePreset.values) {
    for (final Brightness brightness in Brightness.values) {
      testWidgets('Toast separates status from body ($preset, $brightness)', (
        WidgetTester tester,
      ) async {
        final JustThemeData theme = JustThemeData.inkAndPaper(
          preset: preset,
          brightness: brightness,
        );
        final JustColorScheme colors = theme.colors;

        for (final ToastVariant variant in ToastVariant.values) {
          final (
            Color background,
            Color title,
            IconData icon,
          ) = switch (variant) {
            .info => (colors.raised, colors.textPrimary, Icons.info_outline),
            .success => (
              colors.successTint,
              colors.success,
              Icons.check_circle_outline,
            ),
            .warning => (
              colors.warningTint,
              colors.warning,
              Icons.warning_amber_outlined,
            ),
            .error => (colors.errorTint, colors.error, Icons.cancel_outlined),
          };

          await tester.pumpWidget(
            JustThemeProvider(
              lightTheme: theme,
              child: MaterialApp(
                home: Scaffold(
                  body: JustToastSurface(
                    message: 'Title',
                    description: 'Details',
                    variant: variant,
                    showCloseButton: false,
                  ),
                ),
              ),
            ),
          );

          final Finder toast = find.byType(JustToastSurface);
          final Container container = tester.widget<Container>(
            find.descendant(of: toast, matching: find.byType(Container)).first,
          );
          final BoxDecoration decoration =
              container.decoration! as BoxDecoration;
          expect(decoration.color, background);
          expect(
            decoration.border,
            Border.all(
              color: preset.tokens.resolveContainerBorderColor(colors),
              width: preset.tokens.containerBorderWidth,
            ),
          );
          expect(tester.widget<Icon>(find.byIcon(icon)).color, title);
          expect(tester.widget<Text>(find.text('Title')).style?.color, title);
          expect(
            tester.widget<Text>(find.text('Details')).style?.color,
            colors.textPrimary,
          );
        }
      });
    }
  }
}
