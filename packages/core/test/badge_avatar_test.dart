import 'package:flutter_test/flutter_test.dart';
import 'package:just_ui_core/just_ui_core.dart';
import 'package:just_ui_core/src/components/avatar/just_avatar.dart';
import 'package:just_ui_core/src/components/avatar/just_avatar_group.dart';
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

  testWidgets('JustAvatarGroup renders +remaining instead of +', (
    WidgetTester tester,
  ) async {
    await tester.pumpWidget(
      MaterialApp(
        home: JustThemeProvider(
          lightTheme: .light,
          child: const Scaffold(
            body: JustAvatarGroup(
              maxDisplay: 2,
              avatars: <JustAvatar>[
                JustAvatar(name: 'Ada Lovelace'),
                JustAvatar(name: 'Grace Hopper'),
                JustAvatar(name: 'Alan Turing'),
                JustAvatar(name: 'Edsger Dijkstra'),
                JustAvatar(name: 'Barbara Liskov'),
              ],
            ),
          ),
        ),
      ),
    );

    expect(find.text('+3'), findsOneWidget);
  });

  testWidgets(
    'JustBadge dismiss is focusable >=24x24 button and pulsing dot honors disableAnimations',
    (WidgetTester tester) async {
      int dismissed = 0;
      final SemanticsHandle semantics = tester.ensureSemantics();
      try {
        await tester.pumpWidget(
          MaterialApp(
            home: MediaQuery(
              data: const MediaQueryData(disableAnimations: true),
              child: JustThemeProvider(
                lightTheme: .light,
                child: Scaffold(
                  body: Column(
                    children: <Widget>[
                      JustBadge(label: 'Tag', onDismiss: () => dismissed++),
                      const JustBadge.dot(pulse: true),
                    ],
                  ),
                ),
              ),
            ),
          ),
        );
        await tester.pumpAndSettle();

        expect(tester.binding.transientCallbackCount, 0);
        final Finder closeIcon = find.byIcon(Icons.close);
        final Size closeSize = tester.getSize(closeIcon);
        expect(closeSize.width, greaterThanOrEqualTo(24.0));
        expect(closeSize.height, greaterThanOrEqualTo(24.0));
        expect(
          tester
              .getSemantics(closeIcon)
              .getSemanticsData()
              .flagsCollection
              .isButton,
          isTrue,
        );
        await tester.tap(closeIcon);
        expect(dismissed, 1);
      } finally {
        semantics.dispose();
      }
    },
  );

  testWidgets(
    'JustAvatar square uses preset radius and flips statusDot in RTL',
    (WidgetTester tester) async {
      final JustThemeData neo = JustThemeData.neobrutalismLight;
      await tester.pumpWidget(
        MaterialApp(
          home: Directionality(
            textDirection: .rtl,
            child: JustThemeProvider(
              lightTheme: neo,
              child: const Scaffold(
                body: JustAvatar(
                  name: 'Ada Lovelace',
                  shape: .rounded,
                  statusDot: .online,
                ),
              ),
            ),
          ),
        ),
      );

      final BoxDecoration deco =
          tester
                  .widget<Container>(
                    find
                        .descendant(
                          of: find.byType(JustAvatar),
                          matching: find.byType(Container),
                        )
                        .first,
                  )
                  .decoration!
              as BoxDecoration;
      expect(
        deco.borderRadius,
        neo.presetTokens.resolveBorderRadius(neo.radius),
      );

      final Rect avatarRect = tester.getRect(find.byType(JustAvatar));
      final Rect dotRect = tester.getRect(
        find.bySemanticsLabel(RegExp(r'\bonline\b')),
      );
      expect(dotRect.left, closeTo(avatarRect.left, 1.0));
    },
  );
}
