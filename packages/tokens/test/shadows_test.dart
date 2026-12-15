import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:just_ui_tokens/just_ui_tokens.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  group('Shadows Tokens Validation', () {
    test('Static shadow lists match Ink and Paper specification', () {
      expect(JustShadows.xs, isEmpty);
      expect(JustShadows.sm, isEmpty);
      expect(JustShadows.xsDark, isEmpty);
      expect(JustShadows.smDark, isEmpty);

      final Map<List<BoxShadow>, double> lightLevels =
          <List<BoxShadow>, double>{
            JustShadows.md: 4.0,
            JustShadows.lg: 10.0,
            JustShadows.xl: 20.0,
            JustShadows.xxl: 25.0,
          };
      final Color expectedLight = JustBrandPalette.n174.withValues(alpha: 0.06);
      for (final MapEntry<List<BoxShadow>, double> entry
          in lightLevels.entries) {
        expect(entry.key, hasLength(1));
        final BoxShadow shadow = entry.key.single;
        expect(shadow.offset, equals(Offset(0, entry.value)));
        expect(shadow.blurRadius, equals(entry.value * 2));
        expect(shadow.spreadRadius, equals(0.0));
        expect(shadow.color, equals(expectedLight));
      }

      final Map<List<BoxShadow>, double> darkLevels = <List<BoxShadow>, double>{
        JustShadows.mdDark: 4.0,
        JustShadows.lgDark: 10.0,
        JustShadows.xlDark: 20.0,
        JustShadows.xxlDark: 25.0,
      };
      final Color expectedDark = JustBrandPalette.n174.withValues(alpha: 0.40);
      for (final MapEntry<List<BoxShadow>, double> entry
          in darkLevels.entries) {
        expect(entry.key, hasLength(1));
        final BoxShadow shadow = entry.key.single;
        expect(shadow.offset, equals(Offset(0, entry.value)));
        expect(shadow.blurRadius, equals(entry.value * 2));
        expect(shadow.spreadRadius, equals(0.0));
        expect(shadow.color, equals(expectedDark));
      }
    });

    test('JustShadows.generate covers all 5 elevation interval branches across light and dark modes', () {
      const Color seed = Color(0xFF3B82F6);

      // elevation <= 1 branch (light & dark)
      final List<BoxShadow> elev1Light = JustShadows.generate(
        seedColor: seed,
        elevation: 1,
        isDark: false,
      );
      final List<BoxShadow> elev1Dark = JustShadows.generate(
        seedColor: seed,
        elevation: 1,
        isDark: true,
      );
      expect(elev1Light.length, equals(2));
      expect(elev1Dark.length, equals(2));

      // elevation <= 2 branch (light & dark)
      final List<BoxShadow> elev2Light = JustShadows.generate(
        seedColor: seed,
        elevation: 2,
        isDark: false,
      );
      final List<BoxShadow> elev2Dark = JustShadows.generate(
        seedColor: seed,
        elevation: 2,
        isDark: true,
      );
      expect(elev2Light.length, equals(2));
      expect(elev2Dark.length, equals(2));

      // elevation <= 4 branch (light & dark)
      final List<BoxShadow> elev4Light = JustShadows.generate(
        seedColor: seed,
        elevation: 4,
        isDark: false,
      );
      final List<BoxShadow> elev4Dark = JustShadows.generate(
        seedColor: seed,
        elevation: 4,
        isDark: true,
      );
      expect(elev4Light.length, equals(2));
      expect(elev4Dark.length, equals(2));

      // elevation <= 8 branch (light & dark)
      final List<BoxShadow> elev6Light = JustShadows.generate(
        seedColor: seed,
        elevation: 6,
        isDark: false,
      );
      final List<BoxShadow> elev6Dark = JustShadows.generate(
        seedColor: seed,
        elevation: 6,
        isDark: true,
      );
      expect(elev6Light.length, equals(2));
      expect(elev6Dark.length, equals(2));

      // elevation <= 16 branch (light & dark)
      final List<BoxShadow> elev12Light = JustShadows.generate(
        seedColor: seed,
        elevation: 12,
        isDark: false,
      );
      final List<BoxShadow> elev12Dark = JustShadows.generate(
        seedColor: seed,
        elevation: 12,
        isDark: true,
      );
      expect(elev12Light.length, equals(2));
      expect(elev12Dark.length, equals(2));

      // elevation > 16 branch (light & dark)
      final List<BoxShadow> elev24Light = JustShadows.generate(
        seedColor: seed,
        elevation: 24,
        isDark: false,
      );
      final List<BoxShadow> elev24Dark = JustShadows.generate(
        seedColor: seed,
        elevation: 24,
        isDark: true,
      );
      expect(elev24Light.length, equals(2));
      expect(elev24Dark.length, equals(2));
    });
  });
}
