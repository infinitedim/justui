import 'package:flutter/widgets.dart';
import 'package:just_ui_tokens/just_ui_tokens.dart';

import 'preset_tokens.dart';
import 'schemes/radius_scheme.dart';
import 'schemes/shadow_scheme.dart';
import 'schemes/spacing_scheme.dart';
import 'schemes/typography_scheme.dart';
import 'tint.dart';

export 'schemes/radius_scheme.dart';
export 'schemes/shadow_scheme.dart';
export 'schemes/spacing_scheme.dart';
export 'schemes/typography_scheme.dart';
export 'tint.dart';

// ==========================================
// --- JustThemeData ---
// ==========================================

/// Aggregated theme configuration class containing all sub-schemes.
///
/// Converts token values into Material [ThemeData]. Caches the created
/// [ThemeData] instance to prevent recalculation overhead.
class const JustThemeData({
  /// Semantic color roles for this theme.
  required final JustColorScheme colors,

  /// Typography scale and font configuration.
  final JustTypographyScheme typography = const DefaultTypographyScheme(),

  /// Spacing scale configuration.
  final JustSpacingScheme spacing = const DefaultSpacingScheme(),

  /// Corner radius configuration.
  final JustRadiusScheme radius = const DefaultRadiusScheme(),

  /// Box shadow scheme configuration.
  required final JustShadowScheme shadows,

  /// Motion profile for animations and transitions.
  final JustMotionProfile animations = .standard,

  /// Active visual preset.
  final JustThemePreset preset = .default_,

  /// Color space engine preference.
  final JustColorSpaceEngine colorSpace = .hsl,
}) {
  /// Resolved preset-specific visual token implementation.
  /// Convenience accessor equivalent to `preset.tokens`.
  JustPresetTokens get presetTokens => preset.tokens;

  /// Default pre-built light theme.
  static final JustThemeData light = inkAndPaper(brightness: .light);

  /// Default pre-built dark theme.
  static final JustThemeData dark = inkAndPaper(brightness: .dark);

  /// Pre-built neobrutalism light theme.
  static final JustThemeData neobrutalismLight = inkAndPaper(
    brightness: .light,
    preset: .neobrutalism,
  );

  /// Pre-built neobrutalism dark theme.
  static final JustThemeData neobrutalismDark = inkAndPaper(
    brightness: .dark,
    preset: .neobrutalism,
  );

  /// Resolves the shadow offset based on [presetTokens].
  Offset get shadowOffset => presetTokens.shadowOffset;

  /// Resolves [baseShadows] for the current preset and press state.
  List<BoxShadow> resolveShadows(
    List<BoxShadow> baseShadows, {
    required bool isPressed,
  }) => presetTokens.resolvePressedShadows(baseShadows, isPressed: isPressed);

  /// Builds the interactive press effect wrapper widget matching the active preset.
  ///
  /// In default mode, applies a smooth scale animation.
  /// In neobrutalism mode, translates the widget down/right by [shadowOffset]
  /// to align with the collapsed shadow.
  ///
  /// This is a convenience wrapper around [JustPresetTokens.buildPressEffect]
  /// that supplies this theme's [animations]; both APIs share one
  /// implementation per preset.
  Widget buildPressEffect({
    required Widget child,
    required bool isPressed,
    double scaleFactor = 0.97,
    Offset? translationOffset,
  }) {
    return presetTokens.buildPressEffect(
      child: child,
      isPressed: isPressed,
      animations: animations,
      customOffset: translationOffset,
      customScale: scaleFactor,
    );
  }

  /// Builds an Ink and Paper [JustThemeData] configuration for [brightness],
  /// [preset], and [tint].
  ///
  /// When [tint] equals [JustTint.warm], uses the generated compile-time
  /// constant [JustColors] schemes with zero runtime color math. For any other
  /// tint, rebuilds the neutral scale once from [JustBrandPalette.neutralLightness]
  /// via [OklchEngine] while keeping `n1000` at zero chroma and leaving status
  /// colors unchanged.
  static JustThemeData inkAndPaper({
    required Brightness brightness,
    JustThemePreset preset = .default_,
    JustTint tint = .warm,
    JustTypographyScheme typography = const DefaultTypographyScheme(),
    JustSpacingScheme spacing = const DefaultSpacingScheme(),
    JustRadiusScheme radius = const DefaultRadiusScheme(),
    JustMotionProfile? animations,
    JustColorSpaceEngine colorSpace = .oklch,
  }) {
    final JustPresetTokens tokens = preset.tokens;
    final JustColorScheme colors = _resolveInkAndPaperColors(
      brightness: brightness,
      tint: tint,
    );

    return JustThemeData(
      colors: colors,
      typography: typography,
      spacing: spacing,
      radius: radius,
      shadows: tokens.buildShadowScheme(colors, brightness),
      animations: animations ?? tokens.defaultMotion,
      preset: preset,
      colorSpace: colorSpace,
    );
  }

  static JustColorScheme _resolveInkAndPaperColors({
    required Brightness brightness,
    required JustTint tint,
  }) {
    if (tint == JustTint.warm) {
      return brightness == .dark ? JustColors.dark() : JustColors.light();
    }

    final JustTint safeTint = JustTint.clamped(
      hue: tint.hue,
      chroma: tint.chroma,
    );
    if (safeTint == JustTint.warm) {
      return brightness == .dark ? JustColors.dark() : JustColors.light();
    }

    final Map<String, Color> neutrals = <String, Color>{
      for (final MapEntry<String, double> entry
          in JustBrandPalette.neutralLightness.entries)
        entry.key: entry.key == 'n1000'
            ? JustBrandPalette.n1000
            : OklchEngine.toColor(
                OklchColor(entry.value, safeTint.chroma, safeTint.hue),
              ),
    };
    Color step(String name) => neutrals[name]!;

    return switch (brightness) {
      .light => _inkAndPaperLightRoles(step),
      .dark => _inkAndPaperDarkRoles(step),
    };
  }

  static JustColorScheme _inkAndPaperLightRoles(Color Function(String) step) {
    return CustomColorScheme.roles(
      canvas: step('n985'),
      surface: step('n1000'),
      raised: step('n1000'),
      sunken: step('n959'),
      hoverFill: step('n959'),
      scrim: step('n174').withValues(alpha: 0.48),
      selection: step('n905'),
      textPrimary: step('n174'),
      textSecondary: step('n376'),
      textTertiary: step('n431'),
      textDisabled: step('n660'),
      onInverse: step('n985'),
      borderSubtle: step('n905'),
      borderControl: step('n600'),
      focusRing: step('n174'),
      inverse: step('n174'),
      inverseHover: step('n285'),
      inversePressed: step('n349'),
      error: JustBrandPalette.errorLight,
      errorHover: JustBrandPalette.errorHoverLight,
      errorTint: JustBrandPalette.errorTintLight,
      success: JustBrandPalette.successLight,
      successTint: JustBrandPalette.successTintLight,
      warning: JustBrandPalette.warningLight,
      warningTint: JustBrandPalette.warningTintLight,
    );
  }

  static JustColorScheme _inkAndPaperDarkRoles(Color Function(String) step) {
    return CustomColorScheme.roles(
      canvas: step('n155'),
      surface: step('n192'),
      raised: step('n227'),
      sunken: step('n135'),
      hoverFill: step('n227'),
      scrim: step('n135').withValues(alpha: 0.72),
      selection: step('n349'),
      textPrimary: step('n955'),
      textSecondary: step('n815'),
      textTertiary: step('n745'),
      textDisabled: step('n500'),
      onInverse: step('n155'),
      borderSubtle: step('n285'),
      borderControl: step('n560'),
      focusRing: step('n955'),
      inverse: step('n955'),
      inverseHover: step('n861'),
      inversePressed: step('n799'),
      error: JustBrandPalette.errorDark,
      errorHover: JustBrandPalette.errorHoverDark,
      errorTint: JustBrandPalette.errorTintDark,
      success: JustBrandPalette.successDark,
      successTint: JustBrandPalette.successTintDark,
      warning: JustBrandPalette.warningDark,
      warningTint: JustBrandPalette.warningTintDark,
    );
  }

  /// Generates an Ink and Paper [JustThemeData] by mapping [seedColor]'s OKLCH
  /// hue to a [JustTint] (Option D).
  ///
  /// Seeds with OKLCH chroma below `0.02` map to [JustTint.warm]; all other
  /// seeds keep their OKLCH hue with chroma `0.0035`. [colorSpace] is accepted
  /// for compatibility and ignored for color output.
  @Deprecated('Use JustThemeData.inkAndPaper')
  static JustThemeData fromSeed(
    Color seedColor, {
    bool isDark = false,
    JustTypographyScheme typography = const DefaultTypographyScheme(),
    JustSpacingScheme spacing = const DefaultSpacingScheme(),
    JustRadiusScheme radius = const DefaultRadiusScheme(),
    JustMotionProfile animations = .standard,
    JustThemePreset preset = .default_,
    JustColorSpaceEngine colorSpace = .hsl,
  }) {
    assert(seedColor.a == 1.0, 'Seed color must be fully opaque');

    final OklchColor oklch = OklchEngine.fromColor(seedColor);
    final JustTint tint = oklch.c < 0.02
        ? JustTint.warm
        : JustTint.clamped(hue: oklch.h);
    final JustMotionProfile resolvedAnimations = animations == .standard
        ? preset.tokens.defaultMotion
        : animations;

    return inkAndPaper(
      brightness: isDark ? .dark : .light,
      preset: preset,
      tint: tint,
      typography: typography,
      spacing: spacing,
      radius: radius,
      animations: resolvedAnimations,
    );
  }

  /// Returns a copy of this theme with high-contrast color overrides applied.
  ///
  /// Preserves [colors.canvas], [colors.surface], [colors.raised],
  /// [colors.sunken], and status colors while collapsing secondary/tertiary text,
  /// border hierarchy, and inverse interaction states (`02-design-spec.md` section 5.6).
  JustThemeData applyHighContrastOverrides() {
    final CustomColorScheme updatedColors = CustomColorScheme.roles(
      canvas: colors.canvas,
      surface: colors.surface,
      raised: colors.raised,
      sunken: colors.sunken,
      hoverFill: colors.hoverFill,
      scrim: colors.scrim,
      selection: colors.selection,
      textPrimary: colors.textPrimary,
      textSecondary: colors.textPrimary,
      textTertiary: colors.textPrimary,
      textDisabled: colors.textDisabled,
      onInverse: colors.onInverse,
      borderSubtle: colors.borderControl,
      borderControl: colors.textPrimary,
      focusRing: colors.focusRing,
      inverse: colors.inverse,
      inverseHover: colors.inverse,
      inversePressed: colors.inverse,
      error: colors.error,
      errorHover: colors.errorHover,
      errorTint: colors.errorTint,
      success: colors.success,
      successTint: colors.successTint,
      warning: colors.warning,
      warningTint: colors.warningTint,
    );

    return copyWith(colors: updatedColors);
  }

  /// Creates a copy of this theme with the given fields replaced by new values.
  JustThemeData copyWith({
    JustColorScheme? colors,
    JustTypographyScheme? typography,
    JustSpacingScheme? spacing,
    JustRadiusScheme? radius,
    JustShadowScheme? shadows,
    JustMotionProfile? animations,
    JustThemePreset? preset,
    JustColorSpaceEngine? colorSpace,
  }) {
    return JustThemeData(
      colors: colors ?? this.colors,
      typography: typography ?? this.typography,
      spacing: spacing ?? this.spacing,
      radius: radius ?? this.radius,
      shadows: shadows ?? this.shadows,
      animations: animations ?? this.animations,
      preset: preset ?? this.preset,
      colorSpace: colorSpace ?? this.colorSpace,
    );
  }

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is JustThemeData &&
          runtimeType == other.runtimeType &&
          colors == other.colors &&
          typography == other.typography &&
          spacing == other.spacing &&
          radius == other.radius &&
          shadows == other.shadows &&
          animations == other.animations &&
          identical(other.preset, preset) &&
          colorSpace == other.colorSpace;

  @override
  int get hashCode => Object.hash(
    colors,
    typography,
    spacing,
    radius,
    shadows,
    animations,
    preset,
    colorSpace,
  );
}
