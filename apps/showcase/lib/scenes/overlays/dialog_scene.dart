// ignore_for_file: implementation_imports
import 'package:flutter/widgets.dart';
import 'package:flutter/foundation.dart' show mapEquals;
import 'package:just_ui_core/just_ui_core.dart';
import 'package:just_ui_core/src/components/button/just_button.dart';
import 'package:just_ui_core/src/components/dialog/just_dialog.dart';
import 'package:just_ui_core/src/components/dialog/just_dialog_variants.dart';
import 'package:just_ui_core/src/components/dialog/just_dialog_style.dart';

import '../scene.dart';
import '../playground_props.dart';

/// Part 29, dialog: a destructive trigger that opens a real modal dialog
/// with a dimmed scrim and Cancel/Discard/Escape dismissal.
Widget dialogScene(BuildContext context, SceneContext scene) =>
    _DialogPlayground(scene: scene);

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
    final bool isPlayground = widget.scene.props.isNotEmpty;
    final Widget trigger = IntrinsicWidth(
      child: JustButton(
        label: widget.scene.strings.text('discard'),
        variant: .destructive,
        onPressed: _open,
      ),
    );
    return JustDialogScope(
      controller: _controller,
      child: isPlayground
          ? Center(child: trigger)
          : Row(mainAxisSize: .min, children: <Widget>[trigger]),
    );
  }

  Future<void> _open() async {
    if (_controller.isVisible) return;
    final SceneContext scene = widget.scene;
    final PlaygroundProps props = PlaygroundProps(scene.props);
    final bool isPlayground = scene.props.isNotEmpty;
    await _controller.show<void>(
      position: props.choice('position', DialogPosition.values, .center),
      barrierDismissable: props.flag('barrierDismissable', fallback: true),
      style: JustDialogStyle(
        maxWidth: isPlayground ? 280 : 224,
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
