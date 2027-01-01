import 'dart:math' as math;

import 'package:flutter/services.dart'
    show HapticFeedback, KeyDownEvent, KeyRepeatEvent;
import 'package:flutter/widgets.dart';
import 'package:just_ui_core/src/theme/preset_tokens.dart';
import 'package:just_ui_core/src/theme/theme_data.dart';
import 'package:just_ui_tokens/just_ui_tokens.dart';

import '../../theme/theme_data_material.dart';
import '../../theme/theme_provider.dart';
import '../shared/_shared_focus_indicator.dart';
import '../shared/_shared_pressable.dart';
import 'just_tab_indicator.dart';
import 'just_tabs_style.dart';
import 'just_tabs_theme.dart';
import 'just_tabs_variants.dart';

/// Represents a single tab configuration containing label, optional icon, and content.
class JustTab {
  /// The label text of the tab.
  final String label;

  /// An optional leading icon.
  final Widget? icon;

  /// The widget content rendered when this tab is selected.
  final Widget content;

  /// Whether the tab is interactive. Disabled tabs cannot be clicked or focused.
  final bool enabled;

  /// An optional notification badge displayed next to the label.
  final Widget? badge;

  /// Creates a [JustTab] item.
  const JustTab({
    required this.label,
    this.icon,
    required this.content,
    this.enabled = true,
    this.badge,
  });
}

/// A synchronization controller that acts as the single source of truth for [JustTabs].
class JustTabController extends ChangeNotifier {
  /// The total number of tabs.
  final int length;

  int _index;
  double _animationValue;
  AnimationController? _animController;
  TickerProvider? _vsync;
  Duration _defaultDuration = JustDuration.normal;
  Duration? _pendingPageDuration;
  Curve? _pendingPageCurve;

  /// Creates a [JustTabController].
  JustTabController({required this.length, int initialIndex = 0})
    : _index = length == 0
          ? 0
          : initialIndex.clamp(0, length > 0 ? length - 1 : 0),
      _animationValue =
          (length == 0 ? 0 : initialIndex.clamp(0, length > 0 ? length - 1 : 0))
              .toDouble() {
    assert(length == 0 || (initialIndex >= 0 && initialIndex < length));
  }

  /// The active index.
  int get index => _index;

  set index(int value) {
    if (value == _index) return;
    assert(length == 0 || (value >= 0 && value < length));
    if (length == 0) return;
    _animController?.stop();
    _animController?.value = value.toDouble();
    _pendingPageDuration = null;
    _pendingPageCurve = null;
    _index = value;
    _animationValue = value.toDouble();
    notifyListeners();
  }

  /// The current fractional position of the tabs (e.g. 0.0 during page 0, 0.5 mid-swipe).
  double get animationValue => _animationValue;

  void _handleAnimTick() {
    final AnimationController? controller = _animController;
    if (controller == null) return;
    if (controller.value == _animationValue) return;
    _animationValue = controller.value;
    notifyListeners();
  }

  /// Updates the fractional position value, typically called by scroll/swipe listeners.
  void updateAnimationValue(double value) {
    if (value == _animationValue) return;
    if (_animController?.isAnimating ?? false) {
      _animController!.stop();
    }
    _animController?.value = value;
    _animationValue = value;
    final int newIndex = length == 0 ? 0 : value.round().clamp(0, length - 1);
    if (newIndex != _index) {
      _index = newIndex;
    }
    notifyListeners();
  }

  void _setVisualAnimationValue(double value) {
    if (value == _animationValue) return;
    if (_animController?.isAnimating ?? false) {
      _animController!.stop();
    }
    _animController?.value = value;
    _animationValue = value;
    notifyListeners();
  }

  void _bindVsync(TickerProvider vsync, {Duration? defaultDuration}) {
    if (defaultDuration != null) {
      _defaultDuration = defaultDuration;
    }
    if (identical(_vsync, vsync) && _animController != null) return;
    _animController?.removeListener(_handleAnimTick);
    _animController?.dispose();
    _vsync = vsync;
    _animController = AnimationController.unbounded(
      vsync: vsync,
      value: _animationValue,
    )..addListener(_handleAnimTick);
  }

  void _unbindVsync(TickerProvider vsync) {
    if (!identical(_vsync, vsync)) return;
    _animController?.removeListener(_handleAnimTick);
    _animController?.dispose();
    _animController = null;
    _vsync = null;
  }

