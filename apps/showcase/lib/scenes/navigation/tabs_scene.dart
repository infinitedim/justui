// ignore_for_file: implementation_imports
import 'package:flutter/widgets.dart';
import 'package:just_ui_core/just_ui_core.dart';
import 'package:just_ui_core/src/components/tabs/just_tabs.dart';
import 'package:just_ui_core/src/components/tabs/just_tabs_variants.dart';
import 'package:material_ui/material_ui.dart' show Icons;

import '../playground_props.dart';
import '../scene.dart';

/// Part tabs: underlined tab bar (`Account`, `Billing`, `Team`), like
/// `KitPart` `tabs` (`KitTabs`).
Widget tabsScene(BuildContext context, SceneContext scene) =>
    _TabsDemo(scene: scene);

class const _TabsDemo({required final SceneContext scene})
    extends StatefulWidget {
  @override
  State<_TabsDemo> createState() => _TabsDemoState();
}

class _TabsDemoState extends State<_TabsDemo> {
  late JustTabController _controller;

  List<String> get _labels {
    final List<String> raw = widget.scene.strings.list('tabs');
    return raw.isEmpty ? const <String>['Account', 'Billing', 'Team'] : raw;
  }

  int _configuredIndex(Map<String, Object> raw) {
    if (raw.isEmpty) return 0;
    final PlaygroundProps props = PlaygroundProps(raw);
    final bool disableLast = props.flag('disableLast');
    final int maxIndex = disableLast ? _labels.length - 2 : _labels.length - 1;
    return props.integer(
      'initialIndex',
      0,
      min: 0,
      max: maxIndex < 0 ? 0 : maxIndex,
    );
  }

  @override
  void initState() {
    super.initState();
    _controller = JustTabController(
      length: _labels.length,
      initialIndex: _configuredIndex(widget.scene.props),
    );
  }

  @override
  void didUpdateWidget(covariant _TabsDemo oldWidget) {
    super.didUpdateWidget(oldWidget);
    final int nextLength = _labels.length;
    final bool modeChanged =
        oldWidget.scene.props.isEmpty != widget.scene.props.isEmpty;
    final int prevIndex = _configuredIndex(oldWidget.scene.props);
    final int nextIndex = _configuredIndex(widget.scene.props);
    if (nextLength != _controller.length ||
        modeChanged ||
        prevIndex != nextIndex) {
      final int target = modeChanged || prevIndex != nextIndex
          ? nextIndex
          : _controller.index.clamp(0, nextLength - 1);
      _controller.dispose();
      _controller = JustTabController(
        length: nextLength,
        initialIndex: target.clamp(0, nextLength - 1),
      );
    } else if (widget.scene.props.isNotEmpty) {
      final bool disableLast = PlaygroundProps(widget.scene.props)
          .flag('disableLast');
      final int maxIndex = disableLast ? nextLength - 2 : nextLength - 1;
      if (_controller.index > maxIndex && maxIndex >= 0) {
        _controller.index = maxIndex;
      }
    }
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  List<JustTab> _buildTabs(
    BuildContext context, {
    required bool showContent,
    required bool showIcons,
    required bool disableLast,
  }) {
    const List<IconData> icons = <IconData>[
      Icons.person_outline,
      Icons.receipt_long_outlined,
      Icons.group_outlined,
    ];
    final List<String> labels = _labels;
    return <JustTab>[
      for (int i = 0; i < labels.length; i++)
        JustTab(
          label: labels[i],
          icon: showIcons ? Icon(icons[i % icons.length], size: 16) : null,
          enabled: !(disableLast && i == labels.length - 1),
          content: showContent
              ? Padding(
                  padding: const .all(8),
                  child: Text(
                    labels[i],
                    maxLines: 2,
                    overflow: .ellipsis,
                    style: context.justTypo.bodySm.copyWith(
                      color: context.justColors.textSecondary,
                    ),
                  ),
                )
              : const SizedBox.shrink(),
        ),
    ];
  }

  @override
  Widget build(BuildContext context) {
    final bool isPlayground = widget.scene.props.isNotEmpty;
    final PlaygroundProps props = PlaygroundProps(widget.scene.props);
    final JustTabVariant variant = isPlayground
        ? props.choice('variant', JustTabVariant.values, .line)
        : .line;
    final bool showContent = isPlayground && props.flag('showContent');
    final bool showIcons = isPlayground && props.flag('showIcons');
    final bool disableLast = isPlayground && props.flag('disableLast');
    final int initialIndex = _configuredIndex(widget.scene.props);

    final Widget tabsWidget = JustTabs(
      key: isPlayground
          ? ValueKey<String>(
              '${variant.name}-$showContent-$showIcons-$disableLast-$initialIndex',
            )
          : null,
      controller: _controller,
      variant: variant,
      showContent: showContent,
      semanticsLabel: widget.scene.strings.text('tabsLabel'),
      tabs: _buildTabs(
        context,
        showContent: showContent,
        showIcons: showIcons,
        disableLast: disableLast,
      ),
    );

    if (showContent) {
      return SizedBox(
        width: 280,
        height: variant == .vertical ? 160 : 140,
        child: tabsWidget,
      );
    }
    if (variant == .vertical) {
      return SizedBox(width: 200, child: tabsWidget);
    }
    // Column(mainAxisSize: .min) gives JustTabs unbounded vertical constraints
    // so its internal Center shrink-wraps to the tab bar height instead of
    // stretching to the viewport height.
    return SizedBox(
      width: isPlayground ? 280 : 240,
      child: Column(mainAxisSize: .min, children: <Widget>[tabsWidget]),
    );
  }
}
