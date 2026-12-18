// ignore_for_file: implementation_imports
import 'package:flutter/widgets.dart';
import 'package:flutter/foundation.dart' show mapEquals;
import 'package:just_ui_core/just_ui_core.dart';
import 'package:just_ui_core/src/components/button/just_button.dart';
import 'package:just_ui_core/src/components/dialog/just_dialog.dart';
import 'package:just_ui_core/src/components/dialog/just_dialog_variants.dart';
import 'package:just_ui_core/src/components/dialog/just_dialog_style.dart';

import '../../theme/ink_paper_theme.dart';
import '../scene.dart';
import '../playground_props.dart';

/// Part 29, dialog: an inline confirmation card with a destructive action,
/// matching `KitPart` `dialog` (`KitDialog`, `max-w-62.5`).
Widget dialogScene(BuildContext context, SceneContext scene) {
  if (scene.props.isNotEmpty) return _DialogPlayground(scene: scene);
  final String title = scene.strings.text('discardTitle');
  return Semantics(
    container: true,
    explicitChildNodes: true,
    label: title,
    child: ConstrainedBox(
      constraints: const BoxConstraints(maxWidth: 250),
      child: JustDialogSurface(
        child: Column(
          mainAxisSize: .min,
          crossAxisAlignment: .start,
          children: <Widget>[
            Text(
              title,
              style: const TextStyle(
                fontFamily: InkPaperTheme.fontFamily,
                fontSize: 15,
                fontWeight: .w700,
              ),
            ),
            const SizedBox(height: 14),
            Row(
              mainAxisAlignment: .end,
              children: <Widget>[
                JustButton(
                  label: scene.strings.text('cancel'),
                  variant: .secondary,
                  size: .sm,
                  onPressed: () {},
                ),
                const SizedBox(width: 8),
                JustButton(
                  label: scene.strings.text('discard'),
                  variant: .destructive,
                  size: .sm,
                  onPressed: () {},
                ),
              ],
            ),
          ],
        ),
      ),
    ),
  );
}

class _DialogPlayground extends StatefulWidget {
  const _DialogPlayground({required this.scene});
  final SceneContext scene;

  @override
  State<_DialogPlayground> createState() => _DialogPlaygroundState();
}

class _DialogPlaygroundState extends State<_DialogPlayground> {
  final JustDialogController _controller = JustDialogController();

  @override
  void didUpdateWidget(covariant _DialogPlayground oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (!mapEquals(oldWidget.scene.props, widget.scene.props)) {
      _controller.forceDismissAll();
    }
  }

  @override
  Widget build(BuildContext context) {
    return JustDialogScope(
      controller: _controller,
      child: Center(
        child: IntrinsicWidth(
          child: JustButton(
            label: widget.scene.strings.text('discard'),
            variant: .destructive,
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
    await _controller.show<void>(
      position: props.choice('position', DialogPosition.values, .center),
      barrierDismissable: props.flag('barrierDismissable', fallback: true),
      style: JustDialogStyle(
        maxWidth: 280,
        borderWidth: context.justPresetTokens.containerBorderWidth,
        borderColor: context.justPresetTokens.resolveContainerBorderColor(
          context.justColors,
        ),
        borderRadius:
            context.justPresetTokens.resolveBorderRadius(context.justRadius) ==
                BorderRadius.zero
            ? .zero
            : null,
      ),
      content: Column(
        mainAxisSize: .min,
        crossAxisAlignment: .stretch,
        children: <Widget>[
          Text(
            props.text('title', scene.strings.text('discardTitle')),
            style: const TextStyle(fontWeight: .w700),
          ),
          const SizedBox(height: 14),
          Wrap(
            alignment: .end,
            spacing: 8,
            children: <Widget>[
              IntrinsicWidth(
                child: JustButton(
                  label: scene.strings.text('cancel'),
                  size: .sm,
                  variant: .secondary,
                  onPressed: _controller.dismiss,
                ),
              ),
              IntrinsicWidth(
                child: JustButton(
                  label: scene.strings.text('discard'),
                  size: .sm,
                  variant: .destructive,
                  onPressed: _controller.dismiss,
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
