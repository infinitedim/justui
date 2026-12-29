import 'dart:convert';
import 'dart:math' as math;

const Set<String> partNames = <String>{
  'primaryBg',
  'primaryFg',
  'primaryBorder',
  'secondaryBg',
  'secondaryBorder',
  'containerBorder',
  'controlBorder',
  'shadowColor',
  'selectedBg',
  'selectedFg',
};
const List<String> modes = <String>['light', 'dark'];
const List<String> _builtInPresets = <String>['default', 'neobrutalism'];

class TokenFailure implements Exception {
  final String message;
  TokenFailure(this.message);
  @override
  String toString() => message;
}

class TokenSource {
  final Map<String, dynamic> data;
  TokenSource(this.data);

  factory TokenSource.parse(String input) {
    final Object? decoded = jsonDecode(input);
    if (decoded is! Map<String, dynamic>) {
      throw TokenFailure('Token source must be an object');
    }
    return TokenSource(decoded);
  }

  Map<String, dynamic> section(String name) {
    final Object? value = data[name];
    if (value is! Map<String, dynamic>) {
      throw TokenFailure('$name must be an object');
    }
    return value;
  }

  List<String> get presets => section('presets').keys.toList()..sort();

  Map<String, dynamic> presetOverrides(String preset) =>
      (section('presets')[preset] as Map<String, dynamic>)['roleOverrides']
          as Map<String, dynamic>;

  String roleRef(String mode, String name, [String? preset]) {
    final Map<String, dynamic> roleMap =
        section('roles')[mode] as Map<String, dynamic>;
    final Object? value =
        (preset == null ? null : presetOverrides(preset)[name]) ??
        roleMap[name];
    if (value is! String) throw TokenFailure('Unknown role: $name');
    return value;
  }

  String partSpec(String preset, String name, String mode) {
    final Map<String, dynamic> partMap =
        (section('presets')[preset] as Map<String, dynamic>)['parts']
            as Map<String, dynamic>;
    final Object? value = partMap[name];
    if (value is String) return value;
    if (value is Map<String, dynamic> && value[mode] is String) {
      return value[mode] as String;
    }
    throw TokenFailure('Unknown part: $name');
  }

  String resolve(String reference, [List<String> path = const <String>[]]) {
    if (!reference.startsWith('{') || !reference.endsWith('}')) {
      throw TokenFailure('Expected reference at ${path.join('.')}');
    }
    final String key = reference.substring(1, reference.length - 1);
    if (path.contains(key)) {
      throw TokenFailure(
        'Reference cycle: ${<String>[...path, key].join(' -> ')}',
      );
    }
    dynamic value = data;
    for (final String segment in key.split('.')) {
      if (value is! Map<String, dynamic> || !value.containsKey(segment)) {
        throw TokenFailure('Unknown reference: $key');
      }
      value = value[segment];
    }
    if (value is Map<String, dynamic>) {
      if (value['\$value'] is String) return value['\$value'] as String;
      if (value['base'] is String && value['alpha'] is num) {
        final double alpha = (value['alpha'] as num).toDouble();
        if (!alpha.isFinite || alpha < 0 || alpha > 1) {
          throw TokenFailure('Invalid alpha at $key: $alpha');
        }
        return rgba(
          resolve(value['base'] as String, <String>[...path, key]),
          alpha,
        );
      }
    }
    if (value is String) return resolve(value, <String>[...path, key]);
    throw TokenFailure('Reference $key is not a color');
  }

  String role(String mode, String name, [String? preset]) =>
      resolve(roleRef(mode, name, preset));

  String part(String mode, String preset, String name) {
    final String spec = partSpec(preset, name, mode);
    if (spec == 'transparent') return 'transparent';
    if (spec.startsWith('{') && spec.endsWith('}')) return resolve(spec);
    return role(mode, spec, preset);
  }

  void validate() {
    const Set<String> top = <String>{
      'meta',
      'tint',
      'neutral',
      'status',
      'alpha',
      'roles',
      'presets',
      'contrast',
      'fonts',
    };
    if (data.keys.toSet().difference(top).isNotEmpty ||
        top.difference(data.keys.toSet()).isNotEmpty) {
      throw TokenFailure('Unknown or missing top-level section');
    }
    final Map<String, dynamic> meta = section('meta');
    if (meta['version'] != 1) {
      throw TokenFailure('Unsupported token format version');
    }
    _validateColors();
    _validatePresets();
    _validateContrast();
  }

