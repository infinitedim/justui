// justui-meta: registry=a7a1f2750981ac98b2533e9c459f35b410ddfba2ce9b22297a1ea8cdc9016d58 local=a7a1f2750981ac98b2533e9c459f35b410ddfba2ce9b22297a1ea8cdc9016d58
/// The visual style variants for [JustBadge].
enum JustBadgeVariant {
  /// Solid inverse or sunken background with contrasting text.
  solid,

  /// Control border with a transparent background.
  outline,

  /// Subdued fill with primary text.
  soft,

  /// Simple circle dot without any text.
  dot,
}

/// The state color categories for [JustBadge].
enum JustBadgeColor {
  /// Primary theme color.
  primary,

  /// Secondary theme color.
  secondary,

  /// Success glyph with monochrome colors.
  @Deprecated('Use a neutral badge with a leading status glyph.')
  success,

  /// Warning glyph with monochrome colors.
  @Deprecated('Use a neutral badge with a leading status glyph.')
  warning,

  /// Error glyph with monochrome colors.
  @Deprecated('Use a neutral badge with a leading status glyph.')
  error,

  /// Information glyph with monochrome colors.
  @Deprecated('Use a neutral badge with a leading status glyph.')
  info,

  /// Neutral theme color.
  neutral,
}

/// Sizing classifications for [JustBadge].
enum JustBadgeSize {
  /// Small size (height: 18px / dot: 6px)
  sm,

  /// Medium size (height: 22px / dot: 8px)
  md,

  /// Large size (height: 26px / dot: 10px)
  lg,
}

/// Layout positioning for the badge overlay helper.
enum BadgePosition {
  /// Top-right corner.
  topRight,

  /// Top-left corner.
  topLeft,

  /// Bottom-right corner.
  bottomRight,

  /// Bottom-left corner.
  bottomLeft,
}
