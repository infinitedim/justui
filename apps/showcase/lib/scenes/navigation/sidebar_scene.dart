// ignore_for_file: implementation_imports
import 'package:flutter/widgets.dart';
import 'package:just_ui_core/just_ui_core.dart';
import 'package:just_ui_core/src/components/sidebar/just_sidebar.dart';
import 'package:just_ui_core/src/components/sidebar/just_sidebar_variants.dart';
import 'package:material_ui/material_ui.dart' show Icons;

import '../playground_props.dart';
import '../scene.dart';

/// Part sidebar: compact 220 px vertical section panel with `Components`
/// active by default, like `KitPart` `sidebar` (`KitSidebar`).
Widget sidebarScene(BuildContext context, SceneContext scene) =>
    _SidebarDemo(scene: scene);

class const _SidebarDemo({required final SceneContext scene})
    extends StatefulWidget {
  @override
  State<_SidebarDemo> createState() => _SidebarDemoState();
}

class _SidebarDemoState extends State<_SidebarDemo> {
  int _selectedIndex = 1;

  int _configuredSelected(Map<String, Object> raw) {
    if (raw.isEmpty) return 1;
    return PlaygroundProps(raw).integer('selectedIndex', 1, min: 0, max: 2);
  }

  @override
  void initState() {
    super.initState();
    _selectedIndex = _configuredSelected(widget.scene.props);
  }

  @override
  void didUpdateWidget(covariant _SidebarDemo oldWidget) {
    super.didUpdateWidget(oldWidget);
    final bool modeChanged =
        oldWidget.scene.props.isEmpty != widget.scene.props.isEmpty;
    final int prev = _configuredSelected(oldWidget.scene.props);
    final int next = _configuredSelected(widget.scene.props);
    if (modeChanged || prev != next) _selectedIndex = next;
  }

  Widget _buildHeader(BuildContext context, bool isCollapsed) {
    if (isCollapsed) {
      return const Center(child: Icon(Icons.layers_outlined, size: 20));
    }
    return Row(
      children: <Widget>[
        const Icon(Icons.layers_outlined, size: 20),
        const SizedBox(width: 8),
        Expanded(
          child: Text(
            'JustUI',
            maxLines: 1,
            overflow: .ellipsis,
            style: context.justTypo.bodyMd.copyWith(
              fontWeight: .w600,
              color: context.justColors.textPrimary,
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildFooter(BuildContext context, bool isCollapsed) {
    if (isCollapsed) {
      return const Center(child: Icon(Icons.person_outline, size: 20));
    }
    return Row(
      children: <Widget>[
        const Icon(Icons.person_outline, size: 18),
        const SizedBox(width: 8),
        Expanded(
          child: Text(
            'v0.1.0',
            maxLines: 1,
            overflow: .ellipsis,
            style: context.justTypo.caption.copyWith(
              color: context.justColors.textSecondary,
            ),
          ),
        ),
      ],
    );
  }

  @override
  Widget build(BuildContext context) {
    final bool isPlayground = widget.scene.props.isNotEmpty;
    final PlaygroundProps props = PlaygroundProps(widget.scene.props);
    final JustSidebarVariant variant = isPlayground
        ? props.choice('variant', JustSidebarVariant.values, .inset)
        : .inset;
    final bool isCollapsed = isPlayground && props.flag('isCollapsed');
    final bool showHeader = isPlayground && props.flag('showHeader');
    final bool showFooter = isPlayground && props.flag('showFooter');
    final double width = isPlayground
        ? props.number('width', 220, min: 180, max: 260)
        : 220;
    final List<String> labels = widget.scene.strings.list('sidebar');
    final String overview = labels.isNotEmpty ? labels[0] : 'Overview';
    final String components = labels.length > 1 ? labels[1] : 'Components';
    final String settings = labels.length > 2 ? labels[2] : 'Settings';

    // JustSidebar stretches to maxHeight when height constraints are bounded,
    // so UnconstrainedBox keeps it sized to its 3 items.
    return UnconstrainedBox(
      alignment: .topLeft,
      child: JustSidebar(
        variant: variant,
        width: width,
        isCollapsed: isCollapsed,
        autoCollapse: false,
        header: showHeader ? _buildHeader(context, isCollapsed) : null,
        footer: showFooter ? _buildFooter(context, isCollapsed) : null,
        selectedIndex: _selectedIndex,
        onItemSelected: (int index) => setState(() => _selectedIndex = index),
        semanticsLabel: widget.scene.strings.text('sidebarLabel'),
        items: <JustSidebarItem>[
          JustSidebarItem(
            label: overview,
            icon: const Icon(Icons.dashboard_outlined, size: 16),
          ),
          JustSidebarItem(
            label: components,
            icon: const Icon(Icons.widgets_outlined, size: 16),
          ),
          JustSidebarItem(
            label: settings,
            icon: const Icon(Icons.settings_outlined, size: 16),
          ),
        ],
      ),
    );
  }
}
