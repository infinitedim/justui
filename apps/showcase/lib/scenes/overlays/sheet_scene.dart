// ignore_for_file: implementation_imports
import 'package:flutter/foundation.dart' show mapEquals;
import 'package:flutter/services.dart' show LogicalKeyboardKey;
import 'package:flutter/widgets.dart';
import 'package:just_ui_core/just_ui_core.dart';
import 'package:just_ui_core/src/components/button/just_button.dart';
import 'package:just_ui_core/src/components/sheet/just_sheet.dart';
import 'package:just_ui_core/src/components/sheet/just_sheet_style.dart';
import 'package:just_ui_core/src/components/sheet/just_sheet_variants.dart';

import '../../theme/ink_paper_theme.dart';
import '../playground_props.dart';
import '../scene.dart';

/// Part 30, sheet: an inline bottom panel for the catalog demo, or a
/// trigger that opens a real modal sheet when playground props are supplied.
Widget sheetScene(BuildContext context, SceneContext scene) {
  if (scene.props.isEmpty) {
    return ConstrainedBox(
      constraints: const BoxConstraints(maxWidth: 240),
      child: JustSheetSurface(
        direction: .bottom,
        showHandle: true,
        child: Text(
          scene.strings.text('share'),
          style: const TextStyle(
            fontFamily: InkPaperTheme.fontFamily,
            fontSize: 15,
            fontWeight: .w700,
          ),
        ),
      ),
    );
  }
  return _SheetPlayground(scene: scene);
}

class _SheetPlayground extends StatefulWidget {
  const _SheetPlayground({required this.scene});

  final SceneContext scene;

  @override
  State<_SheetPlayground> createState() => _SheetPlaygroundState();
}

class _SheetPlaygroundState extends State<_SheetPlayground> {
  final JustSheetController _controller = JustSheetController();

  @override
  void didUpdateWidget(covariant _SheetPlayground oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (!mapEquals(oldWidget.scene.props, widget.scene.props)) {
      _controller.forceDismissAll();
    }
  }

  @override
  Widget build(BuildContext context) {
    return JustSheetScope(
      controller: _controller,
      child: Center(
        child: IntrinsicWidth(
          child: JustButton(
            label: widget.scene.strings.text('share'),
            variant: .secondary,
            onPressed: _open,
          ),
        ),
      ),
    );
  }

  Future<void> _open() async {
    if (_controller.isVisible) return;
    final SceneContext scene = widget.scene;
    final PlaygroundProps props = PlaygroundProps(scene.props);
    final SheetDirection direction = props.choice(
      'direction',
      SheetDirection.values,
      .bottom,
    );
    final bool isVertical = direction == .bottom || direction == .top;
    final JustThemeData theme = context.readTheme();
    final BorderRadius resolvedRadius = theme.presetTokens.resolveBorderRadius(
      theme.radius,
    );
    await _controller.show<void>(
      direction: direction,
      barrierDismissable: props.flag('barrierDismissable', fallback: true),
      draggable: true,
      maxSize: 0.85,
      style: JustSheetStyle(
        borderWidth: theme.presetTokens.containerBorderWidth,
        borderColor: theme.presetTokens.resolveContainerBorderColor(
          theme.colors,
        ),
        borderRadius: resolvedRadius == .zero ? .zero : null,
      ),
      content: _buildContent(scene, props, isVertical),
    );
  }

  Widget _buildContent(
    SceneContext scene,
    PlaygroundProps props,
    bool isVertical,
  ) {
    final Widget body = Column(
      mainAxisSize: .min,
      crossAxisAlignment: .stretch,
      children: <Widget>[
        Text(
          props.text('title', scene.strings.text('share')),
          style: const TextStyle(fontWeight: .w700),
        ),
        const SizedBox(height: 14),
        Align(
          alignment: .centerEnd,
          child: IntrinsicWidth(
            child: JustButton(
              label: scene.strings.text('cancel'),
              size: .sm,
              variant: .secondary,
              onPressed: _controller.dismiss,
            ),
          ),
        ),
      ],
    );
    final Widget panel = CallbackShortcuts(
      bindings: <ShortcutActivator, VoidCallback>{
        const SingleActivator(LogicalKeyboardKey.escape): _controller.dismiss,
      },
      child: Focus(autofocus: true, child: body),
    );
    return isVertical ? panel : SizedBox(width: 200, child: panel);
  }
}
