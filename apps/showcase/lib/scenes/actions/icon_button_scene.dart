// ignore_for_file: implementation_imports
import 'package:flutter/widgets.dart';
import 'package:just_ui_core/src/components/button/just_button_variants.dart';
import 'package:just_ui_core/src/components/button/just_icon_button.dart';
import 'package:material_ui/material_ui.dart' show Icons;

import '../playground_props.dart';
import '../scene.dart';

/// Part 14, icon-button: a square secondary button that holds one plus
/// icon, like `KitPart` `icon-button` (`KitIconButton`, size 40).
///
/// The tooltip is the accessible name, the `aria-label` of the React demo.
Widget iconButtonScene(BuildContext context, SceneContext scene) {
  if (scene.props.isNotEmpty) return _playgroundIconButton(scene);
  return JustIconButton(
    icon: const Icon(Icons.add),
    tooltip: scene.strings.text('add'),
    variant: .secondary,
    onPressed: () {},
  );
}

Widget _playgroundIconButton(SceneContext scene) {
  final PlaygroundProps props = PlaygroundProps(scene.props);
  return Center(
    child: JustIconButton(
      icon: _icon(props.text('icon', 'add')),
      tooltip: props.text('tooltip', scene.strings.text('add')),
      variant: props.choice('variant', JustButtonVariant.values, .secondary),
      size: props.choice('size', JustButtonSize.values, .md),
      isLoading: props.flag('loading'),
      isDisabled: props.flag('disabled'),
      onPressed: () {},
    ),
  );
}

Widget _icon(String name) => switch (name) {
  'share' => const Icon(Icons.share),
  'delete' => const Icon(Icons.delete_outline),
  'refresh' => const Icon(Icons.refresh),
  _ => const Icon(Icons.add),
};
