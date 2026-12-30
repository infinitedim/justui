part of 'color_tokens.dart';

/// A concrete implementation of [JustColorScheme] that allows passing custom colors.
final class CustomColorScheme extends JustColorScheme {
  @override
  final Color canvas;
  @override
  final Color surface;
  @override
  final Color raised;
  @override
  final Color sunken;
  @override
  final Color hoverFill;
  @override
  final Color selection;
  @override
  final Color textPrimary;
  @override
  final Color textSecondary;
  @override
  final Color textTertiary;
  @override
  final Color textDisabled;
  @override
  final Color onInverse;
  @override
  final Color borderSubtle;
  @override
  final Color borderControl;
  @override
  final Color focusRing;
  @override
  final Color inverse;
  @override
  final Color error;
  @override
  final Color success;
  @override
  final Color warning;

  final Color? _scrim;
  final Color? _inverseHover;
  final Color? _inversePressed;
  final Color? _errorHover;
  final Color? _errorTint;
  final Color? _successTint;
  final Color? _warningTint;

  /// Relative luminance crossover where white and black share equal contrast:
  /// `sqrt(1.05 * 0.05) - 0.05`.
  static const double _wcagEqualContrastLuminance = 0.179128784747792;

  @override
  Color get scrim =>
      _scrim ??
      (canvas.computeLuminance() < _wcagEqualContrastLuminance
          ? JustColorSemanticDark.scrim
          : textPrimary.withValues(alpha: 0.48));

  @override
  Color get inverseHover => _inverseHover ?? _shiftTowardCanvas(inverse, 0.10);

  @override
  Color get inversePressed =>
      _inversePressed ?? _shiftTowardCanvas(inverse, 0.18);

  @override
  Color get errorHover => _errorHover ?? _shiftTowardCanvas(error, 0.04);

  @override
  Color get errorTint => _errorTint ?? _alphaTint(error);

  @override
  Color get successTint => _successTint ?? _alphaTint(success);

  @override
  Color get warningTint => _warningTint ?? _alphaTint(warning);

  const CustomColorScheme._(
    this.canvas,
    this.surface,
    this.raised,
    this.sunken,
    this.hoverFill,
    this._scrim,
    this.selection,
    this.textPrimary,
    this.textSecondary,
    this.textTertiary,
    this.textDisabled,
    this.onInverse,
    this.borderSubtle,
    this.borderControl,
    this.focusRing,
    this.inverse,
    this._inverseHover,
    this._inversePressed,
    this.error,
    this._errorHover,
    this._errorTint,
    this.success,
    this._successTint,
    this.warning,
    this._warningTint,
  );

  /// Creates a custom color scheme from explicit Ink and Paper roles.
  ///
  /// All 25 roles are required except [scrim], which defaults to
  /// [JustColorSemanticDark.scrim] on dark canvases (relative luminance
  /// `< 0.179128784747792`) or [textPrimary] at 48% alpha on light canvases.
  const CustomColorScheme.roles({
    required Color canvas,
    required Color surface,
    required Color raised,
    required Color sunken,
    required Color hoverFill,
    Color? scrim,
    required Color selection,
    required Color textPrimary,
    required Color textSecondary,
    required Color textTertiary,
    required Color textDisabled,
    required Color onInverse,
    required Color borderSubtle,
    required Color borderControl,
    required Color focusRing,
    required Color inverse,
    required Color inverseHover,
    required Color inversePressed,
    required Color error,
    required Color errorHover,
    required Color errorTint,
    required Color success,
    required Color successTint,
    required Color warning,
    required Color warningTint,
  }) : this._(
         canvas,
         surface,
         raised,
         sunken,
         hoverFill,
         scrim,
         selection,
         textPrimary,
         textSecondary,
         textTertiary,
         textDisabled,
         onInverse,
         borderSubtle,
         borderControl,
         focusRing,
         inverse,
         inverseHover,
         inversePressed,
         error,
         errorHover,
         errorTint,
         success,
         successTint,
         warning,
         warningTint,
       );

  /// Legacy 16-role custom color scheme constructor.
  ///
  /// Maps [background], [card], [elevated], [muted], [overlay], [textPrimary],
  /// [textSecondary], [textDisabled], [textInverse], [borderDefault],
  /// [borderFocus], [borderError], [success], [warning], [error], and [info]
  /// into Ink and Paper roles and derives hover/tint states on read.
  @Deprecated('Use CustomColorScheme.roles. Removed in the next minor release.')
  const CustomColorScheme({
    required Color background,
    required Color card,
    required Color elevated,
    required Color muted,
    required Color overlay,
    required Color textPrimary,
    required Color textSecondary,
    required Color textDisabled,
    required Color textInverse,
    required Color borderDefault,
    required Color borderFocus,
    required Color borderError,
    required Color success,
    required Color warning,
    required Color error,
    required Color info,
  }) : this._(
         background,
         card,
         elevated,
         muted,
         muted,
         overlay,
         borderDefault,
         textPrimary,
         textSecondary,
         textSecondary,
         textDisabled,
         textInverse,
         borderDefault,
         borderDefault,
         borderFocus,
         borderFocus,
         null,
         null,
         error,
         null,
         null,
         success,
         null,
         warning,
         null,
       );

