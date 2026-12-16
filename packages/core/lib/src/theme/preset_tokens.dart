import 'package:flutter/widgets.dart';
import 'package:just_ui_tokens/just_ui_tokens.dart';

import 'schemes/radius_scheme.dart';
import 'schemes/shadow_scheme.dart';

/// Component size enums used for preset-specific token resolution.
enum JustSliderSize { sm, md, lg }

enum JustProgressSize { sm, md, lg }

/// Semantic shadow elevation levels, decoupled from preset-specific
/// shadow implementations (blurred vs flat-offset).
enum JustShadowLevel { xs, sm, md, lg, xl, xxl }

/// Primary action visual treatment per preset (`02-design-spec.md` sections 5.2 and 6).
enum JustPrimaryEmphasis {
  /// Inverted ink fill (`inverse`) with `onInverse` foreground (default preset).
  inverseFill,

  /// Paper `surface` fill with 2.5px ink border and 4px ink shadow (neobrutalism Rule A, DP-2).
  elevatedSurface,
}

/// Resolved semantic part colors for a preset (`02-design-spec.md` section 6, FR-1.2).
final class const JustPresetParts({
  /// Primary action background color.
  required final Color primaryBg,

  /// Primary action foreground label and icon color.
  required final Color primaryFg,

  /// Primary action border color.
  required final Color primaryBorder,

  /// Secondary action background color (`Color(0x00000000)` when transparent).
  required final Color secondaryBg,

  /// Secondary action border color.
  required final Color secondaryBorder,

  /// Decorative container border color.
  required final Color containerBorder,

  /// Interactive control boundary border color.
  required final Color controlBorder,

  /// Shadow color painted by the preset shadow scheme.
  required final Color shadowColor,

  /// Active/selected compact control background color.
  required final Color selectedBg,

  /// Active/selected compact control foreground color.
  required final Color selectedFg,
}) {
  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is JustPresetParts &&
          primaryBg == other.primaryBg &&
          primaryFg == other.primaryFg &&
          primaryBorder == other.primaryBorder &&
          secondaryBg == other.secondaryBg &&
          secondaryBorder == other.secondaryBorder &&
          containerBorder == other.containerBorder &&
          controlBorder == other.controlBorder &&
          shadowColor == other.shadowColor &&
          selectedBg == other.selectedBg &&
          selectedFg == other.selectedFg;

  @override
  int get hashCode => Object.hash(
    primaryBg,
    primaryFg,
    primaryBorder,
    secondaryBg,
    secondaryBorder,
    containerBorder,
    controlBorder,
    shadowColor,
    selectedBg,
    selectedFg,
  );
}

/// Abstraction over all preset-specific visual decisions.
///
/// Instead of components branching on `theme.preset == JustThemePreset.neobrutalism`,
/// they resolve visual values through this contract. Adding a new preset means
/// implementing this class once — no changes needed in any component.
abstract class JustPresetTokens {
  const JustPresetTokens();

  /// Standard border width for component containers (buttons, cards, inputs, etc).
  /// Returns 0.0 for presets with no visible border by default.
  double get borderWidth;

  /// Border width for emphasized/accent elements (e.g. active sidebar item).
  double get emphasizedBorderWidth;

  /// Base translation/shadow offset used by interactive controls
  /// (`02-design-spec.md` sections 6 and 7).
  Offset get shadowOffset;

  /// Resolves [base] shadows when an element is pressed
  /// (`02-design-spec.md` section 6 press-translation alignment).
  List<BoxShadow> resolvePressedShadows(
    List<BoxShadow> base, {
    required bool isPressed,
  });

  /// Primary action emphasis treatment (`02-design-spec.md` sections 5.2 and 6, DP-2).
  JustPrimaryEmphasis get primaryEmphasis;

  /// Border color for decorative containers such as cards and dark dialogs
  /// (`02-design-spec.md` section 5.1 rule 3 and section 6).
  Color resolveContainerBorderColor(JustColorScheme colors);

  /// Border color for interactive control boundaries such as inputs and tracks
  /// (`02-design-spec.md` section 5.1 rule 3 and section 6).
  Color resolveControlBorderColor(JustColorScheme colors);

  /// Stroke width for containers (`02-design-spec.md` section 6).
  double get containerBorderWidth;

  /// Stroke width for focus rings (`02-design-spec.md` section 5.4 item 2).
  double get focusRingWidth;

