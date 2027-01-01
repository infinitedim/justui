// ignore_for_file: implementation_imports
import 'package:flutter/widgets.dart';
import 'package:just_ui_core/just_ui_core.dart';
import 'package:just_ui_core/src/components/input/just_input.dart';
import 'package:just_ui_core/src/components/input/just_input_style.dart';

import '../scene.dart';
import '../playground_props.dart';

/// Part 15, input: the project name field, like `KitPart` `input`.
///
/// It starts at `just_ui` and validates as the visitor types with the same
/// rule as the React `KitInput` (`project`); an invalid value shows the
/// `badProject` message. The 240 px cap is the demo's `max-w-60`.
Widget inputScene(BuildContext context, SceneContext scene) {
  if (scene.props.isNotEmpty) {
    final PlaygroundProps props = PlaygroundProps(scene.props);
    final String initial = props.text('initialValue', 'just_ui');
    return Center(
      child: SizedBox(
        width: 240,
        child: _PlaygroundInput(
          key: ValueKey<String>(initial),
          initial: initial,
          props: props,
          errorMessage: scene.strings.text('badProject'),
        ),
      ),
    );
  }
  return ConstrainedBox(
    constraints: const BoxConstraints(maxWidth: 240),
    child: _ProjectField(
      label: scene.strings.text('project'),
      errorMessage: scene.strings.text('badProject'),
    ),
  );
}

class _PlaygroundInput extends StatefulWidget {
  const _PlaygroundInput({
    super.key,
    required this.initial,
    required this.props,
    required this.errorMessage,
  });
  final String initial;
  final PlaygroundProps props;
  final String errorMessage;

  @override
  State<_PlaygroundInput> createState() => _PlaygroundInputState();
}

class _PlaygroundInputState extends State<_PlaygroundInput> {
  late final TextEditingController _controller = TextEditingController(
    text: widget.initial,
  );

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final PlaygroundProps props = widget.props;
    final bool invalid =
        props.flag('validation') && !_projectRule.hasMatch(_controller.text);
    return SizedBox(
      width: 240,
      child: JustInput(
        label: props.text('label', 'Project name'),
        hint: props.text('hint', 'my_project'),
        controller: _controller,
        enabled: !props.flag('disabled'),
        readOnly: props.flag('readOnly'),
        showClearButton:
            props.flag('showClearButton') && !props.flag('readOnly'),
        errorText: invalid ? widget.errorMessage : null,
        onChanged: (_) => setState(() {}),
      ),
    );
  }
}

/// The `project` rule of the React `KitInput`.
final RegExp _projectRule = RegExp(r'^[a-z][a-z0-9_]*$');

class _ProjectField extends StatefulWidget {
  const _ProjectField({required this.label, required this.errorMessage});

  final String label;
  final String errorMessage;

  @override
  State<_ProjectField> createState() => _ProjectFieldState();
}

class _ProjectFieldState extends State<_ProjectField> {
  final TextEditingController _controller = TextEditingController(
    text: 'just_ui',
  );
  bool _invalid = false;

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  void _validate(String value) {
    final bool invalid = !_projectRule.hasMatch(value);
    if (invalid != _invalid) setState(() => _invalid = invalid);
  }

  @override
  Widget build(BuildContext context) {
    return JustInput(
      // Ink and Paper squares the neobrutalism field (spec section 6, like
      // the docs `--ip-radius-control: 0px`); core has no radius token for it.
      style: context.justPresetTokens.primaryEmphasis == .elevatedSurface
          ? const JustInputStyle(borderRadius: .zero)
          : null,
      label: widget.label,
      controller: _controller,
      onChanged: _validate,
      errorText: _invalid ? widget.errorMessage : null,
    );
  }
}
