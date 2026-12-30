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

    test('JustShadows.generate covers all 6 elevation interval branches across light and dark modes', () {
      const Color seed = Color(0xFF3B82F6);

      void expectPair({
        required double elevation,
        required bool isDark,
        required Offset keyOffset,
        required double keyBlur,
        required double keySpread,
        required Color keyColor,
        required Offset ambientOffset,
        required double ambientBlur,
        required double ambientSpread,
        required double ambientOpacity,
      }) {
        final List<BoxShadow> pair = JustShadows.generate(
          seedColor: seed,
          elevation: elevation,
          isDark: isDark,
        );
        expect(pair, hasLength(2));
        expect(
          pair[0],
          equals(
            BoxShadow(
              offset: keyOffset,
              blurRadius: keyBlur,
              spreadRadius: keySpread,
              color: keyColor,
            ),
          ),
        );
        expect(
          pair[1],
          equals(
            BoxShadow(
              offset: ambientOffset,
              blurRadius: ambientBlur,
              spreadRadius: ambientSpread,
              color: seed.withValues(alpha: ambientOpacity),
            ),
          ),
        );
      }

      // elevation <= 1 branch (light & dark)
      expectPair(
        elevation: 1,
        isDark: false,
        keyOffset: const Offset(0, 1),
        keyBlur: 2.0,
        keySpread: 0.0,
        keyColor: const Color(0x0D000000),
        ambientOffset: Offset.zero,
        ambientBlur: 1.0,
        ambientSpread: 0.0,
        ambientOpacity: 0.04,
      );
      expectPair(
        elevation: 1,
        isDark: true,
        keyOffset: const Offset(0, 1),
        keyBlur: 2.0,
        keySpread: 0.0,
        keyColor: const Color(0x33000000),
        ambientOffset: Offset.zero,
        ambientBlur: 1.0,
        ambientSpread: 0.0,
        ambientOpacity: 0.12,
      );

      // elevation <= 2 branch (light & dark)
      expectPair(
        elevation: 2,
        isDark: false,
        keyOffset: const Offset(0, 2),
        keyBlur: 4.0,
        keySpread: 0.0,
        keyColor: const Color(0x14000000),
        ambientOffset: const Offset(0, 1),
        ambientBlur: 2.0,
        ambientSpread: 0.0,
        ambientOpacity: 0.06,
      );
      expectPair(
        elevation: 2,
        isDark: true,
        keyOffset: const Offset(0, 2),
        keyBlur: 4.0,
        keySpread: 0.0,
        keyColor: const Color(0x3D000000),
        ambientOffset: const Offset(0, 1),
        ambientBlur: 2.0,
        ambientSpread: 0.0,
        ambientOpacity: 0.16,
      );

      // elevation <= 4 branch (light & dark)
      expectPair(
        elevation: 4,
        isDark: false,
        keyOffset: const Offset(0, 4),
        keyBlur: 6.0,
        keySpread: -1.0,
        keyColor: const Color(0x1A000000),
        ambientOffset: const Offset(0, 2),
        ambientBlur: 4.0,
        ambientSpread: -1.0,
        ambientOpacity: 0.08,
      );
      expectPair(
        elevation: 4,
        isDark: true,
        keyOffset: const Offset(0, 4),
        keyBlur: 6.0,
        keySpread: -1.0,
        keyColor: const Color(0x40000000),
        ambientOffset: const Offset(0, 2),
        ambientBlur: 4.0,
        ambientSpread: -1.0,
        ambientOpacity: 0.20,
      );

      // elevation <= 8 branch (light & dark)
      expectPair(
        elevation: 6,
        isDark: false,
        keyOffset: const Offset(0, 10),
        keyBlur: 15.0,
        keySpread: -3.0,
        keyColor: const Color(0x1A000000),
        ambientOffset: const Offset(0, 4),
        ambientBlur: 6.0,
        ambientSpread: -2.0,
        ambientOpacity: 0.10,
      );
      expectPair(
        elevation: 6,
        isDark: true,
        keyOffset: const Offset(0, 10),
        keyBlur: 15.0,
        keySpread: -3.0,
        keyColor: const Color(0x4D000000),
        ambientOffset: const Offset(0, 4),
        ambientBlur: 6.0,
        ambientSpread: -2.0,
        ambientOpacity: 0.24,
      );

      // elevation <= 16 branch (light & dark)
      expectPair(
        elevation: 12,
        isDark: false,
        keyOffset: const Offset(0, 20),
        keyBlur: 25.0,
        keySpread: -5.0,
        keyColor: const Color(0x1A000000),
        ambientOffset: const Offset(0, 10),
        ambientBlur: 10.0,
        ambientSpread: -5.0,
        ambientOpacity: 0.12,
      );
      expectPair(
        elevation: 12,
        isDark: true,
        keyOffset: const Offset(0, 20),
        keyBlur: 25.0,
        keySpread: -5.0,
        keyColor: const Color(0x59000000),
        ambientOffset: const Offset(0, 10),
        ambientBlur: 10.0,
        ambientSpread: -5.0,
        ambientOpacity: 0.28,
      );

      // elevation > 16 branch (light & dark)
      expectPair(
        elevation: 24,
        isDark: false,
        keyOffset: const Offset(0, 25),
        keyBlur: 50.0,
        keySpread: -12.0,
        keyColor: const Color(0x40000000),
        ambientOffset: const Offset(0, 12),
        ambientBlur: 24.0,
        ambientSpread: -6.0,
        ambientOpacity: 0.15,
      );
      expectPair(
        elevation: 24,
        isDark: true,
        keyOffset: const Offset(0, 25),
        keyBlur: 50.0,
        keySpread: -12.0,
        keyColor: const Color(0x80000000),
        ambientOffset: const Offset(0, 12),
        ambientBlur: 24.0,
        ambientSpread: -6.0,
        ambientOpacity: 0.32,
      );
    });

    test('JustShadows.generate guards negative, boundary, NaN, and infinite elevations', () {
      const Color seed = Color(0xFF3B82F6);
      final List<BoxShadow> lowest = JustShadows.generate(
        seedColor: seed,
        elevation: 1,
      );
      final List<BoxShadow> elev2 = JustShadows.generate(
        seedColor: seed,
        elevation: 2,
      );
      final List<BoxShadow> elev16 = JustShadows.generate(
        seedColor: seed,
        elevation: 16,
      );
      final List<BoxShadow> highest = JustShadows.generate(
        seedColor: seed,
        elevation: 24,
      );

      expect(
        JustShadows.generate(seedColor: seed, elevation: -5),
        equals(lowest),
      );
      expect(
        JustShadows.generate(seedColor: seed, elevation: 1.4),
        equals(lowest),
      );
      expect(
        JustShadows.generate(seedColor: seed, elevation: 1.5),
        equals(elev2),
      );
      expect(
        JustShadows.generate(seedColor: seed, elevation: 16.4),
        equals(elev16),
      );
      expect(
        JustShadows.generate(seedColor: seed, elevation: 16.5),
        equals(highest),
      );
      expect(
        JustShadows.generate(seedColor: seed, elevation: double.nan),
        equals(lowest),
      );
      expect(
        JustShadows.generate(
          seedColor: seed,
          elevation: double.negativeInfinity,
        ),
        equals(lowest),
      );
      expect(
        JustShadows.generate(seedColor: seed, elevation: double.infinity),
        equals(highest),
      );
      expect(
        JustShadows.generate(seedColor: seed, elevation: 1e308),
        equals(highest),
      );
    });
  });
}
