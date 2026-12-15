import 'dart:ui' show Color;

import 'package:flutter_test/flutter_test.dart';
import 'package:just_ui_tokens/just_ui_tokens.dart';

const Map<String, Color> _paletteNeutrals = <String, Color>{
  'n1000': JustBrandPalette.n1000,
  'n985': JustBrandPalette.n985,
  'n959': JustBrandPalette.n959,
  'n955': JustBrandPalette.n955,
  'n905': JustBrandPalette.n905,
  'n861': JustBrandPalette.n861,
  'n815': JustBrandPalette.n815,
  'n799': JustBrandPalette.n799,
  'n745': JustBrandPalette.n745,
  'n660': JustBrandPalette.n660,
  'n600': JustBrandPalette.n600,
  'n560': JustBrandPalette.n560,
  'n500': JustBrandPalette.n500,
  'n431': JustBrandPalette.n431,
  'n376': JustBrandPalette.n376,
  'n349': JustBrandPalette.n349,
  'n285': JustBrandPalette.n285,
  'n227': JustBrandPalette.n227,
  'n192': JustBrandPalette.n192,
  'n174': JustBrandPalette.n174,
  'n155': JustBrandPalette.n155,
  'n135': JustBrandPalette.n135,
};

void main() {
  test('OklchEngine rebuilds every neutral within 1 unit per channel', () {
    expect(JustBrandPalette.neutralLightness.length, equals(22));
    expect(
      JustBrandPalette.neutralLightness.keys.toSet(),
      equals(_paletteNeutrals.keys.toSet()),
    );

    const double warmHue = 80.0;
    const double warmChroma = 0.0035;

    for (final MapEntry<String, double> entry
        in JustBrandPalette.neutralLightness.entries) {
      final double chroma = entry.key == 'n1000' ? 0.0 : warmChroma;
      final Color rebuilt = OklchEngine.toColor(
        OklchColor(entry.value, chroma, warmHue),
      );
      final Color expected = _paletteNeutrals[entry.key]!;

      final int expectedArgb = expected.toARGB32();
      final int rebuiltArgb = rebuilt.toARGB32();
      for (final int shift in <int>[16, 8, 0]) {
        final int expectedChannel = (expectedArgb >> shift) & 0xFF;
        final int rebuiltChannel = (rebuiltArgb >> shift) & 0xFF;
        expect(
          (rebuiltChannel - expectedChannel).abs(),
          lessThanOrEqualTo(1),
          reason:
              'Channel shift=$shift drift at ${entry.key}: '
              'expected=$expectedChannel rebuilt=$rebuiltChannel',
        );
      }
    }
  });
}