  Color _shiftTowardCanvas(Color source, double delta) {
    final OklchColor src = OklchEngine.fromColor(source);
    final double canvasL = OklchEngine.fromColor(canvas).l;
    final double diff = canvasL - src.l;
    final double targetL = diff.abs() <= delta
        ? canvasL
        : (src.l + (diff > 0 ? delta : -delta)).clamp(0.0, 1.0);
    return OklchEngine.toColor(
      OklchColor(targetL, src.c, src.h),
      alpha: source.a,
    );
  }

  Color _alphaTint(Color status) =>
      Color.alphaBlend(status.withValues(alpha: 0.08), canvas);

  /// Returns a copy of this scheme with the specified roles replaced.
  CustomColorScheme copyWith({
    Color? canvas,
    Color? surface,
    Color? raised,
    Color? sunken,
    Color? hoverFill,
    Color? scrim,
    Color? selection,
    Color? textPrimary,
    Color? textSecondary,
    Color? textTertiary,
    Color? textDisabled,
    Color? onInverse,
    Color? borderSubtle,
    Color? borderControl,
    Color? focusRing,
    Color? inverse,
    Color? inverseHover,
    Color? inversePressed,
    Color? error,
    Color? errorHover,
    Color? errorTint,
    Color? success,
    Color? successTint,
    Color? warning,
    Color? warningTint,
  }) {
    // Preserve private nullable overrides so derived roles recompute when
    // base roles (for example canvas or error) change on a legacy scheme.
    return CustomColorScheme._(
      canvas ?? this.canvas,
      surface ?? this.surface,
      raised ?? this.raised,
      sunken ?? this.sunken,
      hoverFill ?? this.hoverFill,
      scrim ?? _scrim,
      selection ?? this.selection,
      textPrimary ?? this.textPrimary,
      textSecondary ?? this.textSecondary,
      textTertiary ?? this.textTertiary,
      textDisabled ?? this.textDisabled,
      onInverse ?? this.onInverse,
      borderSubtle ?? this.borderSubtle,
      borderControl ?? this.borderControl,
      focusRing ?? this.focusRing,
      inverse ?? this.inverse,
      inverseHover ?? _inverseHover,
      inversePressed ?? _inversePressed,
      error ?? this.error,
      errorHover ?? _errorHover,
      errorTint ?? _errorTint,
      success ?? this.success,
      successTint ?? _successTint,
      warning ?? this.warning,
      warningTint ?? _warningTint,
    );
  }

  @override
  String toString() =>
      'CustomColorScheme(canvas: $canvas, surface: $surface, '
      'textPrimary: $textPrimary, inverse: $inverse, error: $error)';

  /// Legacy semantic resolver that ignores [preset] and builds Ink and Paper
  /// roles from its inputs through the legacy constructor.
  @Deprecated('Use CustomColorScheme.roles. Removed in the next minor release.')
  factory CustomColorScheme.resolveSemantic({
    required Color background,
    required Color card,
    required Color elevated,
    required Color muted,
    required Color overlay,
    required Color borderFocus,
    required Color success,
    required Color warning,
    required Color error,
    required Color info,
    required bool isDark,
    required JustThemePreset preset,
  }) {
    final Color semanticTextPrimary = isDark
        ? JustColorSemanticDark.textPrimary
        : JustColorSemanticLight.textPrimary;
    final Color semanticTextSecondary = isDark
        ? JustColorSemanticDark.textSecondary
        : JustColorSemanticLight.textSecondary;
    final Color semanticTextDisabled = isDark
        ? JustColorSemanticDark.textDisabled
        : JustColorSemanticLight.textDisabled;
    final Color semanticOnInverse = isDark
        ? JustColorSemanticDark.onInverse
        : JustColorSemanticLight.onInverse;
    final Color semanticBorderControl = isDark
        ? JustColorSemanticDark.borderControl
        : JustColorSemanticLight.borderControl;

    // ignore: deprecated_member_use_from_same_package // Legacy resolver delegates to deprecated unnamed constructor per FR-2.6.
    return CustomColorScheme(
      background: background,
      card: card,
      elevated: elevated,
      muted: muted,
      overlay: overlay,
      textPrimary: semanticTextPrimary,
      textSecondary: semanticTextSecondary,
      textDisabled: semanticTextDisabled,
      textInverse: semanticOnInverse,
      borderDefault: semanticBorderControl,
      borderFocus: borderFocus,
      borderError: error,
      success: success,
      warning: warning,
      error: error,
      info: info,
    );
  }
}