  /// Gap between element bounds and focus ring (`02-design-spec.md` section 5.4 item 1).
  double get focusRingGap;

  /// Border width for inputs in the error state (`02-design-spec.md` section 5.3 item 4).
  double get errorBorderWidth;

  /// Builds the preset's shadow scheme for [colors] and [brightness]
  /// (`02-design-spec.md` section 7).
  JustShadowScheme buildShadowScheme(
    JustColorScheme colors,
    Brightness brightness,
  );

  /// Default motion profile for this preset (`02-design-spec.md` section 6).
  JustMotionProfile get defaultMotion;

  /// Whether selected/active ink fills drop their shadow (`02-design-spec.md` section 6, Rule A).
  bool get selectedDropsShadow;

  /// Solid shadow offset depth for secondary actions (`02-design-spec.md` section 6, Rule A).
  double get secondaryShadowDepth;

  /// Font weight for primary action labels (`02-design-spec.md` section 6, Rule A).
  FontWeight get primaryLabelWeight;

  /// Resolves the preset part color table from [colors]
  /// (`02-design-spec.md` section 6, FR-1.2).
  JustPresetParts resolveParts(JustColorScheme colors);

  /// Resolves border radius for a component container.
  ///
  /// [isPill] — true for components that should always stay fully rounded
  /// regardless of preset (badges, pill buttons).
  /// [isCircle] — true for components that should always stay circular
  /// (avatars, radio dots, status indicators).
  BorderRadius resolveBorderRadius(
    JustRadiusScheme radius, {
    bool isPill = false,
    bool isCircle = false,
  });

  /// Resolves the shadow list for a given elevation level and press state.
  ///
  /// Implementations decide whether shadows blur (default) or use flat
  /// offset shadows (neobrutalism), and how pressed state collapses them.
  List<BoxShadow> resolveShadow(
    JustShadowScheme shadows,
    JustShadowLevel level, {
    required bool isPressed,
  });

  /// Wraps [child] with the preset's press interaction effect
  /// (e.g. scale-down for default, translate-offset for neobrutalism).
  Widget buildPressEffect({
    required Widget child,
    required bool isPressed,
    required JustMotionProfile animations,
    Offset? customOffset,
    double? customScale,
  });

  /// Resolves decoration for hover state using [JustColorScheme.hoverFill].
  BoxDecoration? resolveHoverDecoration(
    JustColorScheme colors, {
    Color? accentColor,
    BorderRadius? borderRadius,
  });

  /// Whether this preset shows a visible border by default on neutral
  /// (non-emphasized) containers like cards and inputs.
  @Deprecated('Use the specific preset token instead.')
  bool get showsDefaultBorder;

  // ── Slider ──────────────────────────────────────────────────────────────────

  /// Resolves track height for slider based on size.
  /// Neobrutalism uses thicker tracks for visual weight.
  double resolveSliderTrackHeight(JustSliderSize size) => switch (size) {
    JustSliderSize.sm => 4.0,
    JustSliderSize.md => 6.0,
    JustSliderSize.lg => 8.0,
  };

  /// Resolves thumb size (diameter) for slider based on size.
  double resolveSliderThumbSize(JustSliderSize size) => switch (size) {
    JustSliderSize.sm => 14.0,
    JustSliderSize.md => 20.0,
    JustSliderSize.lg => 26.0,
  };

  /// Whether slider uses haptic feedback by default (neobrutalism = true).
  bool get sliderDefaultHaptic => false;

  // ── Progress ─────────────────────────────────────────────────────────────────

  /// Resolves stroke width for circular progress based on size.
  double resolveProgressStrokeWidth(JustProgressSize size) => switch (size) {
    JustProgressSize.sm => 2.0,
    JustProgressSize.md => 3.0,
    JustProgressSize.lg => 4.0,
  };

  /// Label font weight for progress — neobrutalism uses bold.
  FontWeight get progressLabelWeight => .w500;

  // ── Separator ────────────────────────────────────────────────────────────────

  /// Resolves separator thickness — neobrutalism uses 2.0px minimum.
  double resolveSeparatorThickness(double base) => base;

  // ── Tab Indicator ────────────────────────────────────────────────────────────

  /// Resolves tab indicator thickness (underline or pill).
  double resolveTabIndicatorThickness(double? custom) => custom ?? 2.0;

  /// Resolves the transition duration for a focus ring/effect.
  Duration resolveFocusTransitionDuration(JustMotionProfile animations);

