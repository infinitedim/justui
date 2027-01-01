part of 'render.dart';

String renderFlutterRoles(TokenSource source) {
  final StringBuffer buffer = StringBuffer('// $header\n')
    ..writeln("part of 'theme_data.dart';")
    ..writeln()
    ..writeln(
      'JustColorScheme _warmInkAndPaperRoles(String preset, Brightness brightness) =>',
    )
    ..writeln('    switch ((preset, brightness)) {');
  final Iterable<String> overridden = source.presets.where(
    (String preset) => source.presetOverrides(preset).isNotEmpty,
  );
  for (final String preset in overridden) {
    for (final String mode in modes) {
      buffer.writeln(
        "      ('$preset', .$mode) => const CustomColorScheme.roles(",
      );
      for (final String role in _roleNames(source, mode)) {
        final String reference = source.roleRef(mode, role, preset);
        buffer.writeln(
          '        $role: ${_dartSemanticColorRef(source, reference)},',
        );
      }
      buffer.writeln('      ),');
    }
  }
  buffer
    ..writeln('      (_, .light) => JustColors.light(),')
    ..writeln('      (_, .dark) => JustColors.dark(),')
    ..writeln('    };');
  for (final String mode in modes) {
    _writeTintedRoles(buffer, source, mode, overridden);
  }
  return buffer.toString();
}

List<String> _roleNames(TokenSource source, String mode) =>
    (source.section('roles')[mode] as Map<String, dynamic>).keys.toList()
      ..sort();

void _writeTintedRoles(
  StringBuffer buffer,
  TokenSource source,
  String mode,
  Iterable<String> overridden,
) {
  final String suffix = mode[0].toUpperCase() + mode.substring(1);
  buffer
    ..writeln()
    ..writeln('JustColorScheme _inkAndPaper${suffix}Roles(')
    ..writeln('  String preset,')
    ..writeln('  Color Function(String) step,')
    ..writeln(') => CustomColorScheme.roles(');
  for (final String role in _roleNames(source, mode)) {
    final String base = _dartTintedRef(source, source.roleRef(mode, role));
    final List<String> presets = overridden
        .where(
          (String preset) => source.presetOverrides(preset).containsKey(role),
        )
        .toList();
    if (presets.isEmpty) {
      buffer.writeln('  $role: $base,');
      continue;
    }
    buffer.writeln('  $role: switch (preset) {');
    for (final String preset in presets) {
      final String ref = source.roleRef(mode, role, preset);
      buffer.writeln("    '$preset' => ${_dartTintedRef(source, ref)},");
    }
    buffer
      ..writeln('    _ => $base,')
      ..writeln('  },');
  }
  buffer.writeln(');');
}

String _dartTintedRef(TokenSource source, String reference) {
  final List<String> parts = reference
      .substring(1, reference.length - 1)
      .split('.');
  if (parts.length == 2 && parts[0] == 'neutral') return "step('${parts[1]}')";
  if (parts.length == 3 && parts[0] == 'alpha') {
    final Map<String, dynamic> group =
        source.section('alpha')[parts[1]] as Map<String, dynamic>;
    final Map<String, dynamic> entry = group[parts[2]] as Map<String, dynamic>;
    final String base = _dartTintedRef(source, entry['base'] as String);
    final double alpha = (entry['alpha'] as num).toDouble();
    return '$base.withValues(alpha: $alpha)';
  }
  return _dartSemanticColorRef(source, reference);
}

String renderFlutterParts(TokenSource source) {
  final StringBuffer buffer = StringBuffer('// $header\n')
    ..writeln("part of 'preset_tokens.dart';")
    ..writeln();
  final List<String> names = partNames.toList()..sort();
  buffer.writeln('enum _InkPaperPart {');
  for (final String name in names) {
    buffer.writeln('  $name,');
  }
  buffer
    ..writeln('}')
    ..writeln()
    ..writeln(
      'Color _presetPart(String preset, _InkPaperPart part, JustColorScheme colors) =>',
    )
    ..writeln('    switch ((preset, part)) {');
  for (final String preset in source.presets) {
    for (final String part in names) {
      final String lightSpec = source.partSpec(preset, part, 'light');
      final String darkSpec = source.partSpec(preset, part, 'dark');
      // _presetPart has no Brightness parameter. Only default shadowColor may
      // differ across modes (textPrimary / {alpha.inkShadow.dark}), because
      // InkShadowScheme applies JustBrandPalette.inkShadowDark in dark mode.
      final bool isDefaultInkShadow =
          preset == 'default' &&
          part == 'shadowColor' &&
          lightSpec == 'textPrimary' &&
          darkSpec == '{alpha.inkShadow.dark}';
      if (lightSpec != darkSpec && !isDefaultInkShadow) {
        throw TokenFailure(
          'Mode-specific part $preset.$part ($lightSpec / $darkSpec) '
          'is not supported in _presetPart',
        );
      }
      final String color = _dartPartColor(source, lightSpec);
      buffer.writeln("      ('$preset', .$part) => $color,");
    }
  }
  buffer
    ..writeln("      _ => throw ArgumentError.value(preset, 'preset'),")
    ..writeln('    };')
    ..writeln()
    ..writeln(
      'JustPresetParts _generatedPresetParts(String preset, JustColorScheme colors) =>',
    )
    ..writeln('    JustPresetParts(');
  for (final String part in names) {
    buffer.writeln('      $part: _presetPart(preset, .$part, colors),');
  }
  buffer.writeln('    );');
  return buffer.toString();
}

String _dartPartColor(TokenSource source, String spec) {
  if (spec == 'transparent') return 'const Color(0x00000000)';
  if (spec.startsWith('{') && spec.endsWith('}')) {
    return _dartSemanticColorRef(source, spec);
  }
  return 'colors.$spec';
}
