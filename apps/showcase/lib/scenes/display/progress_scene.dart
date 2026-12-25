// ignore_for_file: implementation_imports
import 'package:flutter/widgets.dart';
import 'package:just_ui_core/src/components/progress/just_progress.dart';
import 'package:just_ui_core/src/components/progress/just_progress_variants.dart';

import '../playground_props.dart';
import '../scene.dart';
import 'display_look.dart';

const int _percent = 65;

/// Part 16, progress: a labeled determinate bar at 65 percent, like
/// `KitPart` `progress` (`max-w-55`).
///
/// Preserves the exact catalog demo when `scene.props` is empty. Otherwise
/// applies validated playground props.
Widget progressScene(BuildContext context, SceneContext scene) {
  final DisplayLook look = DisplayLook.of(context);
  final String defaultLabel = scene.strings.text('uploading');
  final TextStyle labelStyle = TextStyle(
    fontSize: 13,
    fontWeight: look.strongWeight,
    color: look.roles.textPrimary,
  );
  if (scene.props.isEmpty) {
    return _linearProgressFrame(
      label: defaultLabel,
      valueText: '$_percent%',
      labelStyle: labelStyle,
      showLabel: true,
      progress: JustProgress(
        value: _percent / 100,
        // React: an 8 px bar, 12 px with the ink outline in neobrutalism.
        size: look.bold ? .lg : .md,
        animationDuration: .zero,
      ),
    );
  }
  return _playgroundProgress(scene, defaultLabel, labelStyle);
}

Widget _playgroundProgress(
  SceneContext scene,
  String defaultLabel,
  TextStyle labelStyle,
) {
  final PlaygroundProps props = PlaygroundProps(scene.props);
  final JustProgressVariant variant = props.choice<JustProgressVariant>(
    'variant',
    JustProgressVariant.values,
    .linear,
  );
  final JustProgressSize size = props.choice<JustProgressSize>(
    'size',
    JustProgressSize.values,
    .md,
  );
  final double value = props.number(
    'value',
    _percent.toDouble(),
    min: 0,
    max: 100,
  );
  final bool indeterminate = props.flag('indeterminate');
  final bool showLabel = props.flag('showLabel', fallback: true);
  final String label = props.text('label', defaultLabel);
  final int percent = value.round();
  final double? resolvedValue = indeterminate ? null : value / 100;
  final String semanticsValue = indeterminate ? 'Loading' : '$percent%';

  if (variant == .circular) {
    return _circularProgressFrame(
      label: label,
      semanticsValue: semanticsValue,
      labelStyle: labelStyle,
      showLabel: showLabel,
      showInnerLabel: showLabel && !indeterminate,
      value: resolvedValue,
      size: size,
    );
  }

  return _linearProgressFrame(
    label: label,
    valueText: indeterminate ? null : '$percent%',
    semanticsValue: semanticsValue,
    labelStyle: labelStyle,
    showLabel: showLabel,
    progress: JustProgress(
      value: resolvedValue,
      size: size,
      animationDuration: .zero,
    ),
  );
}

Widget _circularProgressFrame({
  required String label,
  required String semanticsValue,
  required TextStyle labelStyle,
  required bool showLabel,
  required bool showInnerLabel,
  required double? value,
  required JustProgressSize size,
}) {
  return Semantics(
    container: true,
    label: label,
    value: semanticsValue,
    child: ExcludeSemantics(
      child: Column(
        mainAxisSize: .min,
        children: <Widget>[
          JustProgress.circular(
            value: value,
            size: size,
            showLabel: showInnerLabel,
            animationDuration: .zero,
          ),
          if (showLabel) ...<Widget>[
            const SizedBox(height: 8),
            ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 220),
              child: Text(
                label,
                style: labelStyle,
                overflow: .ellipsis,
                textAlign: .center,
              ),
            ),
          ],
        ],
      ),
    ),
  );
}

Widget _linearProgressFrame({
  required String label,
  required String? valueText,
  String? semanticsValue,
  required TextStyle labelStyle,
  required bool showLabel,
  required Widget progress,
}) {
  return Semantics(
    container: true,
    label: label,
    value: semanticsValue ?? valueText,
    child: ExcludeSemantics(
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 220),
        child: Column(
          mainAxisSize: .min,
          crossAxisAlignment: .stretch,
          children: <Widget>[
            if (showLabel) ...<Widget>[
              Row(
                mainAxisAlignment: .spaceBetween,
                children: <Widget>[
                  Flexible(
                    child: Text(label, style: labelStyle, overflow: .ellipsis),
                  ),
                  if (valueText != null) ...<Widget>[
                    const SizedBox(width: 8),
                    Text(valueText, style: labelStyle),
                  ],
                ],
              ),
              const SizedBox(height: 8),
            ],
            progress,
          ],
        ),
      ),
    ),
  );
}
