import 'dart:ui' show Color;

import 'package:flutter_test/flutter_test.dart';
import 'package:just_ui_tokens/just_ui_tokens.dart';
import 'package:showcase/theme/ink_paper_theme.dart';
import 'package:showcase/theme/ink_paper_tokens.dart';

/// A foreground on a background with the minimum contrast it must meet.
class const _Pair(
  final String name,
  final Color fg,
  final Color bg,
  final double min,
);

/// Text needs 7:1, control boundaries 3:1 (WCAG 1.4.6 and 1.4.11). axe
/// cannot measure pixels on a canvas, so the bridge checks its roles here.
List<_Pair> _pairs(InkPaperRoles r) => <_Pair>[
  for (final (String name, Color surface) in <(String, Color)>[
    ('canvas', r.canvas),
    ('surface', r.surface),
    ('raised', r.raised),
    ('sunken', r.sunken),
  ]) ...<_Pair>[
    _Pair('primary text on $name', r.textPrimary, surface, 7),
    _Pair('secondary text on $name', r.textSecondary, surface, 7),
    _Pair('tertiary text on $name', r.textTertiary, surface, 7),
    _Pair('focus ring on $name', r.colors.focusRing, surface, 3),
  ],
  _Pair('label on ink fill', r.onInverse, r.inverse, 7),
  _Pair('label on hovered ink', r.onInverse, r.inverseHover, 7),
  _Pair('label on pressed ink', r.onInverse, r.inversePressed, 7),
  _Pair('error on canvas', r.error, r.canvas, 7),
  _Pair('error on its tint', r.error, r.errorTint, 7),
  _Pair('success on its tint', r.success, r.successTint, 7),
  _Pair('warning on its tint', r.warning, r.warningTint, 7),
  _Pair('control border on canvas', r.borderControl, r.canvas, 3),
  _Pair('control border on surface', r.borderControl, r.surface, 3),
];

void main() {
  for (final InkPaperMode mode in InkPaperMode.values) {
    group('$mode', () {
      for (final _Pair pair in _pairs(InkPaperTheme.roles(mode))) {
        test('${pair.name} >= ${pair.min}:1', () {
          final double ratio = pair.fg.contrastRatioWith(pair.bg);
          expect(
            ratio,
            greaterThanOrEqualTo(pair.min),
            reason: '${pair.name}: ${ratio.toStringAsFixed(2)}:1',
          );
        });
      }
    });
  }
}
