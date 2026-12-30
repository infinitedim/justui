import 'package:flutter/painting.dart';

import 'colors/brand_palette.dart';

/// Shadow tokens for JustUI.
///
/// Uses Ink and Paper single-layer ink shadows ([JustBrandPalette.inkShadowLight]
/// and [JustBrandPalette.inkShadowDark], derived from [JustBrandPalette.n174]
/// at 6% alpha in light mode and 40% alpha in dark mode). Levels `xs` and `sm`
/// are flat. All static tokens are compile-time constants.
abstract final class JustShadows {
  // ==========================================
  // --- Light Mode Shadows ---
  // ==========================================

  /// Extra small light shadow (flat in Ink and Paper).
  static const List<BoxShadow> xs = <BoxShadow>[];

  /// Small light shadow (flat in Ink and Paper).
  static const List<BoxShadow> sm = <BoxShadow>[];

  /// Medium light shadow (interactive popovers, elevation 4).
  static const List<BoxShadow> md = <BoxShadow>[
    BoxShadow(
      offset: Offset(0, 4),
      blurRadius: 8.0,
      spreadRadius: 0.0,
      color: JustBrandPalette.inkShadowLight,
    ),
  ];

  /// Large light shadow (menus / dialogs, elevation 10).
  static const List<BoxShadow> lg = <BoxShadow>[
    BoxShadow(
      offset: Offset(0, 10),
      blurRadius: 20.0,
      spreadRadius: 0.0,
      color: JustBrandPalette.inkShadowLight,
    ),
  ];

  /// Extra large light shadow (modals, elevation 20).
  static const List<BoxShadow> xl = <BoxShadow>[
    BoxShadow(
      offset: Offset(0, 20),
      blurRadius: 40.0,
      spreadRadius: 0.0,
      color: JustBrandPalette.inkShadowLight,
    ),
  ];

  /// Double extra large light shadow (toasts / floating sheets, elevation 25).
  static const List<BoxShadow> xxl = <BoxShadow>[
    BoxShadow(
      offset: Offset(0, 25),
      blurRadius: 50.0,
      spreadRadius: 0.0,
      color: JustBrandPalette.inkShadowLight,
    ),
  ];

  // ==========================================
  // --- Dark Mode Shadows ---
  // ==========================================

  /// Extra small dark shadow (flat in Ink and Paper).
  static const List<BoxShadow> xsDark = <BoxShadow>[];

  /// Small dark shadow (flat in Ink and Paper).
  static const List<BoxShadow> smDark = <BoxShadow>[];

  /// Medium dark shadow (elevation 4).
  static const List<BoxShadow> mdDark = <BoxShadow>[
    BoxShadow(
      offset: Offset(0, 4),
      blurRadius: 8.0,
      spreadRadius: 0.0,
      color: JustBrandPalette.inkShadowDark,
    ),
  ];

  /// Large dark shadow (elevation 10).
  static const List<BoxShadow> lgDark = <BoxShadow>[
    BoxShadow(
      offset: Offset(0, 10),
      blurRadius: 20.0,
      spreadRadius: 0.0,
      color: JustBrandPalette.inkShadowDark,
    ),
  ];

  /// Extra large dark shadow (elevation 20).
  static const List<BoxShadow> xlDark = <BoxShadow>[
    BoxShadow(
      offset: Offset(0, 20),
      blurRadius: 40.0,
      spreadRadius: 0.0,
      color: JustBrandPalette.inkShadowDark,
    ),
  ];

  /// Double extra large dark shadow (elevation 25).
  static const List<BoxShadow> xxlDark = <BoxShadow>[
    BoxShadow(
      offset: Offset(0, 25),
      blurRadius: 50.0,
      spreadRadius: 0.0,
      color: JustBrandPalette.inkShadowDark,
    ),
  ];

  /// Generates a dynamic dual-layer brand-tinted shadow for a given brand seed color.
  ///
  /// Composes a crisp key shadow and a soft, tinted ambient shadow.
  /// `NaN` or `-Infinity` [elevation] maps to the lowest elevation tier (`<= 1`);
  /// `+Infinity` maps to the highest tier (`> 16`).
  static List<BoxShadow> generate({
    required Color seedColor,
    required double elevation,
    bool isDark = false,
  }) {
    final int elev;
    if (elevation.isNaN || elevation <= 1) {
      elev = 1;
    } else if (elevation.isInfinite || elevation >= 17) {
      elev = 17;
    } else {
      elev = elevation.round();
    }

    final double ambientOpacity;
    final Color keyColor;

    final Offset keyOffset;
    final double keyBlur;
    final double keySpread;

    final Offset ambientOffset;
    final double ambientBlur;
    final double ambientSpread;

    if (elev <= 1) {
      keyColor = isDark ? const Color(0x33000000) : const Color(0x0D000000);
      ambientOpacity = isDark ? 0.12 : 0.04;

      keyOffset = const Offset(0, 1);
      keyBlur = 2.0;
      keySpread = 0.0;

      ambientOffset = .zero;
      ambientBlur = 1.0;
      ambientSpread = 0.0;
    } else if (elev <= 2) {
      keyColor = isDark ? const Color(0x3D000000) : const Color(0x14000000);
      ambientOpacity = isDark ? 0.16 : 0.06;

      keyOffset = const Offset(0, 2);
      keyBlur = 4.0;
      keySpread = 0.0;

      ambientOffset = const Offset(0, 1);
      ambientBlur = 2.0;
      ambientSpread = 0.0;
    } else if (elev <= 4) {
      keyColor = isDark ? const Color(0x40000000) : const Color(0x1A000000);
      ambientOpacity = isDark ? 0.20 : 0.08;

      keyOffset = const Offset(0, 4);
      keyBlur = 6.0;
      keySpread = -1.0;

      ambientOffset = const Offset(0, 2);
      ambientBlur = 4.0;
      ambientSpread = -1.0;
    } else if (elev <= 8) {
      keyColor = isDark ? const Color(0x4D000000) : const Color(0x1A000000);
      ambientOpacity = isDark ? 0.24 : 0.10;

      keyOffset = const Offset(0, 10);
      keyBlur = 15.0;
      keySpread = -3.0;

      ambientOffset = const Offset(0, 4);
      ambientBlur = 6.0;
      ambientSpread = -2.0;
    } else if (elev <= 16) {
      keyColor = isDark ? const Color(0x59000000) : const Color(0x1A000000);
      ambientOpacity = isDark ? 0.28 : 0.12;

      keyOffset = const Offset(0, 20);
      keyBlur = 25.0;
      keySpread = -5.0;

      ambientOffset = const Offset(0, 10);
      ambientBlur = 10.0;
      ambientSpread = -5.0;
    } else {
      keyColor = isDark ? const Color(0x80000000) : const Color(0x40000000);
      ambientOpacity = isDark ? 0.32 : 0.15;

      keyOffset = const Offset(0, 25);
      keyBlur = 50.0;
      keySpread = -12.0;

      ambientOffset = const Offset(0, 12);
      ambientBlur = 24.0;
      ambientSpread = -6.0;
    }

    return <BoxShadow>[
      BoxShadow(
        offset: keyOffset,
        blurRadius: keyBlur,
        spreadRadius: keySpread,
        color: keyColor,
      ),
      BoxShadow(
        offset: ambientOffset,
        blurRadius: ambientBlur,
        spreadRadius: ambientSpread,
        color: seedColor.withValues(alpha: ambientOpacity),
      ),
    ];
  }
}
