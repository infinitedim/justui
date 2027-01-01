import 'package:flutter/foundation.dart';
import 'package:flutter/painting.dart';
import 'package:just_ui_tokens/just_ui_tokens.dart';

/// Defines the box shadow elevation configurations for a theme.
abstract final class JustShadowScheme {
  /// Base constructor.
  const JustShadowScheme();

  /// Extra small shadow.
  List<BoxShadow> get xs;

  /// Small shadow.
  List<BoxShadow> get sm;

  /// Medium shadow.
  List<BoxShadow> get md;

  /// Large shadow.
  List<BoxShadow> get lg;

  /// Extra large shadow.
  List<BoxShadow> get xl;

  /// Double extra large shadow.
  List<BoxShadow> get xxl;

  @override
  bool operator ==(Object other) {
    if (identical(this, other)) return true;
    return other is JustShadowScheme &&
        listEquals(other.xs, xs) &&
        listEquals(other.sm, sm) &&
        listEquals(other.md, md) &&
        listEquals(other.lg, lg) &&
        listEquals(other.xl, xl) &&
        listEquals(other.xxl, xxl);
  }

  @override
  int get hashCode {
    return Object.hash(
      .hashAll(xs),
      .hashAll(sm),
      .hashAll(md),
      .hashAll(lg),
      .hashAll(xl),
      .hashAll(xxl),
    );
  }
}

/// Ink and Paper shadow scheme using dark ink in both brightness modes.
///
/// Levels `xs` and `sm` are flat (empty); `md` through `xxl` emit a single ink
/// layer at 6% alpha of [colors.textPrimary] in light mode or
/// [JustBrandPalette.inkShadowDark] (40% `#11100f`) in dark mode, matching
/// [JustShadows] and CSS `--ip-ink-shadow`, with blur radius equal to twice the
/// elevation and zero spread (`02-design-spec.md` section 7).
final class const InkShadowScheme(
  /// Active semantic color scheme supplying [JustColorScheme.textPrimary] in light mode.
  final JustColorScheme colors,

  /// Active brightness controlling shadow ink and opacity (6% light, 40% dark).
  final Brightness brightness,
) extends JustShadowScheme {
  List<BoxShadow> _layer(double elevation) => <BoxShadow>[
    BoxShadow(
      // Dark mode uses fixed dark ink instead of inverted light textPrimary so
      // elevated surfaces cast a drop shadow instead of a bright glow.
      color: brightness == .dark
          ? JustBrandPalette.inkShadowDark
          : colors.textPrimary.withValues(alpha: 0.06),
      offset: Offset(0.0, elevation),
      blurRadius: elevation * 2.0,
      spreadRadius: 0.0,
    ),
  ];

  @override
  List<BoxShadow> get xs => const <BoxShadow>[];

  @override
  List<BoxShadow> get sm => const <BoxShadow>[];

  @override
  List<BoxShadow> get md => _layer(4.0);

  @override
  List<BoxShadow> get lg => _layer(10.0);

  @override
  List<BoxShadow> get xl => _layer(20.0);

  @override
  List<BoxShadow> get xxl => _layer(25.0);

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is InkShadowScheme &&
          colors == other.colors &&
          brightness == other.brightness;

  @override
  int get hashCode => Object.hash(colors, brightness);
}

/// Legacy default light shadow scheme.
@Deprecated('Use InkShadowScheme instead. Removed in the next minor release.')
final class DefaultShadowSchemeLight extends JustShadowScheme {
  /// Creates a legacy light shadow scheme.
  const DefaultShadowSchemeLight();

  @override
  List<BoxShadow> get xs => JustShadows.xs;
  @override
  List<BoxShadow> get sm => JustShadows.sm;
  @override
  List<BoxShadow> get md => JustShadows.md;
  @override
  List<BoxShadow> get lg => JustShadows.lg;
  @override
  List<BoxShadow> get xl => JustShadows.xl;
  @override
  List<BoxShadow> get xxl => JustShadows.xxl;

  @override
  bool operator ==(Object other) =>
      identical(this, other) || other is DefaultShadowSchemeLight;

  @override
  int get hashCode => const Symbol('DefaultShadowSchemeLight').hashCode;
}

/// Legacy default dark shadow scheme.
@Deprecated('Use InkShadowScheme instead. Removed in the next minor release.')
final class DefaultShadowSchemeDark extends JustShadowScheme {
  /// Creates a legacy dark shadow scheme.
  const DefaultShadowSchemeDark();

  @override
  List<BoxShadow> get xs => JustShadows.xsDark;
  @override
  List<BoxShadow> get sm => JustShadows.smDark;
  @override
  List<BoxShadow> get md => JustShadows.mdDark;
  @override
  List<BoxShadow> get lg => JustShadows.lgDark;
  @override
  List<BoxShadow> get xl => JustShadows.xlDark;
  @override
  List<BoxShadow> get xxl => JustShadows.xxlDark;

  @override
  bool operator ==(Object other) =>
      identical(this, other) || other is DefaultShadowSchemeDark;

  @override
  int get hashCode => const Symbol('DefaultShadowSchemeDark').hashCode;
}

/// Legacy brand-tinted dual-layer shadow scheme.
@Deprecated('Use InkShadowScheme instead. Removed in the next minor release.')
final class const TintedShadowScheme({
  /// Seed color used for ambient shadow tinting.
  required final Color seedColor,

  /// Whether dark-mode shadow opacities are applied.
  required final bool isDark,
}) extends JustShadowScheme {
  @override
  List<BoxShadow> get xs =>
      JustShadows.generate(seedColor: seedColor, elevation: 1, isDark: isDark);
  @override
  List<BoxShadow> get sm =>
      JustShadows.generate(seedColor: seedColor, elevation: 2, isDark: isDark);
  @override
  List<BoxShadow> get md =>
      JustShadows.generate(seedColor: seedColor, elevation: 4, isDark: isDark);
  @override
  List<BoxShadow> get lg =>
      JustShadows.generate(seedColor: seedColor, elevation: 8, isDark: isDark);
  @override
  List<BoxShadow> get xl =>
      JustShadows.generate(seedColor: seedColor, elevation: 16, isDark: isDark);
  @override
  List<BoxShadow> get xxl =>
      JustShadows.generate(seedColor: seedColor, elevation: 24, isDark: isDark);

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is TintedShadowScheme &&
          seedColor == other.seedColor &&
          isDark == other.isDark;

  @override
  int get hashCode => Object.hash(seedColor, isDark);
}

/// Neobrutalism flat solid offset shadow scheme (`02-design-spec.md` section 7).
final class const NeobrutalismShadowScheme({
  /// Solid ink color painted for all shadow offsets (`textPrimary` in Ink and Paper).
  final Color shadowColor = JustBrandPalette.n174,
}) extends JustShadowScheme {
  List<BoxShadow> _offset(double depth) => <BoxShadow>[
    BoxShadow(
      color: shadowColor,
      offset: Offset(depth, depth),
      blurRadius: 0.0,
    ),
  ];

  @override
  List<BoxShadow> get xs => _offset(2.0);
  @override
  List<BoxShadow> get sm => _offset(4.0);
  @override
  List<BoxShadow> get md => _offset(6.0);
  @override
  List<BoxShadow> get lg => _offset(8.0);
  @override
  List<BoxShadow> get xl => _offset(10.0);
  @override
  List<BoxShadow> get xxl => _offset(12.0);

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is NeobrutalismShadowScheme && shadowColor == other.shadowColor;

  @override
  int get hashCode => shadowColor.hashCode;
}
