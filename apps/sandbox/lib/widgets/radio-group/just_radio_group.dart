// justui-meta: registry=6c0ae0e027d865f765c55ea9a5a058c6b131a502a999b42f7f69a59961eee441 local=7a708d7d08394afc7f484db4ee2368277eafdfab4d4f573e76a7c12fc4c6dd7f
import 'package:flutter/widgets.dart';
import 'package:sandbox/core/just_ui_core.dart';

import '../radio/just_radio.dart';

/// Configuration option for [JustRadioGroup].
class JustRadioOption<T> {
  /// The value associated with this option.
  final T value;

  /// The label widget to show for this option.
  final Widget label;

  /// Whether this option is explicitly disabled.
  final bool isDisabled;

  /// Creates a [JustRadioOption].
  const JustRadioOption({
    required this.value,
    required this.label,
    this.isDisabled = false,
  });
}

/// A container that groups and lays out multiple [JustRadio] buttons.
class JustRadioGroup<T> extends StatelessWidget {
  /// The currently selected value in the group.
  final T? value;

  /// The list of options available in this radio group.
  final List<JustRadioOption<T>> options;

  /// Callback executed when any option is selected.
  final ValueChanged<T>? onChanged;

  /// The direction to lay out the radio options. Defaults to [.vertical].
  final Axis direction;

  /// Custom spacing between radio items. If null, falls back to theme spacing.
  final double? spacing;

  /// Whether the entire radio group is disabled.
  final bool isDisabled;

  /// Creates a [JustRadioGroup].
  const JustRadioGroup({
    super.key,
    required this.value,
    required this.options,
    required this.onChanged,
    this.direction = .vertical,
    this.spacing,
    this.isDisabled = false,
  });

  @override
  Widget build(BuildContext context) {
    final JustSpacingScheme themeSpacing = context.justSpacing;
    final double resolvedSpacing = spacing ?? themeSpacing.md;

    return Flex(
      direction: direction,
      mainAxisSize: .min,
      crossAxisAlignment: direction == .vertical ? .start : .center,
      spacing: resolvedSpacing,
      children: <Widget>[
        for (final JustRadioOption<T> option in options)
          JustRadio<T>(
            value: option.value,
            groupValue: value,
            onChanged: option.isDisabled || isDisabled ? null : onChanged,
            label: option.label,
            isDisabled: option.isDisabled || isDisabled,
          ),
      ],
    );
  }
}
