import 'package:flutter_test/flutter_test.dart';
import 'package:just_ui_core/just_ui_core.dart';
import 'package:just_ui_core/src/components/avatar/just_avatar.dart';
import 'package:just_ui_core/src/components/badge/just_badge.dart';
import 'package:material_ui/material_ui.dart';

void main() {
  for (final JustThemePreset preset in JustThemePreset.values) {
    for (final Brightness brightness in Brightness.values) {
      testWidgets(
        'legacy badge and avatar presence use distinct monochrome glyphs in ${preset.name} ${brightness.name}',
        (WidgetTester tester) async {
          final JustThemeData theme = JustThemeData.inkAndPaper(
            preset: preset,
            brightness: brightness,
          );
          await tester.pumpWidget(
            MaterialApp(
              home: JustThemeProvider(
                lightTheme: theme,
                child: const Scaffold(
                  body: Column(
                    children: <Widget>[
                      JustBadge(
                        // ignore: deprecated_member_use_from_same_package, test legacy migration
                        color: .warning,
                      ),
                      JustAvatar(name: 'Ada Lovelace', statusDot: .away),
                    ],
                  ),
                ),
              ),
            ),
          );

          expect(find.text('Warning'), findsOneWidget);
          expect(
            tester.widget<Icon>(find.byIcon(Icons.warning_amber_rounded)).color,
            theme.colors.textPrimary,
          );
          expect(find.bySemanticsLabel(RegExp(r'\baway\b')), findsOneWidget);
          final Finder avatar = find.byType(JustAvatar);
          final BoxDecoration decoration =
              tester
                      .widget<Container>(
                        find
                            .descendant(
                              of: avatar,
                              matching: find.byType(Container),
                            )
                            .first,
                      )
                      .decoration!
                  as BoxDecoration;
          final Text initials = tester.widget<Text>(find.text('AL'));
          expect(initials.style?.color, theme.colors.textPrimary);
          expect(
            decoration.color,
            isIn(<Color>[
              theme.colors.sunken,
              theme.colors.borderSubtle,
              theme.colors.hoverFill,
            ]),
          );
          expect(
            theme.colors.textPrimary.isAccessibleAaaWith(decoration.color!),
            isTrue,
          );
        },
      );
    }
  }
}
