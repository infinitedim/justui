// ignore_for_file: implementation_imports
import 'package:flutter/widgets.dart';
import 'package:just_ui_core/just_ui_core.dart';
import 'package:just_ui_core/src/components/resizable/just_resizable.dart';

import '../playground_props.dart';
import '../scene.dart';
import 'control_box.dart';

/// Part resizable: Files and Editor panes split 40 / 60, like `KitPart`
/// `resizable`.
///
/// Uses core's `grip` handle variant (centered pill with dots) and a 24 px
/// interactive hit target to meet WCAG 2.2 AA target-size minimums while
/// matching the visual look of the React fallback.
Widget resizableScene(BuildContext context, SceneContext scene) {
  if (scene.props.isNotEmpty) return _playgroundResizable(context, scene);
  final JustColorScheme colors = context.justColors;
  final TextStyle label = context.justTypo.caption.copyWith(
    color: colors.textSecondary,
    fontWeight: .w600,
  );
  return ControlBox(
    // w-55 h-18 of the docs demo.
    width: 220,
    height: 72,
    child: JustResizable(
      handleVariant: .grip,
      handleHitSize: 24.0,
      splitterSemanticsLabel: scene.strings.text('splitterLabel'),
      children: <JustResizablePanel>[
        JustResizablePanel(
          initialSize: 0.4,
          child: _Pane(
            color: colors.surface,
            child: Text(scene.strings.text('files'), style: label),
          ),
        ),
        JustResizablePanel(
          initialSize: 0.6,
          child: _Pane(
            color: colors.sunken,
            child: Text(scene.strings.text('editor'), style: label),
          ),
        ),
      ],
    ),
  );
}

Widget _playgroundResizable(BuildContext context, SceneContext scene) {
  final PlaygroundProps props = PlaygroundProps(scene.props);
  final Axis direction = props.choice('direction', Axis.values, .horizontal);
  final JustResizableHandleVariant handleVariant = props.choice(
    'handleVariant',
    JustResizableHandleVariant.values,
    .grip,
  );
  final double ratio = props.number('ratio', 0.4, min: 0.2, max: 0.8);
  final bool collapsible = props.flag('collapsible');
  final JustColorScheme colors = context.justColors;
  final TextStyle label = context.justTypo.caption.copyWith(
    color: colors.textSecondary,
    fontWeight: .w600,
  );
  // JustResizable only re-initializes fractions when child count changes, so
  // key by configuration to apply updated ratio and axis values.
  final String keyName =
      '${direction.name}-${handleVariant.name}-${ratio.toStringAsFixed(2)}-$collapsible';
  return ControlBox(
    width: 240,
    height: direction == .vertical ? 160 : 96,
    child: JustResizable(
      key: ValueKey<String>(keyName),
      direction: direction,
      handleVariant: handleVariant,
      handleHitSize: 24.0,
      doubleTapBehavior: collapsible ? .toggle : .none,
      splitterSemanticsLabel: scene.strings.text('splitterLabel'),
      children: <JustResizablePanel>[
        _resizablePanel(
          ratio: ratio,
          collapsible: collapsible,
          color: colors.surface,
          text: scene.strings.text('files'),
          label: label,
        ),
        _resizablePanel(
          ratio: 1.0 - ratio,
          collapsible: false,
          color: colors.sunken,
          text: scene.strings.text('editor'),
          label: label,
        ),
      ],
    ),
  );
}

JustResizablePanel _resizablePanel({
  required double ratio,
  required bool collapsible,
  required Color color,
  required String text,
  required TextStyle label,
}) {
  return JustResizablePanel(
    initialSize: ratio,
    collapsible: collapsible,
    minSize: collapsible ? 32.0 : null,
    child: _Pane(
      color: color,
      child: Text(text, style: label, maxLines: 1, overflow: .ellipsis),
    ),
  );
}

/// One pane: a fill with its label centered.
class const _Pane({required final Color color, required final Widget child})
    extends StatelessWidget {
  @override
  Widget build(BuildContext context) => ColoredBox(
    color: color,
    child: Center(child: child),
  );
}
