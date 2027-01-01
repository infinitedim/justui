// GENERATED FILE. Do not edit. Source: packages/tokens/design/ink_and_paper.tokens.json. Regenerate: dart run tools/generate_tokens.dart
part of 'theme_data.dart';

JustColorScheme _warmInkAndPaperRoles(String preset, Brightness brightness) =>
    switch ((preset, brightness)) {
      (_, .light) => JustColors.light(),
      (_, .dark) => JustColors.dark(),
    };

JustColorScheme _inkAndPaperLightRoles(
  String preset,
  Color Function(String) step,
) => CustomColorScheme.roles(
  borderControl: step('n600'),
  borderSubtle: step('n905'),
  canvas: step('n985'),
  error: JustBrandPalette.errorLight,
  errorHover: JustBrandPalette.errorHoverLight,
  errorTint: JustBrandPalette.errorTintLight,
  focusRing: step('n174'),
  hoverFill: step('n959'),
  inverse: step('n174'),
  inverseHover: step('n285'),
  inversePressed: step('n349'),
  onInverse: step('n985'),
  raised: step('n1000'),
  scrim: step('n174').withValues(alpha: 0.48),
  selection: step('n905'),
  success: JustBrandPalette.successLight,
  successTint: JustBrandPalette.successTintLight,
  sunken: step('n959'),
  surface: step('n1000'),
  textDisabled: step('n660'),
  textPrimary: step('n174'),
  textSecondary: step('n376'),
  textTertiary: step('n431'),
  warning: JustBrandPalette.warningLight,
  warningTint: JustBrandPalette.warningTintLight,
);

JustColorScheme _inkAndPaperDarkRoles(
  String preset,
  Color Function(String) step,
) => CustomColorScheme.roles(
  borderControl: step('n560'),
  borderSubtle: step('n285'),
  canvas: step('n155'),
  error: JustBrandPalette.errorDark,
  errorHover: JustBrandPalette.errorHoverDark,
  errorTint: JustBrandPalette.errorTintDark,
  focusRing: step('n955'),
  hoverFill: step('n227'),
  inverse: step('n955'),
  inverseHover: step('n861'),
  inversePressed: step('n799'),
  onInverse: step('n155'),
  raised: step('n227'),
  scrim: step('n135').withValues(alpha: 0.72),
  selection: step('n349'),
  success: JustBrandPalette.successDark,
  successTint: JustBrandPalette.successTintDark,
  sunken: step('n135'),
  surface: step('n192'),
  textDisabled: step('n500'),
  textPrimary: step('n955'),
  textSecondary: step('n815'),
  textTertiary: step('n745'),
  warning: JustBrandPalette.warningDark,
  warningTint: JustBrandPalette.warningTintDark,
);
