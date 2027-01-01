// GENERATED FILE. Do not edit. Source: packages/tokens/design/ink_and_paper.tokens.json. Regenerate: dart run tools/generate_tokens.dart
part of 'preset_tokens.dart';

enum _InkPaperPart {
  containerBorder,
  controlBorder,
  primaryBg,
  primaryBorder,
  primaryFg,
  secondaryBg,
  secondaryBorder,
  selectedBg,
  selectedFg,
  shadowColor,
}

Color _presetPart(String preset, _InkPaperPart part, JustColorScheme colors) =>
    switch ((preset, part)) {
      ('default', .containerBorder) => colors.borderSubtle,
      ('default', .controlBorder) => colors.borderControl,
      ('default', .primaryBg) => colors.inverse,
      ('default', .primaryBorder) => colors.inverse,
      ('default', .primaryFg) => colors.onInverse,
      ('default', .secondaryBg) => const Color(0x00000000),
      ('default', .secondaryBorder) => colors.borderControl,
      ('default', .selectedBg) => colors.inverse,
      ('default', .selectedFg) => colors.onInverse,
      ('default', .shadowColor) => colors.textPrimary,
      ('neobrutalism', .containerBorder) => colors.textPrimary,
      ('neobrutalism', .controlBorder) => colors.textPrimary,
      ('neobrutalism', .primaryBg) => colors.surface,
      ('neobrutalism', .primaryBorder) => colors.textPrimary,
      ('neobrutalism', .primaryFg) => colors.textPrimary,
      ('neobrutalism', .secondaryBg) => const Color(0x00000000),
      ('neobrutalism', .secondaryBorder) => colors.textPrimary,
      ('neobrutalism', .selectedBg) => colors.inverse,
      ('neobrutalism', .selectedFg) => colors.onInverse,
      ('neobrutalism', .shadowColor) => colors.textPrimary,
      _ => throw ArgumentError.value(preset, 'preset'),
    };

JustPresetParts _generatedPresetParts(String preset, JustColorScheme colors) =>
    JustPresetParts(
      containerBorder: _presetPart(preset, .containerBorder, colors),
      controlBorder: _presetPart(preset, .controlBorder, colors),
      primaryBg: _presetPart(preset, .primaryBg, colors),
      primaryBorder: _presetPart(preset, .primaryBorder, colors),
      primaryFg: _presetPart(preset, .primaryFg, colors),
      secondaryBg: _presetPart(preset, .secondaryBg, colors),
      secondaryBorder: _presetPart(preset, .secondaryBorder, colors),
      selectedBg: _presetPart(preset, .selectedBg, colors),
      selectedFg: _presetPart(preset, .selectedFg, colors),
      shadowColor: _presetPart(preset, .shadowColor, colors),
    );
