import 'package:material_ui/material_ui.dart';

import 'theme_data.dart';

final Expando<ThemeData> _themeDataCache = Expando<ThemeData>();

/// Material ThemeData extension to bridge JustUI theme tokens to Material widgets.
extension JustThemeDataMaterialExtension on JustThemeData {
  /// Converts this [JustThemeData] configuration into Flutter [ThemeData].
  /// Caches the created [ThemeData] instance to prevent recalculation overhead.
  ThemeData toThemeData({
    Iterable<ThemeExtension<dynamic>>? additionalExtensions,
  }) {
    if (additionalExtensions == null || additionalExtensions.isEmpty) {
      return _themeDataCache[this] ??= _buildMaterialTheme();
    }
    final ThemeData base = _themeDataCache[this] ??= _buildMaterialTheme();
    final List<ThemeExtension<dynamic>> combined =
        base.extensions.values.toList()..addAll(additionalExtensions);
    return base.copyWith(extensions: combined);
  }

  ThemeData _buildMaterialTheme() {
    final bool isDark = colors.canvas.computeLuminance() < 0.5;
    final Brightness brightness = isDark ? .dark : .light;

    return ThemeData(
      useMaterial3: true,
      brightness: brightness,
      extensions: const <ThemeExtension<dynamic>>[
        // CLI:REGISTER_EXTENSIONS
      ],
      scaffoldBackgroundColor: colors.canvas,
      cardColor: colors.surface,
      dividerColor: colors.borderSubtle,
      dialogTheme: DialogThemeData(backgroundColor: colors.raised),
      textSelectionTheme: TextSelectionThemeData(
        cursorColor: colors.textPrimary,
        selectionColor: colors.selection,
        selectionHandleColor: colors.textPrimary,
      ),
      colorScheme: ColorScheme(
        brightness: brightness,
        primary: colors.inverse,
        onPrimary: colors.onInverse,
        secondary: colors.inverse,
        onSecondary: colors.onInverse,
        error: colors.error,
        onError: colors.onInverse,
        surface: colors.surface,
        onSurface: colors.textPrimary,
        surfaceContainerHighest: colors.sunken,
        outline: colors.borderControl,
        outlineVariant: colors.borderSubtle,
        inverseSurface: colors.inverse,
        onInverseSurface: colors.onInverse,
        scrim: colors.scrim,
        surfaceTint: const Color(0x00000000),
      ),
      appBarTheme: AppBarTheme(
        backgroundColor: colors.canvas,
        elevation: 0.0,
        titleTextStyle: typography.headingLg.copyWith(
          color: colors.textPrimary,
        ),
        iconTheme: IconThemeData(color: colors.textPrimary),
        actionsIconTheme: IconThemeData(color: colors.textPrimary),
      ),
      cardTheme: CardThemeData(
        shape: RoundedRectangleBorder(borderRadius: .all(radius.lg)),
        elevation: 0.0,
        color: colors.surface,
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: colors.canvas,
        border: OutlineInputBorder(
          borderRadius: .all(radius.md),
          borderSide: BorderSide(color: colors.borderControl),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: .all(radius.md),
          borderSide: BorderSide(color: colors.borderControl),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: .all(radius.md),
          borderSide: BorderSide(color: colors.focusRing, width: 2.0),
        ),
        errorBorder: OutlineInputBorder(
          borderRadius: .all(radius.md),
          borderSide: BorderSide(color: colors.error, width: 2.0),
        ),
        focusedErrorBorder: OutlineInputBorder(
          borderRadius: .all(radius.md),
          borderSide: BorderSide(color: colors.error, width: 2.0),
        ),
      ),
      dividerTheme: DividerThemeData(
        thickness: 1.0,
        space: 1.0,
        color: colors.borderSubtle,
      ),
      buttonTheme: ButtonThemeData(
        shape: RoundedRectangleBorder(borderRadius: .all(radius.md)),
        padding: .symmetric(horizontal: spacing.md, vertical: spacing.sm),
      ),
      elevatedButtonTheme: ElevatedButtonThemeData(
        style: ElevatedButton.styleFrom(
          shape: RoundedRectangleBorder(borderRadius: .all(radius.md)),
          padding: .symmetric(horizontal: spacing.md, vertical: spacing.sm),
          textStyle: typography.bodyMd,
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          shape: RoundedRectangleBorder(borderRadius: .all(radius.md)),
          padding: .symmetric(horizontal: spacing.md, vertical: spacing.sm),
          textStyle: typography.bodyMd,
        ),
      ),
    );
  }
}

/// [BuildContext] extension for resolving component-level [ThemeExtension]s
/// without importing `package:flutter/material.dart` in individual widgets.
extension JustThemeExtensionContext on BuildContext {
  /// Retrieves the component theme extension of type [T] from the nearest
  /// [Theme] ancestor, or null if none is registered.
  T? justThemeExtension<T>() => Theme.of(this).extension<T>();
}
