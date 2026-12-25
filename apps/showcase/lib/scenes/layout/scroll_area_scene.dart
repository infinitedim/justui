// ignore_for_file: implementation_imports
import 'package:flutter/widgets.dart';
import 'package:just_ui_core/just_ui_core.dart';
import 'package:just_ui_core/src/components/scroll/just_scroll_area.dart';
import 'package:just_ui_core/src/components/scroll/just_scroll_area_style.dart';

import '../../theme/ink_paper_theme.dart';
import '../playground_props.dart';
import '../scene.dart';
import 'control_box.dart';

const List<String> _componentPaths = <String>[
  'lib/widgets/button/',
  'lib/widgets/card/',
  'lib/widgets/input/',
  'lib/widgets/select/',
  'lib/widgets/dialog/',
  'lib/widgets/toast/',
];

const List<String> _extendedPaths = <String>[
  ..._componentPaths,
  'lib/widgets/badge/',
  'lib/widgets/tabs/',
  'lib/widgets/avatar/',
  'lib/widgets/switch/',
  'lib/widgets/slider/',
  'lib/widgets/sheet/',
  'lib/widgets/table/',
  'lib/widgets/checkbox/',
  'lib/widgets/radio/',
  'lib/widgets/accordion/',
];

/// Part scroll-area: 210 x 80 bordered viewport of six monospace component
/// paths with an always-visible scrollbar, like `KitPart` `scroll-area`.
Widget scrollAreaScene(BuildContext context, SceneContext scene) {
  if (scene.props.isNotEmpty) return _playgroundScrollArea(context, scene);
  final JustColorScheme colors = context.justColors;
  final double borderWidth = context.justPresetTokens.borderWidth;
  final TextStyle pathStyle = TextStyle(
    fontFamily: InkPaperTheme.monoFontFamily,
    fontSize: 12,
    height: 22 / 12,
    color: colors.textSecondary,
  );

  // Layer ControlBox behind JustScrollArea in an unclipped Stack so
  // JustScrollArea's outer focus indicator is never clipped by ControlBox.
  return SizedBox(
    width: 210,
    height: 80,
    child: Stack(
      clipBehavior: .none,
      children: <Widget>[
        const Positioned.fill(
          child: IgnorePointer(child: ControlBox(child: SizedBox.expand())),
        ),
        Positioned.fill(
          child: Padding(
            padding: .all(borderWidth),
            child: JustScrollArea(
              semanticsLabel: scene.strings.text('scrollAreaLabel'),
              thumbVisibility: true,
              trackVisibility: true,
              child: Padding(
                padding: const .fromLTRB(12, 8, 22, 8),
                child: Column(
                  mainAxisSize: .min,
                  crossAxisAlignment: .start,
                  children: <Widget>[
                    for (final String path in _componentPaths)
                      Text(path, style: pathStyle, maxLines: 1),
                  ],
                ),
              ),
            ),
          ),
        ),
      ],
    ),
  );
}

Widget _playgroundScrollArea(BuildContext context, SceneContext scene) {
  final PlaygroundProps props = PlaygroundProps(scene.props);
  final Axis direction = props.choice('direction', Axis.values, .vertical);
  final bool showScrollbar = props.flag('showScrollbar', fallback: true);
  final bool fadeEdges = props.flag('fadeEdges');
  final JustScrollFadeMode fadeMode = props.choice(
    'fadeMode',
    JustScrollFadeMode.values,
    .overlay,
  );
  final int count = props.integer('count', 6, min: 6, max: 16);
  final JustColorScheme colors = context.justColors;
  final double borderWidth = context.justPresetTokens.borderWidth;
  final List<String> paths = _extendedPaths.sublist(0, count);
  final TextStyle pathStyle = TextStyle(
    fontFamily: InkPaperTheme.monoFontFamily,
    fontSize: 12,
    height: 22 / 12,
    color: colors.textSecondary,
  );

  return SizedBox(
    width: 240,
    height: 112,
    child: Stack(
      clipBehavior: .none,
      children: <Widget>[
        const Positioned.fill(
          child: IgnorePointer(child: ControlBox(child: SizedBox.expand())),
        ),
        Positioned.fill(
          child: Padding(
            padding: .all(borderWidth),
            child: JustScrollArea(
              key: ValueKey<String>(direction.name),
              direction: direction,
              showScrollbar: showScrollbar,
              fadeEdges: fadeEdges,
              fadeMode: fadeMode,
              thumbVisibility: showScrollbar,
              trackVisibility: showScrollbar,
              semanticsLabel: scene.strings.text('scrollAreaLabel'),
              style: JustScrollAreaStyle(fadeColor: colors.surface),
              child: _buildScrollContent(
                paths: paths,
                style: pathStyle,
                direction: direction,
                showScrollbar: showScrollbar,
                innerHeight: 112 - 2 * borderWidth,
              ),
            ),
          ),
        ),
      ],
    ),
  );
}

Widget _buildScrollContent({
  required List<String> paths,
  required TextStyle style,
  required Axis direction,
  required bool showScrollbar,
  required double innerHeight,
}) {
  if (direction == .vertical) {
    return Padding(
      padding: .fromLTRB(12, 8, showScrollbar ? 22 : 12, 8),
      child: Column(
        mainAxisSize: .min,
        crossAxisAlignment: .start,
        children: <Widget>[
          for (final String path in paths)
            Text(path, style: style, maxLines: 1),
        ],
      ),
    );
  }
  return SizedBox(
    height: innerHeight,
    child: Padding(
      padding: .fromLTRB(12, 8, 12, showScrollbar ? 18 : 8),
      child: Row(
        mainAxisSize: .min,
        crossAxisAlignment: .center,
        children: <Widget>[
          for (int i = 0; i < paths.length; i++) ...<Widget>[
            if (i > 0) const SizedBox(width: 12),
            Text(paths[i], style: style, maxLines: 1),
          ],
        ],
      ),
    ),
  );
}
