// ignore_for_file: implementation_imports
import 'package:flutter/widgets.dart';
import 'package:just_ui_core/src/components/bottom_nav/just_bottom_nav.dart';
import 'package:just_ui_core/src/components/bottom_nav/just_bottom_nav_variants.dart';
import 'package:material_ui/material_ui.dart' show Icons;

import '../playground_props.dart';
import '../scene.dart';

/// Part bottom-nav: three-destination fixed bar (`Home`, `Search`, `Profile`),
/// like `KitPart` `bottom-nav` (`KitBottomNav`, `max-w-62.5`).
Widget bottomNavScene(BuildContext context, SceneContext scene) =>
    _BottomNavDemo(scene: scene);

class const _BottomNavDemo({required final SceneContext scene})
    extends StatefulWidget {
  @override
  State<_BottomNavDemo> createState() => _BottomNavDemoState();
}

class _BottomNavDemoState extends State<_BottomNavDemo> {
  int _selectedIndex = 0;

  int _configuredSelected(Map<String, Object> raw) {
    if (raw.isEmpty) return 0;
    final PlaygroundProps props = PlaygroundProps(raw);
    final int count = props.integer('count', 3, min: 3, max: 5);
    return props.integer('selectedIndex', 0, min: 0, max: count - 1);
  }

  @override
  void initState() {
    super.initState();
    _selectedIndex = _configuredSelected(widget.scene.props);
  }

  @override
  void didUpdateWidget(covariant _BottomNavDemo oldWidget) {
    super.didUpdateWidget(oldWidget);
    final int prev = _configuredSelected(oldWidget.scene.props);
    final int next = _configuredSelected(widget.scene.props);
    final bool modeChanged =
        oldWidget.scene.props.isEmpty != widget.scene.props.isEmpty;
    if (modeChanged || prev != next) {
      _selectedIndex = next;
    } else if (widget.scene.props.isNotEmpty) {
      final int maxIndex =
          PlaygroundProps(widget.scene.props)
              .integer('count', 3, min: 3, max: 5) -
          1;
      if (_selectedIndex > maxIndex) _selectedIndex = maxIndex;
    }
  }

  List<JustBottomNavItem> _buildItems(int count) {
    final List<String> labels = widget.scene.strings.list('bottomNav');
    final String home = labels.isNotEmpty ? labels[0] : 'Home';
    final String search = labels.length > 1 ? labels[1] : 'Search';
    final String profile = labels.length > 2 ? labels[2] : 'Profile';
    final List<JustBottomNavItem> pool = <JustBottomNavItem>[
      JustBottomNavItem(
        label: home,
        icon: const Icon(Icons.home_outlined, size: 18),
        activeIcon: const Icon(Icons.home, size: 18),
      ),
      JustBottomNavItem(
        label: search,
        icon: const Icon(Icons.search, size: 18),
      ),
      JustBottomNavItem(
        label: profile,
        icon: const Icon(Icons.person_outline, size: 18),
        activeIcon: const Icon(Icons.person, size: 18),
      ),
      JustBottomNavItem(
        label: widget.scene.strings.text('files'),
        icon: const Icon(Icons.folder_outlined, size: 18),
        activeIcon: const Icon(Icons.folder, size: 18),
      ),
      JustBottomNavItem(
        label: widget.scene.strings.text('settings'),
        icon: const Icon(Icons.settings_outlined, size: 18),
        activeIcon: const Icon(Icons.settings, size: 18),
      ),
    ];
    return pool.sublist(0, count);
  }

  @override
  Widget build(BuildContext context) {
    final bool isPlayground = widget.scene.props.isNotEmpty;
    final PlaygroundProps props = PlaygroundProps(widget.scene.props);
    final JustBottomNavVariant variant = isPlayground
        ? props.choice('variant', JustBottomNavVariant.values, .fixed)
        : .fixed;
    final int count = isPlayground
        ? props.integer('count', 3, min: 3, max: 5)
        : 3;
    final bool showLabels = isPlayground
        ? props.flag('showLabels', fallback: true)
        : true;
    final int clampedIndex = _selectedIndex.clamp(0, count - 1);

    return SizedBox(
      width: isPlayground ? 280 : 250,
      child: JustBottomNav(
        variant: variant,
        selectedIndex: clampedIndex,
        onItemSelected: (int index) => setState(() => _selectedIndex = index),
        semanticsLabel: widget.scene.strings.text('bottomNavLabel'),
        showLabels: showLabels,
        items: _buildItems(count),
      ),
    );
  }
}
