/// Reads the component's whitelisted values from an already validated view.
class const PlaygroundProps(final Map<String, Object> values) {
  /// A short printable ASCII label, or the scene's original default.
  String text(String key, String fallback) {
    final Object? value = values[key];
    return value is String &&
            value.trim().isNotEmpty &&
            RegExp(r'^[ -~]{1,40}$').hasMatch(value)
        ? value
        : fallback;
  }

  /// A typed boolean, preserving the supplied default on invalid input.
  bool flag(String key, {bool fallback = false}) {
    final Object? value = values[key];
    return value is bool ? value : fallback;
  }

  /// Selects a known enum member by its name.
  T choice<T extends Enum>(String key, List<T> options, T fallback) {
    for (final T option in options) {
      if (option.name == values[key]) return option;
    }
    return fallback;
  }
}
