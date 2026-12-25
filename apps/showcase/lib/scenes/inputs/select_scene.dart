// ignore_for_file: implementation_imports
import 'package:flutter/widgets.dart';
import 'package:just_ui_core/src/components/select/just_select.dart';
import 'package:just_ui_core/src/components/select/just_select_variants.dart';

import '../playground_props.dart';
import '../scene.dart';

/// Part 20, select: the frequency dropdown, like `KitPart` `select`.
///
/// Expands inline below the trigger so the open menu stays within the
/// host view without clipping, capped at `220` px (`max-w-55`) and starting
/// on `weekly`.
Widget selectScene(BuildContext context, SceneContext scene) {
  if (scene.props.isNotEmpty) return _playgroundSelect(scene);
  return ConstrainedBox(
    constraints: const BoxConstraints(maxWidth: 220),
    child: _FrequencySelect(
      label: scene.strings.text('frequency'),
      weeklyLabel: scene.strings.text('weekly'),
      monthlyLabel: scene.strings.text('monthly'),
    ),
  );
}

Widget _playgroundSelect(SceneContext scene) {
  final PlaygroundProps props = PlaygroundProps(scene.props);
  final String rawValue = props.text('value', 'weekly');
  final String? initialValue = switch (rawValue) {
    'none' => null,
    'monthly' => 'monthly',
    _ => 'weekly',
  };
  return Center(
    child: ConstrainedBox(
      constraints: const BoxConstraints(maxWidth: 220),
      child: _FrequencySelect(
        label: props.text('label', scene.strings.text('frequency')),
        placeholder: props.text('placeholder', 'Select frequency'),
        weeklyLabel: scene.strings.text('weekly'),
        monthlyLabel: scene.strings.text('monthly'),
        initialValue: initialValue,
        size: props.choice('size', JustSelectSize.values, .md),
        searchable: props.flag('searchable'),
        enabled: !props.flag('disabled'),
        errorText: props.flag('error') ? 'Select a frequency.' : null,
        maxDropdownHeight: 200,
      ),
    ),
  );
}

class _FrequencySelect extends StatefulWidget {
  const _FrequencySelect({
    required this.label,
    required this.weeklyLabel,
    required this.monthlyLabel,
    this.placeholder,
    this.initialValue = 'weekly',
    this.size = .md,
    this.searchable = false,
    this.enabled = true,
    this.errorText,
    this.maxDropdownHeight = 300,
  });

  final String label;
  final String weeklyLabel;
  final String monthlyLabel;
  final String? placeholder;
  final String? initialValue;
  final JustSelectSize size;
  final bool searchable;
  final bool enabled;
  final String? errorText;
  final int maxDropdownHeight;

  @override
  State<_FrequencySelect> createState() => _FrequencySelectState();
}

class _FrequencySelectState extends State<_FrequencySelect> {
  late String? _selected = widget.initialValue;

  @override
  void didUpdateWidget(_FrequencySelect oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.initialValue != widget.initialValue) {
      _selected = widget.initialValue;
    }
  }

  @override
  Widget build(BuildContext context) {
    return JustSelect<String>(
      label: widget.label,
      placeholder: widget.placeholder,
      value: _selected,
      size: widget.size,
      searchable: widget.searchable,
      enabled: widget.enabled,
      errorText: widget.errorText,
      maxDropdownHeight: widget.maxDropdownHeight,
      inlineDropdown: true,
      onChanged: (String value) => setState(() => _selected = value),
      options: <JustSelectOption<String>>[
        JustSelectOption<String>(value: 'weekly', label: widget.weeklyLabel),
        JustSelectOption<String>(value: 'monthly', label: widget.monthlyLabel),
      ],
    );
  }
}