  /// Focus animation duration.
  Duration get focusTransitionDuration => const Duration(milliseconds: 150);

  /// Resolves the dropdown menu animation duration.
  Duration resolveDropdownDuration(JustMotionProfile animations);

  /// Resolves the dropdown menu animation curve.
  Curve resolveDropdownCurve(JustMotionProfile animations);

  /// Dropdown menu open curve.
  Curve get dropdownOpenCurve => Curves.easeOut;

  /// Dropdown menu open duration.
  Duration get dropdownOpenDuration => const Duration(milliseconds: 200);

  /// Whether selection controls (Switch, Radio, Checkbox) default to triggering haptic feedback.
  bool get selectionHapticDefault;

  /// Whether the skeleton loader should pulse opacity instead of showing a gradient sweep shimmer.
  bool get usePulsingSkeleton;

  // ── Date Picker ─────────────────────────────────────────────────────────────

  /// Resolves cell size (width/height) for date picker day cells.
  double resolveDatePickerCellSize() => 40.0;

  /// Whether the day cell selected state should use circular (default) or
  /// sharp-cornered (neobrutalism) indicator.
  bool get datePickerCircularSelection => true;

  // ── Time Picker ─────────────────────────────────────────────────────────────

  /// Resolves clock dial diameter.
  double resolveTimePickerDialSize() => 240.0;

  /// Resolves spinner row height.
  double resolveTimePickerSpinnerRowHeight() => 44.0;

  /// Whether clock hand selection uses a circular thumb or sharp-cornered box.
  bool get timePickerCircularSelection => true;
}

/// Default preset — soft ink shadows, hairline borders, rounded corners,
/// scale-based press feedback.
class DefaultPresetTokens extends JustPresetTokens {
  const DefaultPresetTokens();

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
      colors.borderSubtle;

  @override
  Color resolveControlBorderColor(JustColorScheme colors) =>
      colors.borderControl;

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
  double get secondaryShadowDepth => 0.0;

  @override
  FontWeight get primaryLabelWeight => .w500;

  @override
  JustPresetParts resolveParts(JustColorScheme colors) => JustPresetParts(
    primaryBg: colors.inverse,
    primaryFg: colors.onInverse,
    primaryBorder: colors.inverse,
    secondaryBg: const Color(0x00000000),
    secondaryBorder: colors.borderControl,
    containerBorder: colors.borderSubtle,
    controlBorder: colors.borderControl,
    shadowColor: colors.textPrimary,
    selectedBg: colors.inverse,
    selectedFg: colors.onInverse,
  );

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

  // Extended Slider, Progress, Separator, Tab Indicator tokens are inherited from JustPresetTokens.

  @override
  Duration resolveFocusTransitionDuration(JustMotionProfile animations) =>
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

/// Neobrutalism preset — thick solid ink borders, flat offset shadows,
/// translate-based press feedback (no scale), sharp corners by default.
class NeobrutalismPresetTokens extends JustPresetTokens {
  const NeobrutalismPresetTokens();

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
      colors.textPrimary;

  @override
  Color resolveControlBorderColor(JustColorScheme colors) => colors.textPrimary;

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
  ) => NeobrutalismShadowScheme(shadowColor: colors.textPrimary);

  @override
  JustMotionProfile get defaultMotion => .neobrutalism;

  @override
  bool get selectedDropsShadow => true;

  @override
  double get secondaryShadowDepth => 2.0;

  @override
  FontWeight get primaryLabelWeight => .w700;

  @override
  JustPresetParts resolveParts(JustColorScheme colors) => JustPresetParts(
    primaryBg: colors.surface,
    primaryFg: colors.textPrimary,
    primaryBorder: colors.textPrimary,
    secondaryBg: const Color(0x00000000),
    secondaryBorder: colors.textPrimary,
    containerBorder: colors.textPrimary,
    controlBorder: colors.textPrimary,
    shadowColor: colors.textPrimary,
    selectedBg: colors.inverse,
    selectedFg: colors.onInverse,
  );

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

/// Resolves the [JustPresetTokens] implementation for a given preset.
extension JustThemePresetTokensX on JustThemePreset {
  /// Returns the [JustPresetTokens] matching this preset.
  JustPresetTokens get tokens => switch (this) {
    .default_ => const DefaultPresetTokens(),
    .neobrutalism => const NeobrutalismPresetTokens(),
  };
}