  /// Updates the default duration of the tab transition animation.
  void updateDuration(Duration duration) {
    _defaultDuration = duration;
  }

  /// Animates the controller to the target index.
  void animateTo(int targetIndex, {Duration? duration, Curve? curve}) {
    if (length == 0) return;
    assert(targetIndex >= 0 && targetIndex < length);
    final Duration effectiveDuration = _defaultDuration == .zero
        ? .zero
        : (duration ?? _defaultDuration);
    final Curve effectiveCurve = curve ?? JustCurves.default_;
    _index = targetIndex;
    final AnimationController? controller = _animController;
    if (controller == null || effectiveDuration == .zero) {
      controller?.stop();
      controller?.value = targetIndex.toDouble();
      _pendingPageDuration = .zero;
      _pendingPageCurve = effectiveCurve;
      _animationValue = targetIndex.toDouble();
      notifyListeners();
      return;
    }
    _pendingPageDuration = effectiveDuration;
    _pendingPageCurve = effectiveCurve;
    notifyListeners();
    controller.stop();
    controller.value = _animationValue;
    controller.animateTo(
      targetIndex.toDouble(),
      duration: effectiveDuration,
      curve: effectiveCurve,
    );
  }

  @override
  void dispose() {
    _animController?.removeListener(_handleAnimTick);
    _animController?.dispose();
    _animController = null;
    _vsync = null;
    super.dispose();
  }
}

/// A premium, Material-free tabs component supporting sliding indicators, swiping,
/// lazy loading/caching, and keyboard navigation.
class const JustTabs({
  super.key,

  /// The list of tab configurations.
  required final List<JustTab> tabs,

  /// The visual style variant (line, enclosed, pill, vertical).
  final JustTabVariant variant = .line,

  /// The initial active tab index (defaults to 0).
  final int initialIndex = 0,

  /// Callback executed when the active tab index changes.
  final ValueChanged<int>? onChanged,

  /// Whether the tab headers scroll horizontally (defaults to false).
  final bool isScrollable = false,

  /// An optional external controller to sync selection and transitions.
  final JustTabController? controller,

  /// Custom style overrides.
  final JustTabsStyle? style,

  /// Accessible label announced for the tablist container.
  final String? semanticsLabel,

  /// Whether to render the tab content pages alongside or below the tab bar.
  final bool showContent = true,
}) extends StatefulWidget {
  /// Named constructor for underline style tabs.
  const new line({
    Key? key,
    required List<JustTab> tabs,
    int initialIndex = 0,
    ValueChanged<int>? onChanged,
    bool isScrollable = false,
    JustTabController? controller,
    JustTabsStyle? style,
    String? semanticsLabel,
    bool showContent = true,
  }) : this(
         key: key,
         tabs: tabs,
         variant: .line,
         initialIndex: initialIndex,
         onChanged: onChanged,
         isScrollable: isScrollable,
         controller: controller,
         style: style,
         semanticsLabel: semanticsLabel,
         showContent: showContent,
       );

  /// Named constructor for card enclosed style tabs.
  const new enclosed({
    Key? key,
    required List<JustTab> tabs,
    int initialIndex = 0,
    ValueChanged<int>? onChanged,
    bool isScrollable = false,
    JustTabController? controller,
    JustTabsStyle? style,
    String? semanticsLabel,
    bool showContent = true,
  }) : this(
         key: key,
         tabs: tabs,
         variant: .enclosed,
         initialIndex: initialIndex,
         onChanged: onChanged,
         isScrollable: isScrollable,
         controller: controller,
         style: style,
         semanticsLabel: semanticsLabel,
         showContent: showContent,
       );

  /// Named constructor for pill style tabs.
  const new pill({
    Key? key,
    required List<JustTab> tabs,
    int initialIndex = 0,
    ValueChanged<int>? onChanged,
    bool isScrollable = false,
    JustTabController? controller,
    JustTabsStyle? style,
    String? semanticsLabel,
    bool showContent = true,
  }) : this(
         key: key,
         tabs: tabs,
         variant: .pill,
         initialIndex: initialIndex,
         onChanged: onChanged,
         isScrollable: isScrollable,
         controller: controller,
         style: style,
         semanticsLabel: semanticsLabel,
         showContent: showContent,
       );

  /// Named constructor for vertical layout tabs.
  const new vertical({
    Key? key,
    required List<JustTab> tabs,
    int initialIndex = 0,
    ValueChanged<int>? onChanged,
    JustTabController? controller,
    JustTabsStyle? style,
    String? semanticsLabel,
    bool showContent = true,
  }) : this(
         key: key,
         tabs: tabs,
         variant: .vertical,
         initialIndex: initialIndex,
         onChanged: onChanged,
         isScrollable: false,
         controller: controller,
         style: style,
         semanticsLabel: semanticsLabel,
         showContent: showContent,
       );

  @override
  State<JustTabs> createState() => _JustTabsState();
}