  void _validateColors() {
    final Map<String, dynamic> tint =
        section('tint')['default'] as Map<String, dynamic>;
    final double hue = (tint['hue'] as num).toDouble();
    final double chroma = (tint['chroma'] as num).toDouble();
    for (final MapEntry<String, dynamic> entry in section('neutral').entries) {
      final Map<String, dynamic> color = entry.value as Map<String, dynamic>;
      final Object? hex = color['\$value'];
      final Object? lightness = color['oklchL'];
      if (color['\$type'] != 'color' ||
          hex is! String ||
          !RegExp(r'^#[0-9a-f]{6}$').hasMatch(hex) ||
          lightness is! num) {
        throw TokenFailure('Invalid neutral ${entry.key}');
      }
      final String rebuilt = oklchHex(
        lightness.toDouble(),
        entry.key == 'n1000' ? 0 : chroma,
        hue,
      );
      for (int channel = 1; channel < 7; channel += 2) {
        final int expected = int.parse(
          hex.substring(channel, channel + 2),
          radix: 16,
        );
        final int actual = int.parse(
          rebuilt.substring(channel, channel + 2),
          radix: 16,
        );
        if ((expected - actual).abs() > 1) {
          throw TokenFailure(
            'OKLCH drift at neutral.${entry.key}: $hex vs $rebuilt',
          );
        }
      }
    }
    for (final MapEntry<String, dynamic> entry in section('status').entries) {
      if (entry.value is! Map<String, dynamic>) {
        throw TokenFailure('Invalid status ${entry.key}');
      }
      final Map<String, dynamic> values = entry.value as Map<String, dynamic>;
      for (final String mode in modes) {
        final dynamic color = values[mode];
        if (color is! Map<String, dynamic> ||
            color['\$type'] != 'color' ||
            color['\$value'] is! String ||
            !RegExp(r'^#[0-9a-f]{6}$').hasMatch(color['\$value'] as String)) {
          throw TokenFailure('Invalid status ${entry.key}.$mode');
        }
      }
    }
    for (final String mode in modes) {
      _validateAlphaRef('{alpha.scrim.$mode}');
    }
    _validateAlphaRef('{alpha.inkShadow.dark}');
    for (final String mode in modes) {
      for (final MapEntry<String, dynamic> entry
          in (section('roles')[mode] as Map<String, dynamic>).entries) {
        if (entry.value is! String) {
          throw TokenFailure('Invalid role ${entry.key}');
        }
        resolve(entry.value as String);
      }
    }
  }

  void _validatePresets() {
    final Set<String> roleNames =
        (section('roles')['light'] as Map<String, dynamic>).keys.toSet();
    final Map<String, dynamic> presetMap = section('presets');
    if (!_builtInPresets.every(presetMap.containsKey)) {
      throw TokenFailure('Missing built-in preset');
    }
    final RegExp presetName = RegExp(r'^[a-z][a-z0-9]*$');
    for (final String preset in presets) {
      if (!presetName.hasMatch(preset)) {
        throw TokenFailure('Invalid preset name: $preset');
      }
      final Map<String, dynamic> spec =
          presetMap[preset] as Map<String, dynamic>;
      final Map<String, dynamic> parts = spec['parts'] as Map<String, dynamic>;
      if (parts.keys.toSet().difference(partNames).isNotEmpty ||
          partNames.difference(parts.keys.toSet()).isNotEmpty) {
        throw TokenFailure('Missing or unknown parts in $preset');
      }
      for (final MapEntry<String, dynamic> entry in parts.entries) {
        _validatePartEntry(preset, entry.key, entry.value, roleNames);
      }
      final Map<String, dynamic> overrides =
          spec['roleOverrides'] as Map<String, dynamic>;
      for (final MapEntry<String, dynamic> entry in overrides.entries) {
        if (!roleNames.contains(entry.key) ||
            entry.value is! String ||
            !(entry.value as String).startsWith('{neutral.') &&
                !(entry.value as String).startsWith('{status.')) {
          throw TokenFailure('Invalid role override $preset.${entry.key}');
        }
        resolve(entry.value as String);
      }
    }
  }

  void _validatePartEntry(
    String preset,
    String name,
    Object? value,
    Set<String> roleNames,
  ) {
    if (value is String) {
      _validatePartValue(preset, name, value, roleNames);
      return;
    }
    if (value is Map<String, dynamic>) {
      final Set<String> expectedModes = modes.toSet();
      final Set<String> keys = value.keys.toSet();
      if (keys.difference(expectedModes).isNotEmpty ||
          expectedModes.difference(keys).isNotEmpty) {
        throw TokenFailure('Invalid part modes in $preset.$name');
      }
      for (final String mode in modes) {
        _validatePartValue(preset, '$name.$mode', value[mode], roleNames);
      }
      return;
    }
    throw TokenFailure('Invalid part $preset.$name: $value');
  }

