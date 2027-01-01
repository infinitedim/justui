part of 'preset_tokens.dart';

/// Default preset - soft ink shadows, hairline borders, rounded corners,
/// scale-based press feedback.
class DefaultPresetTokens extends JustPresetTokens {
  const DefaultPresetTokens();

  static const String _presetName = 'default';

  @override
  double get borderWidth => 1.0;

  @override
  double get emphasizedBorderWidth => 2.0;

  @override
  Offset get shadowOffset => .zero;

  @override
  List<BoxShadow> resolvePressedShadows(
    List<BoxShadow> base, {
    required bool isPressed,
  }) => base;

  @override
  JustPrimaryEmphasis get primaryEmphasis => .inverseFill;

  @override
  Color resolveContainerBorderColor(JustColorScheme colors) =>
      _presetPart(_presetName, .containerBorder, colors);

  @override
  Color resolveControlBorderColor(JustColorScheme colors) =>
      _presetPart(_presetName, .controlBorder, colors);

  @override
  double get containerBorderWidth => 1.0;

  @override
  double get focusRingWidth => 2.0;

  @override
  double get focusRingGap => 2.0;

  @override
  double get errorBorderWidth => 2.0;

  @override
  JustShadowScheme buildShadowScheme(
    JustColorScheme colors,
    Brightness brightness,
  ) => InkShadowScheme(colors, brightness);

  @override
  JustMotionProfile get defaultMotion => .standard;

  @override
  bool get selectedDropsShadow => false;

  @override
  bool get usesHardOffsetShadows => false;

  @override
  bool get usesSharpGeometry => false;

  @override
  bool get usesSolidSelectedBorder => false;

  @override
  double get secondaryShadowDepth => 0.0;

  @override
  FontWeight get primaryLabelWeight => .w500;

  @override
  JustPresetParts resolveParts(JustColorScheme colors) =>
      _generatedPresetParts(_presetName, colors);

  @override
  @Deprecated('Use the specific preset token instead.')
  bool get showsDefaultBorder => false;

  @override
  BorderRadius resolveBorderRadius(
    JustRadiusScheme radius, {
    bool isPill = false,
    bool isCircle = false,
  }) {
    if (isCircle) return .all(radius.full);
    if (isPill) return .all(radius.full);
    return .all(radius.md);
  }

  @override
  List<BoxShadow> resolveShadow(
    JustShadowScheme shadows,
    JustShadowLevel level, {
    required bool isPressed,
  }) {
    final List<BoxShadow> base = switch (level) {
      .xs => shadows.xs,
      .sm => shadows.sm,
      .md => shadows.md,
      .lg => shadows.lg,
      .xl => shadows.xl,
      .xxl => shadows.xxl,
    };
    if (isPressed) {
      // Default preset: pressed state reduces elevation slightly rather
      // than fully collapsing the shadow.
      return base
          .map(
            (BoxShadow s) => s.copyWith(
              blurRadius: s.blurRadius * 0.6,
              offset: s.offset * 0.5,
            ),
          )
          .toList();
    }
    return base;
  }

  @override
  Widget buildPressEffect({
    required Widget child,
    required bool isPressed,
    required JustMotionProfile animations,
    Offset? customOffset,
    double? customScale,
  }) {
    return AnimatedScale(
      scale: isPressed ? (customScale ?? 0.97) : 1.0,
      duration: animations.instant,
      curve: animations.defaultCurve,
      child: child,
    );
  }

  @override
  BoxDecoration? resolveHoverDecoration(
    JustColorScheme colors, {
    Color? accentColor,
    BorderRadius? borderRadius,
  }) {
    return BoxDecoration(
      color: accentColor ?? colors.hoverFill,
      borderRadius: borderRadius,
    );
  }

  @override
  Duration resolveFocusTransitionDuration(JustMotionProfile animations) =>
      animations.fast;

  @override
  Duration resolveControlTransitionDuration(JustMotionProfile animations) =>
      animations.fast;

  @override
  Duration resolveDropdownDuration(JustMotionProfile animations) =>
      animations.fast;

  @override
  Curve resolveDropdownCurve(JustMotionProfile animations) =>
      animations.defaultCurve;

  @override
  bool get selectionHapticDefault => false;

  @override
  bool get usePulsingSkeleton => false;
}