class _JustTabsState extends State<JustTabs> with TickerProviderStateMixin {
  late JustTabController _tabController;
  late PageController _pageController;
  final GlobalKey _tabContentKey = GlobalKey(debugLabel: 'tab_bar_content');
  final List<GlobalKey> _tabKeys = <GlobalKey<State<StatefulWidget>>>[];
  final List<FocusNode> _tabFocusNodes = <FocusNode>[];

  // Visited set for lazy loading tab page content
  final Set<int> _visitedIndices = <int>{};

  List<double> _tabWidths = <double>[];
  List<double> _tabOffsets = <double>[];
  bool _isLocalController = false;
  JustMotionProfile _resolvedAnimations = .standard;
  bool _isRtl = false;
  bool _needsMeasure = true;
  bool _measureScheduled = false;
  double? _lastBarMaxWidth;
  int? _programmaticTargetIndex;

  @override
  void initState() {
    super.initState();
    _visitedIndices.add(widget.initialIndex);

    if (widget.controller != null) {
      _tabController = widget.controller!;
    } else {
      _tabController = JustTabController(
        length: widget.tabs.length,
        initialIndex: widget.initialIndex,
      );
      _isLocalController = true;
    }

    _tabController.addListener(_onControllerChanged);

    _pageController = PageController(initialPage: _tabController.index);
    _pageController.addListener(_onPageScroll);

    for (int i = 0; i < widget.tabs.length; i++) {
      _tabKeys.add(GlobalKey(debugLabel: 'tab_header_$i'));
    }
    _syncTabFocusNodes();
    _updateFocusTraversal();
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _resolvedAnimations = JustThemeProvider.of(
      context,
      aspect: .animations,
    ).theme.animations.resolve(context);
    _isRtl = Directionality.of(context) == .rtl;
    _tabController._bindVsync(
      this,
      defaultDuration: _resolvedAnimations.normal,
    );
    _tabController.updateDuration(_resolvedAnimations.normal);
    _needsMeasure = true;
  }

  bool _tabLabelsEqual(List<JustTab> a, List<JustTab> b) {
    if (a.length != b.length) return false;
    for (int i = 0; i < a.length; i++) {
      if (a[i].label != b[i].label ||
          a[i].icon != b[i].icon ||
          a[i].badge != b[i].badge) {
        return false;
      }
    }
    return true;
  }