  void _validatePartValue(
    String preset,
    String name,
    Object? value,
    Set<String> roleNames,
  ) {
    if (value is String) {
      if (value == 'transparent' || roleNames.contains(value)) return;
      if (value.startsWith('{alpha.') && value.endsWith('}')) {
        _validateAlphaRef(value);
        return;
      }
    }
    throw TokenFailure('Invalid part $preset.$name: $value');
  }

  void _validateAlphaRef(String reference) {
    if (!RegExp(r'^\{alpha\.[a-zA-Z0-9]+\.(light|dark)\}$')
        .hasMatch(reference)) {
      throw TokenFailure('Invalid alpha reference: $reference');
    }
    final List<String> segments = reference
        .substring(1, reference.length - 1)
        .split('.');
    final Object? group = section('alpha')[segments[1]];
    final Object? entry = group is Map<String, dynamic>
        ? group[segments[2]]
        : null;
    if (entry == null) {
      throw TokenFailure('Unknown reference: ${segments.join('.')}');
    }
    if (entry is! Map<String, dynamic> ||
        entry['base'] is! String ||
        entry['alpha'] is! num) {
      throw TokenFailure('Invalid alpha entry: $reference');
    }
    resolve(reference);
  }

  void _validateContrast() {
    final Object? rules = data['contrast'];
    if (rules is! List<Object?>) throw TokenFailure('contrast must be a list');
    for (final Object? raw in rules) {
      final Map<String, dynamic> rule = raw as Map<String, dynamic>;
      final String foreground = rule['fg'] as String;
      final List<String> backgrounds = (rule['on'] as List<Object?>)
          .cast<String>();
      final double minimum = (rule['min'] as num).toDouble();
      final List<String> ruleModes =
          (rule['modes'] as List<Object?>?)?.cast<String>() ?? modes;
      final List<String> rulePresets =
          (rule['presets'] as List<Object?>?)?.cast<String>() ?? presets;
      for (final String preset in rulePresets) {
        for (final String mode in ruleModes) {
          final String fg = foreground.startsWith('part:')
              ? part(mode, preset, foreground.substring(5))
              : role(mode, foreground, preset);
          for (final String background in backgrounds) {
            final String bg = background.startsWith('part:')
                ? part(mode, preset, background.substring(5))
                : role(mode, background, preset);
            final double ratio = contrastRatio(fg, bg);
            if (ratio < minimum) {
              throw TokenFailure(
                'CONTRAST FAIL $preset/$mode: '
                '$foreground on $background = ${ratio.toStringAsFixed(2)} < $minimum',
              );
            }
          }
        }
      }
    }
  }
}

String rgba(String hex, double alpha) {
  final Iterable<int> channels = <int>[
    1,
    3,
    5,
  ].map((int i) => int.parse(hex.substring(i, i + 2), radix: 16));
  return 'rgba(${channels.join(', ')}, $alpha)';
}

double contrastRatio(String foreground, String background) {
  double luminance(String hex) {
    final List<double> channels = <int>[1, 3, 5].map((int i) {
      final double channel =
          int.parse(hex.substring(i, i + 2), radix: 16) / 255;
      return channel <= 0.04045
          ? channel / 12.92
          : math.pow((channel + 0.055) / 1.055, 2.4).toDouble();
    }).toList();
    return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
  }

  final double a = luminance(foreground);
  final double b = luminance(background);
  return (math.max(a, b) + 0.05) / (math.min(a, b) + 0.05);
}

String oklchHex(double lightness, double chroma, double hue) {
  final double angle = hue * math.pi / 180;
  final double a = chroma * math.cos(angle);
  final double b = chroma * math.sin(angle);
  final double l = math
      .pow(lightness + 0.3963377774 * a + 0.2158037573 * b, 3)
      .toDouble();
  final double m = math
      .pow(lightness - 0.1055613458 * a - 0.0638541728 * b, 3)
      .toDouble();
  final double s = math
      .pow(lightness - 0.0894841775 * a - 1.2914855480 * b, 3)
      .toDouble();
  final List<double> linear = <double>[
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s,
  ];
  final Iterable<String> channels = linear.map((double channel) {
    final double srgb = channel <= 0.0031308
        ? 12.92 * channel
        : 1.055 * math.pow(channel, 1 / 2.4) - 0.055;
    return ((srgb.toDouble().clamp(0, 1) * 255).round())
        .toRadixString(16)
        .padLeft(2, '0');
  });
  return '#${channels.join()}';
}
