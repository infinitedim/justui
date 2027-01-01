// ignore_for_file: implementation_imports
import 'package:flutter/widgets.dart';
import 'package:just_ui_core/just_ui_core.dart';
import 'package:just_ui_core/src/components/breadcrumb/just_breadcrumb.dart';
import 'package:material_ui/material_ui.dart' show Icons;

import '../playground_props.dart';
import '../scene.dart';

enum _BreadcrumbSeparator { chevron, slash, arrow }

/// Part 06, breadcrumb: the trail `lib > widgets > button` with `button` as
/// the current page, like `KitPart` `breadcrumb` (`KitBreadcrumb`).
///
/// The trail items are plain text as in React (no links), so the scene has
/// no tab stop. The chevron separator is the React one; the path segments
/// are code names and stay literal.
Widget breadcrumbScene(BuildContext context, SceneContext scene) {
  if (scene.props.isNotEmpty) {
    return _buildPlaygroundBreadcrumb(context, scene);
  }
  return Semantics(
    label: scene.strings.text('breadcrumb'),
    container: true,
    explicitChildNodes: true,
    child: JustBreadcrumb(
      separator: Icon(
        Icons.chevron_right,
        size: 14,
        color: context.justColors.textSecondary,
      ),
      items: const <JustBreadcrumbItem>[
        JustBreadcrumbItem(label: 'lib'),
        JustBreadcrumbItem(label: 'widgets'),
        JustBreadcrumbItem(label: 'button'),
      ],
    ),
  );
}

List<String> _trailSegments(int count) => switch (count) {
  2 => const <String>['lib'],
  4 => const <String>['lib', 'src', 'widgets'],
  5 => const <String>['lib', 'src', 'components', 'widgets'],
  _ => const <String>['lib', 'widgets'],
};

Widget? _resolveSeparator(
  BuildContext context,
  _BreadcrumbSeparator separator,
) {
  if (separator == .slash) return null;
  final IconData icon = separator == .arrow
      ? Icons.arrow_forward
      : Icons.chevron_right;
  return Icon(icon, size: 14, color: context.justColors.textSecondary);
}

Widget _buildPlaygroundBreadcrumb(BuildContext context, SceneContext scene) {
  final PlaygroundProps props = PlaygroundProps(scene.props);
  final int count = props.integer('count', 3, min: 2, max: 5);
  final int maxVisible = props.integer('maxVisible', 5, min: 2, max: 5);
  final String current = props.text('current', 'button');
  final bool showIcons = props.flag('showIcons');
  final _BreadcrumbSeparator separator = props.choice(
    'separator',
    _BreadcrumbSeparator.values,
    .chevron,
  );
  final List<String> trail = _trailSegments(count);
  final List<JustBreadcrumbItem> items = <JustBreadcrumbItem>[
    for (final String segment in trail)
      JustBreadcrumbItem(
        label: segment,
        icon: showIcons ? const Icon(Icons.folder_outlined, size: 16) : null,
        onTap: () {},
      ),
    JustBreadcrumbItem(
      label: current,
      icon: showIcons ? const Icon(Icons.code, size: 16) : null,
    ),
  ];

  return Semantics(
    label: scene.strings.text('breadcrumb'),
    container: true,
    explicitChildNodes: true,
    child: ConstrainedBox(
      constraints: const BoxConstraints(maxWidth: 280),
      child: JustBreadcrumb(
        maxItems: maxVisible < count ? maxVisible : null,
        separator: _resolveSeparator(context, separator),
        items: items,
      ),
    ),
  );
}
