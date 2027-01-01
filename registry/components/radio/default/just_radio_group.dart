import 'package:flutter/services.dart' show KeyDownEvent, KeyEvent;
import 'package:flutter/widgets.dart';
import 'package:just_ui_core/src/theme/schemes/spacing_scheme.dart';

import '../../theme/theme_provider.dart';
import 'just_radio.dart';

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
class JustRadioGroup<T> extends StatefulWidget {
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
  State<JustRadioGroup<T>> createState() => _JustRadioGroupState<T>();
}

class _JustRadioGroupState<T> extends State<JustRadioGroup<T>> {
  late List<FocusNode> _focusNodes;

  bool get _isGroupInteractive =>
      !widget.isDisabled && widget.onChanged != null;

  @override
  void initState() {
    super.initState();
    _focusNodes = .generate(widget.options.length, (_) => FocusNode());
    _syncRovingTabStops();
  }

  @override
  void didUpdateWidget(covariant JustRadioGroup<T> oldWidget) {
    super.didUpdateWidget(oldWidget);
    final int targetLength = widget.options.length;
    if (targetLength > _focusNodes.length) {
      _focusNodes.addAll(
        .generate(targetLength - _focusNodes.length, (_) => FocusNode()),
      );
    } else if (targetLength < _focusNodes.length) {
      for (int i = targetLength; i < _focusNodes.length; i++) {
        _focusNodes[i].dispose();
      }
      _focusNodes.removeRange(targetLength, _focusNodes.length);
    }
    _syncRovingTabStops();
  }

  @override
  void dispose() {
    for (final FocusNode node in _focusNodes) {
      node.dispose();
    }
    super.dispose();
  }

  int _resolveTabStopIndex() {
    final int selectedIndex = widget.options.indexWhere(
      (JustRadioOption<T> opt) =>
          opt.value == widget.value && !opt.isDisabled && _isGroupInteractive,
    );
    if (selectedIndex >= 0) return selectedIndex;
    return widget.options.indexWhere(
      (JustRadioOption<T> opt) => !opt.isDisabled && _isGroupInteractive,
    );
  }

  void _syncRovingTabStops() {
    final int tabStop = _resolveTabStopIndex();
    for (int i = 0; i < _focusNodes.length; i++) {
      final bool enabled = _isGroupInteractive && !widget.options[i].isDisabled;
      _focusNodes[i].canRequestFocus = enabled;
      _focusNodes[i].skipTraversal = !enabled || i != tabStop;
    }
  }

  KeyEventResult _handleKeyEvent(FocusNode node, KeyEvent event) {
    if (event is! KeyDownEvent || !_isGroupInteractive) return .ignored;
    final bool isRtl = Directionality.of(context) == .rtl;
    final int? delta = switch (event.logicalKey) {
      .arrowDown => 1,
      .arrowUp => -1,
      .arrowRight => isRtl ? -1 : 1,
      .arrowLeft => isRtl ? 1 : -1,
      _ => null,
    };
    if (delta == null) return .ignored;

    final int count = widget.options.length;
    if (count == 0) return .ignored;

    int current = _focusNodes.indexWhere((FocusNode n) => n.hasFocus);
    if (current < 0) {
      current = _resolveTabStopIndex();
    }
    if (current < 0) return .ignored;

    int candidate = current;
    for (int i = 0; i < count; i++) {
      candidate = (candidate + delta + count) % count;
      if (!widget.options[candidate].isDisabled) {
        _focusNodes[candidate].requestFocus();
        final T nextValue = widget.options[candidate].value;
        if (nextValue != widget.value) {
          widget.onChanged?.call(nextValue);
        }
        return .handled;
      }
    }
    return .ignored;
  }

  @override
  Widget build(BuildContext context) {
    final JustSpacingScheme themeSpacing = context.justSpacing;
    final double resolvedSpacing = widget.spacing ?? themeSpacing.md;

    return Semantics(
      container: true,
      explicitChildNodes: true,
      enabled: _isGroupInteractive,
      child: Focus(
        canRequestFocus: false,
        skipTraversal: true,
        onKeyEvent: _handleKeyEvent,
        child: Flex(
          direction: widget.direction,
          mainAxisSize: .min,
          crossAxisAlignment: widget.direction == .vertical ? .start : .center,
          spacing: resolvedSpacing,
          children: <Widget>[
            for (int i = 0; i < widget.options.length; i++)
              JustRadio<T>(
                value: widget.options[i].value,
                groupValue: widget.value,
                focusNode: _focusNodes[i],
                onChanged: widget.options[i].isDisabled || !_isGroupInteractive
                    ? null
                    : widget.onChanged,
                label: widget.options[i].label,
                isDisabled: widget.options[i].isDisabled || widget.isDisabled,
              ),
          ],
        ),
      ),
    );
  }
}