  @override
  void didUpdateWidget(covariant JustTabs oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.tabs.length != oldWidget.tabs.length) {
      _tabKeys.clear();
      for (int i = 0; i < widget.tabs.length; i++) {
        _tabKeys.add(GlobalKey(debugLabel: 'tab_header_$i'));
      }
      _visitedIndices.removeWhere((int i) => i >= widget.tabs.length);
      _syncTabFocusNodes();
      _needsMeasure = true;
    } else if (widget.variant != oldWidget.variant ||
        widget.isScrollable != oldWidget.isScrollable ||
        widget.style != oldWidget.style ||
        widget.showContent != oldWidget.showContent ||
        !_tabLabelsEqual(oldWidget.tabs, widget.tabs)) {
      _needsMeasure = true;
    }
    if (widget.controller != oldWidget.controller) {
      _tabController.removeListener(_onControllerChanged);
      if (_isLocalController) {
        _tabController.dispose();
      } else {
        _tabController._unbindVsync(this);
      }

      if (widget.controller != null) {
        _tabController = widget.controller!;
        _isLocalController = false;
      } else {
        _tabController = JustTabController(
          length: widget.tabs.length,
          initialIndex: widget.initialIndex,
        );
        _isLocalController = true;
      }
      _tabController._bindVsync(
        this,
        defaultDuration: _resolvedAnimations.normal,
      );
      _tabController.addListener(_onControllerChanged);

      final int targetPage = widget.tabs.isEmpty
          ? 0
          : _tabController.index.clamp(0, widget.tabs.length - 1);
      _visitedIndices.add(targetPage);
      _programmaticTargetIndex = null;
      _pageController.removeListener(_onPageScroll);
      _pageController.dispose();
      _pageController = PageController(initialPage: targetPage);
      _pageController.addListener(_onPageScroll);
      _needsMeasure = true;
    }
    _updateFocusTraversal();
  }

  @override
  void dispose() {
    for (final FocusNode node in _tabFocusNodes) {
      node.dispose();
    }
    _tabFocusNodes.clear();
    _pageController.removeListener(_onPageScroll);
    _pageController.dispose();
    _tabController.removeListener(_onControllerChanged);
    if (_isLocalController) {
      _tabController.dispose();
    } else {
      _tabController._unbindVsync(this);
    }
    super.dispose();
  }

  void _syncTabFocusNodes() {
    final int targetLength = widget.tabs.length;
    while (_tabFocusNodes.length < targetLength) {
      final int index = _tabFocusNodes.length;
      _tabFocusNodes.add(FocusNode(debugLabel: 'tab_focus_$index'));
    }
    while (_tabFocusNodes.length > targetLength) {
      _tabFocusNodes.removeLast().dispose();
    }
  }

  void _updateFocusTraversal() {
    int rovingIndex = _tabController.index;
    if (rovingIndex < 0 ||
        rovingIndex >= widget.tabs.length ||
        !widget.tabs[rovingIndex].enabled) {
      rovingIndex = _findBoundaryEnabledIndex(fromStart: true) ?? -1;
    }
    for (int i = 0; i < _tabFocusNodes.length; i++) {
      final bool shouldSkip = i != rovingIndex;
      if (_tabFocusNodes[i].skipTraversal != shouldSkip) {
        _tabFocusNodes[i].skipTraversal = shouldSkip;
      }
    }
  }

  void _onControllerChanged() {
    if (!mounted) return;
    final int index = _tabController.index;
    final Duration? pendingDuration = _tabController._pendingPageDuration;
    final Curve? pendingCurve = _tabController._pendingPageCurve;
    _tabController._pendingPageDuration = null;
    _tabController._pendingPageCurve = null;
    _visitedIndices.add(index);
    _updateFocusTraversal();
    if (_pageController.hasClients && _pageController.page?.round() != index) {
      final int fromIndex = _pageController.page?.round() ?? index;
      final Duration duration =
          pendingDuration ??
          _durationForTransition(fromIndex, index, _resolvedAnimations);
      final Curve curve = pendingCurve ?? _resolvedAnimations.defaultCurve;
      _programmaticTargetIndex = index;
      if (duration == .zero) {
        _pageController.jumpToPage(index);
        _programmaticTargetIndex = null;
      } else {
        _pageController
            .animateToPage(index, duration: duration, curve: curve)
            .whenComplete(() {
              if (_programmaticTargetIndex == index) {
                _programmaticTargetIndex = null;
              }
            });
      }
    }
    setState(() {});
  }

  void _onPageScroll() {
    if (!mounted) return;
    if (_pageController.hasClients) {
      final double? page = _pageController.page;
      if (page != null) {
        if (_programmaticTargetIndex != null) {
          _tabController._setVisualAnimationValue(page);
        } else {
          _tabController.updateAnimationValue(page);
        }
        final int targetIndex = page.round();
        if (_visitedIndices.add(targetIndex)) {
          setState(() {});
        }
      }
    }
  }

  void _handlePageChanged(int index) {
    if (!mounted) return;
    if (_programmaticTargetIndex != null) {
      if (index == _programmaticTargetIndex) {
        _programmaticTargetIndex = null;
      }
      return;
    }
    _visitedIndices.add(index);
    if (_tabController.index != index) {
      _tabController.index = index;
    }
    _updateFocusTraversal();
    widget.onChanged?.call(index);
    setState(() {});
  }

  void _scheduleMeasure() {
    if (!_needsMeasure || _measureScheduled) return;
    _measureScheduled = true;
    WidgetsBinding.instance.addPostFrameCallback((_) => _measureTabs());
  }

  void _measureTabs() {
    _measureScheduled = false;
    if (!mounted) return;
    final RenderBox? parentBox =
        _tabContentKey.currentContext?.findRenderObject() as RenderBox?;
    if (parentBox == null) return;

    final List<double> widths = <double>[];
    final List<double> offsets = <double>[];

    for (final GlobalKey<State<StatefulWidget>> key in _tabKeys) {
      final RenderBox? box =
          key.currentContext?.findRenderObject() as RenderBox?;
      if (box != null && box.hasSize) {
        widths.add(
          widget.variant == .vertical ? box.size.height : box.size.width,
        );
        final Offset localOffset = box.localToGlobal(
          .zero,
          ancestor: parentBox,
        );
        offsets.add(
          widget.variant == .vertical ? localOffset.dy : localOffset.dx,
        );
      } else {
        return; // Layout not fully completed yet
      }
    }

    _needsMeasure = false;
    if (!_listEquals(_tabWidths, widths) ||
        !_listEquals(_tabOffsets, offsets)) {
      setState(() {
        _tabWidths = widths;
        _tabOffsets = offsets;
      });
    }
  }

  bool _listEquals(List<double> a, List<double> b) {
    if (a.length != b.length) return false;
    for (int i = 0; i < a.length; i++) {
      if (a[i] != b[i]) return false;
    }
    return true;
  }

  Duration _durationForTransition(
    int fromIndex,
    int toIndex,
    JustMotionProfile animations,
  ) {
    if (_tabOffsets.length > fromIndex && _tabOffsets.length > toIndex) {
      final double distance = (_tabOffsets[toIndex] - _tabOffsets[fromIndex])
          .abs();
      return JustDuration.scaleForDistance(
        distance,
        min: animations.fast,
        max: animations.slow,
      );
    }
    return animations.normal;
  }

  void _handleTabTap(int index) {
    if (!widget.tabs[index].enabled) return;
    HapticFeedback.selectionClick();
    _visitedIndices.add(index);
    final Duration duration = _durationForTransition(
      _tabController.index,
      index,
      _resolvedAnimations,
    );
    _programmaticTargetIndex = index;
    _tabController.animateTo(
      index,
      duration: duration,
      curve: _resolvedAnimations.defaultCurve,
    );
    _updateFocusTraversal();
    widget.onChanged?.call(index);
    setState(() {});
  }

  int? _findNextEnabledIndex(int fromIndex, int step) {
    final int count = widget.tabs.length;
    if (count == 0) return null;
    for (int offset = 1; offset <= count; offset++) {
      final int candidate = (fromIndex + step * offset) % count;
      if (widget.tabs[candidate].enabled) {
        return candidate;
      }
    }
    return null;
  }

  int? _findBoundaryEnabledIndex({required bool fromStart}) {
    final int count = widget.tabs.length;
    if (fromStart) {
      for (int i = 0; i < count; i++) {
        if (widget.tabs[i].enabled) return i;
      }
    } else {
      for (int i = count - 1; i >= 0; i--) {
        if (widget.tabs[i].enabled) return i;
      }
    }
    return null;
  }

  KeyEventResult _handleTabKeyEvent(
    int tabIndex,
    FocusNode node,
    KeyEvent event,
  ) {
    if (event is! KeyDownEvent && event is! KeyRepeatEvent) {
      return .ignored;
    }

    if (event.logicalKey == .space || event.logicalKey == .enter) {
      if (event is KeyDownEvent && widget.tabs[tabIndex].enabled) {
        _handleTabTap(tabIndex);
        return .handled;
      }
      return .ignored;
    }

    int? targetIndex;
    if (event.logicalKey == .home) {
      targetIndex = _findBoundaryEnabledIndex(fromStart: true);
    } else if (event.logicalKey == .end) {
      targetIndex = _findBoundaryEnabledIndex(fromStart: false);
    } else if (widget.variant == .vertical) {
      if (event.logicalKey == .arrowDown) {
        targetIndex = _findNextEnabledIndex(_tabController.index, 1);
      } else if (event.logicalKey == .arrowUp) {
        targetIndex = _findNextEnabledIndex(_tabController.index, -1);
      }
    } else {
      final int forwardStep = _isRtl ? -1 : 1;
      if (event.logicalKey == .arrowRight) {
        targetIndex = _findNextEnabledIndex(_tabController.index, forwardStep);
      } else if (event.logicalKey == .arrowLeft) {
        targetIndex = _findNextEnabledIndex(_tabController.index, -forwardStep);
      }
    }

    if (targetIndex == null) {
      return .ignored;
    }

    if (targetIndex != _tabController.index) {
      _handleTabTap(targetIndex);
    }
    _tabFocusNodes[targetIndex].requestFocus();
    return .handled;
  }

  Border? _resolveContainerBorder({
    required JustPresetTokens presetTokens,
    required JustColorScheme colors,
    required JustTabsStyle? themeStyle,
  }) {
    final Color? borderBottomColor =
        widget.style?.borderBottomColor ?? themeStyle?.borderBottomColor;
    final double? borderBottomWidth =
        widget.style?.borderBottomWidth ?? themeStyle?.borderBottomWidth;

    if (widget.variant == .line &&
        borderBottomColor != null &&
        (borderBottomWidth == null || borderBottomWidth > 0.0)) {
      return Border(
        bottom: BorderSide(
          color: borderBottomColor,
          width: borderBottomWidth ?? presetTokens.borderWidth,
        ),
      );
    }

    if (widget.variant == .enclosed || widget.variant == .pill) {
      return .all(
        color: presetTokens.resolveContainerBorderColor(colors),
        width: presetTokens.containerBorderWidth,
      );
    }
    return null;
  }

  @override
  Widget build(BuildContext context) {
    if (widget.tabs.isEmpty) {
      return const SizedBox.shrink();
    }

    final JustTabsTheme? tabsTheme = context
        .justThemeExtension<JustTabsTheme>();
    final JustColorScheme colors = context.justColors;
    final JustTypographyScheme typography = context.justTypo;
    final JustSpacingScheme spacing = context.justSpacing;
    final JustRadiusScheme radius = context.justRadius;
    final JustPresetTokens presetTokens = context.justPresetTokens;

    // Resolve active styles
    JustTabsStyle? themeStyle;
    if (tabsTheme != null) {
      switch (widget.variant) {
        case .line:
          themeStyle = tabsTheme.lineStyle;
          break;
        case .enclosed:
          themeStyle = tabsTheme.enclosedStyle;
          break;
        case .pill:
          themeStyle = tabsTheme.pillStyle;
          break;
        case .vertical:
          themeStyle = tabsTheme.verticalStyle;
          break;
      }
    }

    final bool isPill = widget.variant == .pill;
    final Color activeColor =
        widget.style?.activeColor ??
        themeStyle?.activeColor ??
        (isPill ? colors.onInverse : colors.textPrimary);
    final Color inactiveColor =
        widget.style?.inactiveColor ??
        themeStyle?.inactiveColor ??
        colors.textSecondary;

    final Color containerBg =
        widget.style?.containerBackgroundColor ??
        themeStyle?.containerBackgroundColor ??
        (widget.variant == .pill || widget.variant == .enclosed
            ? colors.surface
            : const Color(0x00000000));

    final BorderRadius containerBorderRadius =
        widget.style?.containerRadius ??
        themeStyle?.containerRadius ??
        presetTokens.resolveBorderRadius(radius);
    final BorderRadius tabFocusRadius =
        widget.style?.indicatorRadius ??
        themeStyle?.indicatorRadius ??
        presetTokens.resolveBorderRadius(
          radius,
          isPill: widget.variant == .pill,
        );

    final double activeVal = _tabController.animationValue.clamp(
      0.0,
      (widget.tabs.length - 1).toDouble(),
    );

    // Build Tab Headers
    final List<Widget> tabWidgets = <Widget>[];
    for (int i = 0; i < widget.tabs.length; i++) {
      final JustTab tab = widget.tabs[i];
      final bool isSelected = _tabController.index == i;
      final bool isEnabled = tab.enabled;

      tabWidgets.add(
        JustPressable(
          key: _tabKeys[i],
          focusNode: _tabFocusNodes[i],
          enabled: isEnabled,
          onTap: () => _handleTabTap(i),
          onKeyEvent: (FocusNode node, KeyEvent event) =>
              _handleTabKeyEvent(i, node, event),
          builder: (BuildContext context, JustInteractionState state) {
            final double distance = (activeVal - i).abs();
            final double textInterpolation = (1.0 - distance).clamp(0.0, 1.0);
            final Color textColor = isPill
                ? (isSelected ? activeColor : inactiveColor)
                : Color.lerp(inactiveColor, activeColor, textInterpolation)!;
            final Color labelColor = isSelected && isPill
                ? textColor
                : (isEnabled ? textColor : colors.textDisabled);

            final TextStyle resolvedTextStyle = isSelected
                ? (widget.style?.activeTextStyle ??
                      typography.bodyMd.copyWith(fontWeight: .w600))
                : (widget.style?.inactiveTextStyle ?? typography.bodyMd);

            final Widget headerContent = Row(
              mainAxisSize: .min,
              mainAxisAlignment: .center,
              children: <Widget>[
                if (tab.icon != null) ...<Widget>[
                  IconTheme.merge(
                    data: IconThemeData(size: 18.0, color: labelColor),
                    child: tab.icon!,
                  ),
                  SizedBox(width: spacing.sm),
                ],
                Flexible(
                  child: Stack(
                    alignment: .center,
                    children: <Widget>[
                      // Invisible bold placeholder reserves max width so switching tabs has 0 layout jitter
                      ExcludeSemantics(
                        child: Opacity(
                          opacity: 0.0,
                          child: Text(
                            tab.label,
                            maxLines: 1,
                            style:
                                (widget.style?.activeTextStyle ??
                                        typography.bodyMd.copyWith(
                                          fontWeight: .w600,
                                        ))
                                    .copyWith(color: const Color(0x00000000)),
                          ),
                        ),
                      ),
                      ExcludeSemantics(
                        child: Text(
                          tab.label,
                          maxLines: 1,
                          overflow: .ellipsis,
                          style: resolvedTextStyle.copyWith(color: labelColor),
                        ),
                      ),
                    ],
                  ),
                ),
                if (tab.badge != null) ...<Widget>[
                  SizedBox(width: spacing.sm),
                  tab.badge!,
                ],
              ],
            );

            return Semantics(
              role: .tab,
              label: tab.label,
              selected: isSelected,
              enabled: isEnabled,
              child: FocusIndicator(
                isFocused: state.isFocusVisible,
                borderRadius: tabFocusRadius,
                child: Stack(
                  children: <Widget>[
                    if (isPill && isSelected)
                      Positioned.fill(
                        child: JustTabIndicator(
                          variant: .pill,
                          orientation: .horizontal,
                          colors: colors,
                          radius: radius,
                          presetTokens: presetTokens,
                          style: widget.style ?? themeStyle,
                        ),
                      ),
                    Padding(
                      padding:
                          widget.style?.tabPadding ??
                          themeStyle?.tabPadding ??
                          .symmetric(
                            horizontal: spacing.lg,
                            vertical: spacing.md,
                          ),
                      child: headerContent,
                    ),
                  ],
                ),
              ),
            );
          },
        ),
      );
    }

    final Border? containerBorder = _resolveContainerBorder(
      presetTokens: presetTokens,
      colors: colors,
      themeStyle: themeStyle,
    );
    final bool hasBottomBorder =
        widget.variant == .line &&
        containerBorder != null &&
        containerBorder.bottom.width > 0.0;

    // Indicator positioning widget
    Widget? indicatorWidget;
    if (!isPill &&
        _tabWidths.length == widget.tabs.length &&
        _tabOffsets.length == widget.tabs.length) {
      final int floorIdx = activeVal.floor();
      final int ceilIdx = activeVal.ceil();
      final double t = activeVal - floorIdx;

      final double pos1 = _tabOffsets[floorIdx];
      final double pos2 = _tabOffsets[ceilIdx];
      final double size1 = _tabWidths[floorIdx];
      final double size2 = _tabWidths[ceilIdx];

      final double pos = pos1 + (pos2 - pos1) * t;
      final double size = size1 + (size2 - size1) * t;

      final JustTabIndicator indicatorInner = JustTabIndicator(
        variant: widget.variant,
        orientation: widget.variant == .vertical ? .vertical : .horizontal,
        colors: colors,
        radius: radius,
        presetTokens: presetTokens,
        style: widget.style ?? themeStyle,
      );

      if (widget.variant == .vertical) {
        indicatorWidget = Positioned(
          top: pos,
          height: size,
          left: 0.0,
          right: 0.0,
          child: indicatorInner,
        );
      } else {
        indicatorWidget = Positioned(
          left: pos,
          width: size,
          top: 0.0,
          // Overlap 1px into the bottom hairline to eliminate fractional-border
          // anti-aliasing seams (e.g. 2.5px Neobrutalism rule at dpr 1).
          bottom: hasBottomBorder ? -1.0 : 0.0,
          child: indicatorInner,
        );
      }
    }

    // Layout configuration
    final bool isVertical = widget.variant == .vertical;

    final bool isScrollableHorizontal = widget.isScrollable && !isVertical;
    final Widget tabStack = Stack(
      key: _tabContentKey,
      clipBehavior: .none,
      children: <Widget>[
        ?indicatorWidget,
        if (isScrollableHorizontal)
          Row(mainAxisSize: .min, children: tabWidgets)
        else if (isVertical)
          Column(
            crossAxisAlignment: .stretch,
            mainAxisSize: .min,
            children: tabWidgets,
          )
        else
          Row(
            mainAxisAlignment: .spaceEvenly,
            children: tabWidgets
                .map((Widget w) => Expanded(child: Center(child: w)))
                .toList(),
          ),
      ],
    );

    final Widget headerBar = isScrollableHorizontal
        ? SingleChildScrollView(
            scrollDirection: .horizontal,
            child: Semantics(
              container: true,
              explicitChildNodes: true,
              role: .tabBar,
              label: widget.semanticsLabel,
              child: tabStack,
            ),
          )
        : tabStack;

    final Widget headerBox = LayoutBuilder(
      builder: (BuildContext context, BoxConstraints constraints) {
        if (constraints.maxWidth != _lastBarMaxWidth) {
          _lastBarMaxWidth = constraints.maxWidth;
          _needsMeasure = true;
        }
        _scheduleMeasure();
        return Container(
          decoration: BoxDecoration(
            color: containerBg,
            borderRadius: (containerBorder == null || containerBorder.isUniform)
                ? containerBorderRadius
                : null,
            border: containerBorder,
          ),
          padding: widget.style?.padding ?? themeStyle?.padding,
          child: headerBar,
        );
      },
    );

    final Widget headerContainer = isScrollableHorizontal
        ? headerBox
        : Semantics(
            container: true,
            explicitChildNodes: true,
            role: .tabBar,
            label: widget.semanticsLabel,
            child: headerBox,
          );

    if (!widget.showContent) {
      return headerContainer;
    }

    // Build the Tab Pages
    final Widget pageView = NotificationListener<ScrollStartNotification>(
      onNotification: (ScrollStartNotification notification) {
        if (notification.dragDetails != null) {
          _programmaticTargetIndex = null;
        }
        return false;
      },
      child: PageView.builder(
        key: ValueKey<PageController>(_pageController),
        controller: _pageController,
        physics: const ClampingScrollPhysics(),
        itemCount: widget.tabs.length,
        onPageChanged: _handlePageChanged,
        itemBuilder: (BuildContext context, int index) {
          final bool isVisited = _visitedIndices.contains(index);
          if (isVisited) {
            return _JustTabKeepAlive(child: widget.tabs[index].content);
          } else {
            return const SizedBox.shrink();
          }
        },
      ),
    );

    if (isVertical) {
      return LayoutBuilder(
        builder: (BuildContext context, BoxConstraints constraints) {
          final double panelWidth = constraints.maxWidth.isFinite
              ? math.min(200.0, constraints.maxWidth * 0.4)
              : 200.0;
          return Row(
            crossAxisAlignment: .start,
            children: <Widget>[
              SizedBox(width: panelWidth, child: headerContainer),
              Expanded(child: pageView),
            ],
          );
        },
      );
    } else {
      return Column(
        crossAxisAlignment: .stretch,
        children: <Widget>[
          headerContainer,
          Expanded(child: pageView),
        ],
      );
    }
  }
}

class const _JustTabKeepAlive({required final Widget child})
    extends StatefulWidget {
  @override
  State<_JustTabKeepAlive> createState() => _JustTabKeepAliveState();
}

class _JustTabKeepAliveState extends State<_JustTabKeepAlive>
    with AutomaticKeepAliveClientMixin {
  @override
  bool get wantKeepAlive => true;

  @override
  Widget build(BuildContext context) {
    super.build(context);
    final JustColorScheme colors = JustThemeProvider.of(
      context,
      aspect: .colors,
    ).theme.colors;
    return DefaultTextStyle(
      style: JustFluidTypo.bodyMd(context).copyWith(color: colors.textPrimary),
      child: IconTheme.merge(
        data: IconThemeData(color: colors.textPrimary),
        child: widget.child,
      ),
    );
  }
}
