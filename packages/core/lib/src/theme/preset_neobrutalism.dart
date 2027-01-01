part of 'preset_tokens.dart';

/// Neobrutalism preset - thick solid ink borders, flat offset shadows,
/// translate-based press feedback (no scale), sharp corners by default.
class NeobrutalismPresetTokens extends JustPresetTokens {
  const NeobrutalismPresetTokens();

  static const String _presetName = 'neobrutalism';

  @override
  double get borderWidth => 2.5;

  @override
  double get emphasizedBorderWidth => 3.0;

  @override
  Offset get shadowOffset => const Offset(4.0, 4.0);

  @override
  List<BoxShadow> resolvePressedShadows(
    List<BoxShadow> base, {
    required bool isPressed,
  }) {
    if (!isPressed) return base;
    return base.map((BoxShadow s) => s.copyWith(offset: .zero)).toList();
  }

  @override
  JustPrimaryEmphasis get primaryEmphasis => .elevatedSurface;

  @override
  Color resolveContainerBorderColor(JustColorScheme colors) =>
      _presetPart(_presetName, .containerBorder, colors);

  @override
  Color resolveControlBorderColor(JustColorScheme colors) =>
      _presetPart(_presetName, .controlBorder, colors);

  @override
  double get containerBorderWidth => 2.5;

  @override
  double get focusRingWidth => 2.5;

  @override
  double get focusRingGap => 2.0;

  @override
  double get errorBorderWidth => 3.0;

  @override
  JustShadowScheme buildShadowScheme(
    JustColorScheme colors,
    Brightness brightness,
  ) => NeobrutalismShadowScheme(
    shadowColor: _presetPart(_presetName, .shadowColor, colors),
  );

  @override
  JustMotionProfile get defaultMotion => .neobrutalism;

  @override
  bool get selectedDropsShadow => true;

  @override
  bool get usesHardOffsetShadows => true;

  @override
  bool get usesSharpGeometry => true;

  @override
  bool get usesSolidSelectedBorder => true;

  @override
  double get secondaryShadowDepth => 2.0;

  @override
  FontWeight get primaryLabelWeight => .w700;

  @override
  JustPresetParts resolveParts(JustColorScheme colors) =>
      _generatedPresetParts(_presetName, colors);

  @override
  @Deprecated('Use the specific preset token instead.')
  bool get showsDefaultBorder => true;

  @override
  BorderRadius resolveBorderRadius(
    JustRadiusScheme radius, {
    bool isPill = false,
    bool isCircle = false,
  }) {
    if (isCircle) return .all(radius.full);
    if (isPill) return .all(radius.full);
    return .zero;
  }

  @override
  List<BoxShadow> resolveShadow(
    JustShadowScheme shadows,
    JustShadowLevel level, {
    required bool isPressed,
  }) {
    if (isPressed) {
      // Neobrutalism: pressed state fully collapses the offset shadow
      // to simulate the element being "pushed into" the surface.
      return const <BoxShadow>[];
    }
    final List<BoxShadow> base = switch (level) {
      .xs => shadows.xs,
      .sm => shadows.sm,
      .md => shadows.md,
      .lg => shadows.lg,
      .xl => shadows.xl,
      .xxl => shadows.xxl,
    };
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
    final Offset offset = customOffset ?? const Offset(4.0, 4.0);
    return AnimatedContainer(
      duration: animations.instant,
      curve: animations.defaultCurve,
      transform: .translationValues(
        isPressed ? offset.dx : 0.0,
        isPressed ? offset.dy : 0.0,
        0.0,
      ),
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
      border: .all(
        color: resolveContainerBorderColor(colors),
        width: containerBorderWidth,
      ),
      borderRadius: borderRadius ?? .zero,
    );
  }

  @override
  double resolveSliderTrackHeight(JustSliderSize size) => switch (size) {
    JustSliderSize.sm => 6.0,
    JustSliderSize.md => 10.0,
    JustSliderSize.lg => 14.0,
  };

  @override
  double resolveSliderThumbSize(JustSliderSize size) => switch (size) {
    JustSliderSize.sm => 16.0,
    JustSliderSize.md => 22.0,
    JustSliderSize.lg => 28.0,
  };

  @override
  bool get sliderDefaultHaptic => true;

  @override
  double resolveProgressStrokeWidth(JustProgressSize size) => switch (size) {
    JustProgressSize.sm => 3.0,
    JustProgressSize.md => 4.0,
    JustProgressSize.lg => 5.0,
  };

  @override
  FontWeight get progressLabelWeight => .w700;

  @override
  double resolveSeparatorThickness(double base) => base < 2.0 ? 2.0 : base;

  @override
  double resolveTabIndicatorThickness(double? custom) => custom ?? 4.0;

  @override
  Duration resolveFocusTransitionDuration(JustMotionProfile animations) =>
      animations.instant;

  @override
  Duration resolveControlTransitionDuration(JustMotionProfile animations) =>
      animations.instant;

  @override
  Duration get focusTransitionDuration => const Duration(milliseconds: 50);

  @override
  Duration resolveDropdownDuration(JustMotionProfile animations) =>
      animations.instant;

  @override
  Curve resolveDropdownCurve(JustMotionProfile animations) =>
      animations.defaultCurve;

  @override
  Curve get dropdownOpenCurve => Curves.linear;

  @override
  Duration get dropdownOpenDuration => const Duration(milliseconds: 80);

  @override
  bool get selectionHapticDefault => true;

  @override
  bool get usePulsingSkeleton => true;

  @override
  double resolveDatePickerCellSize() => 42.0;

  @override
  bool get datePickerCircularSelection => false;

  @override
  double resolveTimePickerDialSize() => 240.0;

  @override
  double resolveTimePickerSpinnerRowHeight() => 48.0;

  @override
  bool get timePickerCircularSelection => false;
}
