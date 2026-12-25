// ignore_for_file: implementation_imports
import 'package:flutter/foundation.dart' show mapEquals;
import 'package:material_ui/material_ui.dart' show Icons;
import 'package:flutter/widgets.dart';
import 'package:just_ui_core/just_ui_core.dart';
import 'package:just_ui_core/src/components/button/just_button.dart';
import 'package:just_ui_core/src/components/toast/just_toast.dart';
import 'package:just_ui_core/src/components/toast/just_toast_style.dart';
import 'package:just_ui_core/src/components/toast/just_toast_variants.dart';

import '../../theme/ink_paper_theme.dart';
import '../playground_props.dart';
import '../scene.dart';

/// Part 29, toast: a static success notification card for the catalog demo,
/// or a trigger that shows a real toast overlay when playground props are set.
Widget toastScene(BuildContext context, SceneContext scene) {
  if (scene.props.isEmpty) {
    return ConstrainedBox(
      constraints: const BoxConstraints(maxWidth: 240),
      child: JustToastSurface(
        variant: .success,
        message: scene.strings.text('saved'),
        description: scene.strings.text('savedBody'),
        icon: Icon(
          Icons.check_circle_outline,
          color: context.justColors.success,
          size: 18,
        ),
        descriptionTextStyle: TextStyle(
          fontFamily: InkPaperTheme.fontFamily,
          fontSize: 13,
          height: 18 / 13,
          color: context.justColors.textSecondary,
        ),
        showCloseButton: false,
        liveRegion: false,
      ),
    );
  }
  return _ToastPlayground(scene: scene);
}

class _ToastPlayground extends StatefulWidget {
  const _ToastPlayground({required this.scene});

  final SceneContext scene;

  @override
  State<_ToastPlayground> createState() => _ToastPlaygroundState();
}

class _ToastPlaygroundState extends State<_ToastPlayground> {
  late JustToastController _controller;

  JustToastController _createController(Map<String, Object> raw) {
    final PlaygroundProps props = PlaygroundProps(raw);
    return JustToastController(
      position: props.choice('position', ToastPosition.values, .bottomCenter),
    );
  }

  @override
  void initState() {
    super.initState();
    _controller = _createController(widget.scene.props);
  }

  @override
  void didUpdateWidget(covariant _ToastPlayground oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (!mapEquals(oldWidget.scene.props, widget.scene.props)) {
      _controller.forceDismissAll();
      final PlaygroundProps props = PlaygroundProps(widget.scene.props);
      final ToastPosition nextPosition = props.choice(
        'position',
        ToastPosition.values,
        .bottomCenter,
      );
      if (nextPosition != _controller.position) {
        final JustToastController old = _controller;
        _controller = JustToastController(position: nextPosition);
        old.dispose();
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return JustToastScope(
      controller: _controller,
      child: Center(
        child: IntrinsicWidth(
          child: JustButton(
            label: widget.scene.strings.text('save'),
            variant: .secondary,
            onPressed: _open,
          ),
        ),
      ),
    );
  }

  void _open() {
    final SceneContext scene = widget.scene;
    final PlaygroundProps props = PlaygroundProps(scene.props);
    _controller.show(
      message: props.text('title', scene.strings.text('saved')),
      description: props.text('description', scene.strings.text('savedBody')),
      variant: props.choice('variant', ToastVariant.values, .success),
      style: const JustToastStyle(minWidth: 200, maxWidth: 256),
    );
  }
}
