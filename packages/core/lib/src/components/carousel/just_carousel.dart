import 'dart:async' show Timer, unawaited;
import 'dart:math' as math;

import 'package:flutter/foundation.dart';
import 'package:flutter/gestures.dart'
    show PointerScrollEvent, PointerSignalEvent;
import 'package:material_ui/material_ui.dart' show Icons;
import 'package:flutter/services.dart'
    show KeyDownEvent, KeyEvent, KeyRepeatEvent, LogicalKeyboardKey;
import 'package:flutter/widgets.dart';

import 'package:just_ui_core/just_ui_core.dart';

import '../shared/_shared_focus_indicator.dart';
import '../shared/_shared_pressable.dart';
import 'just_carousel_style.dart';
import 'just_carousel_theme.dart';
import 'just_carousel_variants.dart';

export 'just_carousel_style.dart';
export 'just_carousel_theme.dart';
export 'just_carousel_variants.dart';

/// Virtual count multiplier used for infinite virtual looping.
///
/// Mathematical rationale: 1000 repetitions with an initial offset placed
/// exactly at midpoint (500) provides 500 bidirectional iterations, far exceeding
/// any human manual swiping session while preventing integer overflow or floating precision issues.
const int _kVirtualLoopMultiplier = 1000;
const int _kVirtualLoopMidpoint = 500;

/// Controller that coordinates page transitions, indexing, and animation states for [JustCarousel].
class JustCarouselController extends ChangeNotifier {
  /// Creates a controller with an optional [initialPage].
  JustCarouselController({int initialPage = 0})
    : _pageNotifier = ValueNotifier<int>(initialPage);

  _JustCarouselState? _state;
  final ValueNotifier<int> _pageNotifier;

  /// Currently active slide index in real items range (0 <= currentIndex < children.length).
  int get currentIndex => _pageNotifier.value;

  /// Reactive listenable for the current page index.
  ///
  /// Can be consumed by external widgets (e.g. thumbnail strips, progress bars, indicator dots)
  /// via [ValueListenableBuilder] to update without triggering rebuild cascades on the carousel itself.
  ValueListenable<int> get pageListenable => _pageNotifier;

  /// Whether this controller is currently attached to a live [JustCarousel] instance.
  bool get isAttached => _state != null;

  void _attach(_JustCarouselState state) {
    _state = state;
  }

  void _detach(_JustCarouselState state) {
    if (_state == state) {
      _state = null;
    }
  }

  void _updateIndex(int newIndex) {
    if (_pageNotifier.value == newIndex) return;
    _pageNotifier.value = newIndex;
    notifyListeners();
  }

  /// Navigates to the next slide.
  Future<void> next({Duration? duration, Curve? curve}) async {
    if (_state == null) return;
    await _state!._handleNext(duration: duration, curve: curve);
  }

  /// Navigates to the previous slide.
  Future<void> previous({Duration? duration, Curve? curve}) async {
    if (_state == null) return;
    await _state!._handlePrevious(duration: duration, curve: curve);
  }

  /// Smoothly animates to the specified [page] index with shortest modular geodesic routing.
  Future<void> animateToPage(
    int page, {
    Duration? duration,
    Curve? curve,
  }) async {
    if (_state == null) return;
    await _state!._handleAnimateToPage(page, duration: duration, curve: curve);
  }

  /// Instantly jumps to the specified [page] index without animation.
  void jumpToPage(int page) {
    if (_state == null) return;
    _state!._handleJumpToPage(page);
  }

  @override
  void dispose() {
    _pageNotifier.dispose();
    super.dispose();
  }
}

/// A performant, accessible carousel widget built on Flutter's [PageView].
///
/// Features infinite virtual looping with modulo index mapping, dual-orientation support
/// (horizontal & vertical), auto-scrolling with hover/touch pause, interactive indicators
/// (dots, line, fraction), per-pixel slide transitions, desktop wheel & keyboard navigation,
/// and preset theming.
class JustCarousel extends StatefulWidget {
  /// Creates a [JustCarousel] instance.
  const JustCarousel({
    super.key,
    required this.children,
    this.controller,
    this.orientation = .horizontal,
    this.loop = true,
    this.viewportFraction = 1.0,
    this.initialPage = 0,
    this.onPageChanged,
    this.autoScroll,
    this.indicator,
    this.indicatorPosition,
    this.indicatorSemanticsLabel = 'Slide {index}',
    this.transition,
    this.transitionBuilder,
    this.interactiveIndicators,
    this.enableMouseWheel,
    this.enableKeyboardNavigation,
    this.showArrows,
    this.style,
    this.physics,
    this.clipBehavior = .hardEdge,
  });

  /// The list of slide widgets rendered in this carousel.
  final List<Widget> children;

  /// Programmatic controller to drive pagination, listen to index changes, and trigger animations.
  final JustCarouselController? controller;

  /// Scroll orientation axis (horizontal by default, or vertical for stories / news feeds).
  final Axis orientation;

  /// Whether the carousel wraps seamlessly in an infinite loop.
  ///
  /// Automatically disabled when [children.length] <= 1.
  final bool loop;

  /// Proportional fraction of the viewport occupied by each item.
  ///
  /// Defaults to 1.0 (full viewport). Values like 0.85 permit peeking at adjacent slides.
  final double viewportFraction;

  /// Initial item index visible upon mounting.
  final int initialPage;

  /// Callback fired whenever the active slide index changes.
  final ValueChanged<int>? onPageChanged;

  /// Configuration for automatic slide advancement.
  final JustCarouselAutoScroll? autoScroll;

  /// Visual display variant for page indicators.
  final JustCarouselIndicator? indicator;

  /// Relative placement of page indicators (inside vs outside slide bounds).
  final JustCarouselIndicatorPosition? indicatorPosition;

  /// What screen readers say for each dot or line segment. `{index}` is the
  /// 1-based slide number, so apps can pass a translation
  /// (for example 'Ke slide {index}').
  final String indicatorSemanticsLabel;

  /// Visual transition animation between adjacent slides.
  final JustCarouselTransition? transition;

  /// Optional custom builder function to transform each slide based on its continuous scroll progress.
  final Widget Function(BuildContext context, Widget child, double progress)?
  transitionBuilder;

  /// Whether clicking / tapping on an indicator dot directly navigates to that slide.
  final bool? interactiveIndicators;

  /// Whether pointer wheel / trackpad scroll gestures navigate slides on desktop/web.
  final bool? enableMouseWheel;

  /// Whether arrow keys and spacebar control navigation and playback.
  final bool? enableKeyboardNavigation;

  /// Whether visual previous/next navigation arrow buttons are rendered.
  final bool? showArrows;

  /// Per-instance visual style customization.
  final JustCarouselStyle? style;

  /// Custom scroll physics (e.g. [BouncingScrollPhysics], [ClampingScrollPhysics]).
  final ScrollPhysics? physics;

  /// Clip behavior applied to the scrollable viewport.
  final Clip clipBehavior;

  @override
  State<JustCarousel> createState() => _JustCarouselState();
}

class _JustCarouselState extends State<JustCarousel> {
  late PageController _pageController;
  JustCarouselController? _internalController;
  late final FocusNode _focusNode;

  Timer? _autoScrollTimer;
  bool _isHovered = false;
  bool _isInteracting = false;
  bool _isPausedManually = false;
  bool _isFocusVisible = false;
  int _lastWheelTime = 0;

  JustCarouselController get _effectiveController =>
      widget.controller ??
      (_internalController ??= JustCarouselController(
        initialPage: widget.initialPage,
      ));

  bool get _isLooping => widget.loop && widget.children.length > 1;

  JustCarouselTheme _cachedTheme = .defaults;
  JustMotionProfile _cachedMotion = .standard;
  bool _isRtl = false;

  bool get _isReducedMotion => _cachedMotion.fast == .zero;

  JustCarouselAutoScroll? get _resolvedAutoScroll =>
      widget.autoScroll ??
      widget.style?.autoScroll ??
      _cachedTheme.style?.autoScroll ??
      _cachedTheme.autoScroll;

  int _calculateVirtualPage(int realIndex) {
    if (!_isLooping) {
      return realIndex.clamp(0, math.max(0, widget.children.length - 1));
    }
    return (_kVirtualLoopMidpoint * widget.children.length) +
        (realIndex % widget.children.length);
  }

  void _initPageController() {
    final double effectiveFraction =
        widget.style?.viewportFraction ??
        _cachedTheme.style?.viewportFraction ??
        widget.viewportFraction;
    final int initialVirtual = _calculateVirtualPage(widget.initialPage);
    _pageController = PageController(
      initialPage: initialVirtual,
      viewportFraction: effectiveFraction,
    );
    _pageController.addListener(_onPageScroll);
  }

  bool _controllerInitialized = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final JustCarouselTheme prevTheme = _cachedTheme;
    final bool prevReduced = _isReducedMotion;
    _cachedTheme = context.justThemeExtension<JustCarouselTheme>() ?? .defaults;
    _cachedMotion = context.justAnimations.resolve(context);
    _isRtl = Directionality.of(context) == .rtl;
    if (!_controllerInitialized) {
      _controllerInitialized = true;
      _initPageController();
    } else if (prevTheme.autoScroll != _cachedTheme.autoScroll ||
        prevTheme.style?.autoScroll != _cachedTheme.style?.autoScroll ||
        prevReduced != _isReducedMotion) {
      _resetAutoScroll();
    }
  }

  @override
  void initState() {
    super.initState();
    _focusNode = FocusNode();
    _focusNode.addListener(_onFocusChange);
    FocusManager.instance.addHighlightModeListener(_onHighlightModeChange);
    _effectiveController._attach(this);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) _startAutoScroll();
    });
  }

  void _onFocusChange() => _updateFocusVisible();

  void _onHighlightModeChange(FocusHighlightMode mode) => _updateFocusVisible();

  void _updateFocusVisible() {
    final bool visible =
        _focusNode.hasFocus &&
        FocusManager.instance.highlightMode == .traditional;
    if (_isFocusVisible != visible) {
      setState(() {
        _isFocusVisible = visible;
      });
    }
  }

  @override
  void didUpdateWidget(covariant JustCarousel oldWidget) {
    super.didUpdateWidget(oldWidget);

    if (oldWidget.controller != widget.controller) {
      oldWidget.controller?._detach(this);
      if (widget.controller != null) {
        _internalController?._detach(this);
        _internalController?.dispose();
        _internalController = null;
      }
      _effectiveController._attach(this);
    }

    final double oldFraction =
        oldWidget.style?.viewportFraction ?? oldWidget.viewportFraction;
    final double newFraction =
        widget.style?.viewportFraction ?? widget.viewportFraction;
    final bool lengthChanged =
        oldWidget.children.length != widget.children.length;
    final bool loopChanged = oldWidget.loop != widget.loop;
    final bool fractionChanged = oldFraction != newFraction;

    if (lengthChanged || loopChanged || fractionChanged) {
      _recreatePageController();
    }

    if (oldWidget.autoScroll != widget.autoScroll ||
        oldWidget.children.length != widget.children.length) {
      _resetAutoScroll();
    }
  }

  void _recreatePageController() {
    _pageController.removeListener(_onPageScroll);
    _pageController.dispose();

    final int currentIndex = _effectiveController.currentIndex;
    final int effectiveIndex = widget.children.isEmpty
        ? 0
        : currentIndex.clamp(0, widget.children.length - 1);
    if (effectiveIndex != currentIndex) {
      _effectiveController._updateIndex(effectiveIndex);
    }

    final double effectiveFraction =
        widget.style?.viewportFraction ??
        _cachedTheme.style?.viewportFraction ??
        widget.viewportFraction;
    final int initialVirtual = _calculateVirtualPage(effectiveIndex);

    _pageController = PageController(
      initialPage: initialVirtual,
      viewportFraction: effectiveFraction,
    );
    _pageController.addListener(_onPageScroll);
  }

  @override
  void dispose() {
    _stopAutoScroll();
    FocusManager.instance.removeHighlightModeListener(_onHighlightModeChange);
    _focusNode.removeListener(_onFocusChange);
    _focusNode.dispose();
    widget.controller?._detach(this);
    _effectiveController._detach(this);
    _internalController?.dispose();
    _pageController.removeListener(_onPageScroll);
    _pageController.dispose();
    super.dispose();
  }

  void _startAutoScroll() {
    _stopAutoScroll();
    final JustCarouselAutoScroll? config = _resolvedAutoScroll;
    if (config == null || widget.children.length <= 1 || _isReducedMotion) {
      return;
    }

    _autoScrollTimer = .periodic(config.interval, (_) {
      _onAutoScrollTick();
    });
  }

  void _stopAutoScroll() {
    _autoScrollTimer?.cancel();
    _autoScrollTimer = null;
  }

  void _resetAutoScroll() {
    if (_resolvedAutoScroll == null || _isReducedMotion) {
      _stopAutoScroll();
      return;
    }
    _startAutoScroll();
  }

  void _toggleAutoScrollPause() {
    setState(() {
      _isPausedManually = !_isPausedManually;
    });
  }

  void _onAutoScrollTick() {
    final JustCarouselAutoScroll? config = _resolvedAutoScroll;
    if (config == null || !mounted) return;
    if (_isHovered && config.pauseOnHover) return;
    if (_isInteracting && config.pauseOnTouch) return;
    if (_isPausedManually) return;

    if (!_isLooping &&
        _effectiveController.currentIndex >= widget.children.length - 1) {
      _stopAutoScroll();
      return;
    }

    _handleNext(
      duration: config.animationDuration,
      curve: config.animationCurve,
    );
  }

  void _onPageScroll() {
    if (!_pageController.hasClients ||
        !_pageController.position.hasContentDimensions) {
      return;
    }
    final double? page = _pageController.page;
    if (page == null) return;

    final int rounded = page.round();
    final int realIndex = _isLooping
        ? rounded % widget.children.length
        : rounded.clamp(0, widget.children.length - 1);

    if (realIndex != _effectiveController.currentIndex) {
      _effectiveController._updateIndex(realIndex);
      widget.onPageChanged?.call(realIndex);
    }
  }

  Future<void> _handleNext({Duration? duration, Curve? curve}) async {
    if (widget.children.length <= 1) return;
    if (!_pageController.hasClients ||
        !_pageController.position.hasContentDimensions) {
      return;
    }

    final JustCarouselTheme theme = _cachedTheme;
    final Duration animDuration = _isReducedMotion
        ? .zero
        : (duration ??
              widget.style?.animationDuration ??
              theme.style?.animationDuration ??
              theme.animationDuration);
    final Curve animCurve =
        curve ??
        widget.style?.animationCurve ??
        theme.style?.animationCurve ??
        theme.animationCurve;

    if (_isLooping) {
      final int currentV =
          _pageController.page?.round() ?? _pageController.initialPage;
      if (animDuration == .zero) {
        _pageController.jumpToPage(currentV + 1);
      } else {
        unawaited(
          _pageController.animateToPage(
            currentV + 1,
            duration: animDuration,
            curve: animCurve,
          ),
        );
      }
      return;
    }

    final int currentReal = _effectiveController.currentIndex;
    if (currentReal < widget.children.length - 1) {
      if (animDuration == .zero) {
        _pageController.jumpToPage(currentReal + 1);
      } else {
        unawaited(
          _pageController.animateToPage(
            currentReal + 1,
            duration: animDuration,
            curve: animCurve,
          ),
        );
      }
    }
  }

  Future<void> _handlePrevious({Duration? duration, Curve? curve}) async {
    if (widget.children.length <= 1) return;
    if (!_pageController.hasClients ||
        !_pageController.position.hasContentDimensions) {
      return;
    }

    final JustCarouselTheme theme = _cachedTheme;
    final Duration animDuration = _isReducedMotion
        ? .zero
        : (duration ??
              widget.style?.animationDuration ??
              theme.style?.animationDuration ??
              theme.animationDuration);
    final Curve animCurve =
        curve ??
        widget.style?.animationCurve ??
        theme.style?.animationCurve ??
        theme.animationCurve;

    if (_isLooping) {
      final int currentV =
          _pageController.page?.round() ?? _pageController.initialPage;
      if (animDuration == .zero) {
        _pageController.jumpToPage(currentV - 1);
      } else {
        unawaited(
          _pageController.animateToPage(
            currentV - 1,
            duration: animDuration,
            curve: animCurve,
          ),
        );
      }
      return;
    }

    final int currentReal = _effectiveController.currentIndex;
    if (currentReal > 0) {
      if (animDuration == .zero) {
        _pageController.jumpToPage(currentReal - 1);
      } else {
        unawaited(
          _pageController.animateToPage(
            currentReal - 1,
            duration: animDuration,
            curve: animCurve,
          ),
        );
      }
    }
  }

  int _calculateTargetVirtualPage(int targetRealPage) {
    final int length = widget.children.length;
    if (!_isLooping || length <= 1) {
      return targetRealPage.clamp(0, math.max(0, length - 1));
    }

    final int targetNormalized = targetRealPage % length;
    final int currentV =
        _pageController.page?.round() ?? _pageController.initialPage;
    final int currentR = currentV % length;

    int diff = targetNormalized - currentR;
    final double half = length / 2;
    if (diff > half) {
      diff -= length;
    } else if (diff < -half) {
      diff += length;
    }

    return currentV + diff;
  }

  Future<void> _handleAnimateToPage(
    int page, {
    Duration? duration,
    Curve? curve,
  }) async {
    if (widget.children.isEmpty) return;
    if (!_pageController.hasClients ||
        !_pageController.position.hasContentDimensions) {
      return;
    }

    final JustCarouselTheme theme = _cachedTheme;
    final Duration animDuration = _isReducedMotion
        ? .zero
        : (duration ??
              widget.style?.animationDuration ??
              theme.style?.animationDuration ??
              theme.animationDuration);
    final Curve animCurve =
        curve ??
        widget.style?.animationCurve ??
        theme.style?.animationCurve ??
        theme.animationCurve;

    final int targetV = _calculateTargetVirtualPage(page);
    if (animDuration == .zero) {
      _pageController.jumpToPage(targetV);
    } else {
      unawaited(
        _pageController.animateToPage(
          targetV,
          duration: animDuration,
          curve: animCurve,
        ),
      );
    }
  }

  void _handleJumpToPage(int page) {
    if (widget.children.isEmpty) return;
    if (!_pageController.hasClients ||
        !_pageController.position.hasContentDimensions) {
      return;
    }

    final int targetV = _calculateTargetVirtualPage(page);
    _pageController.jumpToPage(targetV);
  }

  void _handlePointerSignal(PointerSignalEvent event) {
    final bool effectiveMouseWheel =
        widget.enableMouseWheel ??
        widget.style?.enableMouseWheel ??
        _cachedTheme.style?.enableMouseWheel ??
        _cachedTheme.enableMouseWheel;
    if (!effectiveMouseWheel) return;
    if (event is! PointerScrollEvent) return;

    final double delta = widget.orientation == .horizontal
        ? (event.scrollDelta.dx != 0
              ? event.scrollDelta.dx
              : event.scrollDelta.dy)
        : event.scrollDelta.dy;
    if (delta.abs() < 10.0) return;

    final int now = DateTime.now().millisecondsSinceEpoch;
    if (now - _lastWheelTime < 250) return;
    _lastWheelTime = now;

    if (delta > 0) {
      _handleNext();
    } else {
      _handlePrevious();
    }
  }

  KeyEventResult _handleKeyEvent(FocusNode node, KeyEvent event) {
    final bool effectiveKeyboard =
        widget.enableKeyboardNavigation ??
        widget.style?.enableKeyboardNavigation ??
        _cachedTheme.style?.enableKeyboardNavigation ??
        _cachedTheme.enableKeyboardNavigation;
    if (!effectiveKeyboard) return .ignored;
    if (event is! KeyDownEvent && event is! KeyRepeatEvent) {
      return .ignored;
    }

    final LogicalKeyboardKey key = event.logicalKey;
    if (key == .space) {
      _toggleAutoScrollPause();
      return .handled;
    }

    if (widget.orientation == .horizontal) {
      if (key == .arrowLeft) {
        if (_isRtl) {
          _handleNext();
        } else {
          _handlePrevious();
        }
        return .handled;
      }
      if (key == .arrowRight) {
        if (_isRtl) {
          _handlePrevious();
        } else {
          _handleNext();
        }
        return .handled;
      }
    } else {
      if (key == .arrowUp) {
        _handlePrevious();
        return .handled;
      }
      if (key == .arrowDown) {
        _handleNext();
        return .handled;
      }
    }

    return .ignored;
  }

  Widget _buildBuiltInTransition(
    Widget child,
    double progress,
    JustCarouselTransition transition,
  ) {
    final double absProgress = progress.abs().clamp(0.0, 1.0);
    switch (transition) {
      case .scale:
        final double scale = 0.85 + (0.15 * (1.0 - absProgress));
        return Transform.scale(scale: scale, child: child);
      case .fade:
        final double opacity = 0.4 + (0.6 * (1.0 - absProgress));
        return Opacity(opacity: opacity, child: child);
      case .slide:
      case .none:
        return child;
    }
  }

  Widget _buildIndicators(JustCarouselTheme theme) {
    final JustCarouselIndicator effectiveIndicator =
        widget.indicator ??
        widget.style?.indicator ??
        theme.style?.indicator ??
        theme.indicator;

    if (effectiveIndicator == .none || widget.children.length <= 1) {
      return const SizedBox.shrink();
    }

    switch (effectiveIndicator) {
      case .dots:
        return _buildDotsIndicator(theme);
      case .line:
        return _buildLineIndicator(theme);
      case .fraction:
        return _buildFractionIndicator();
      case .none:
        return const SizedBox.shrink();
    }
  }

  Widget _buildDotsIndicator(JustCarouselTheme theme) {
    final JustColorScheme colors = context.justColors;
    final JustPresetTokens preset = context.justPresetTokens;

    final Color inactiveColor =
        widget.style?.indicatorColor ??
        theme.style?.indicatorColor ??
        theme.indicatorColor ??
        colors.borderControl;
    final Color activeColor =
        widget.style?.activeIndicatorColor ??
        theme.style?.activeIndicatorColor ??
        theme.activeIndicatorColor ??
        colors.inverse;
    final double indicatorSize =
        widget.style?.indicatorSize ??
        theme.style?.indicatorSize ??
        theme.indicatorSize;
    final double activeIndicatorSize =
        widget.style?.activeIndicatorSize ??
        theme.style?.activeIndicatorSize ??
        theme.activeIndicatorSize;
    final double spacing =
        widget.style?.indicatorSpacing ??
        theme.style?.indicatorSpacing ??
        theme.indicatorSpacing;
    final BorderRadius radius =
        widget.style?.indicatorRadius ??
        theme.style?.indicatorRadius ??
        theme.indicatorRadius ??
        preset.resolveBorderRadius(context.justRadius);
    final bool isInteractive =
        widget.interactiveIndicators ??
        widget.style?.interactiveIndicators ??
        theme.style?.interactiveIndicators ??
        theme.interactiveIndicators;

    final Duration duration = _indicatorDuration(preset);
    return ValueListenableBuilder<int>(
      valueListenable: _effectiveController.pageListenable,
      builder: (BuildContext context, int activeIndex, _) {
        final List<Widget> dotWidgets = <Widget>[];
        for (int i = 0; i < widget.children.length; i++) {
          final bool isActive = i == activeIndex;
          final double width = isActive ? activeIndicatorSize : indicatorSize;
          final double height = indicatorSize;

          Widget dot = AnimatedContainer(
            duration: duration,
            width: width,
            height: height,
            decoration: BoxDecoration(
              color: isActive ? activeColor : inactiveColor,
              borderRadius: radius,
            ),
          );

          if (isInteractive) {
            dot = _buildIndicatorButton(dot, radius, i);
          }

          dotWidgets.add(
            Semantics(
              button: isInteractive,
              label: widget.indicatorSemanticsLabel.replaceAll(
                '{index}',
                '${i + 1}',
              ),
              selected: isActive,
              child: dot,
            ),
          );
        }

        return Wrap(
          direction: widget.orientation == .horizontal
              ? .horizontal
              : .vertical,
          spacing: spacing,
          runSpacing: spacing,
          alignment: .center,
          children: dotWidgets,
        );
      },
    );
  }

  Widget _buildLineIndicator(JustCarouselTheme theme) {
    final JustColorScheme colors = context.justColors;
    final JustPresetTokens preset = context.justPresetTokens;

    final Color inactiveColor =
        widget.style?.indicatorColor ??
        theme.style?.indicatorColor ??
        theme.indicatorColor ??
        colors.borderControl;
    final Color activeColor =
        widget.style?.activeIndicatorColor ??
        theme.style?.activeIndicatorColor ??
        theme.activeIndicatorColor ??
        colors.inverse;
    final double spacing =
        widget.style?.indicatorSpacing ??
        theme.style?.indicatorSpacing ??
        theme.indicatorSpacing;
    final bool isInteractive =
        widget.interactiveIndicators ??
        widget.style?.interactiveIndicators ??
        theme.style?.interactiveIndicators ??
        theme.interactiveIndicators;

    final Duration duration = _indicatorDuration(preset);
    final BorderRadius radius = preset.resolveBorderRadius(context.justRadius);
    return ValueListenableBuilder<int>(
      valueListenable: _effectiveController.pageListenable,
      builder: (BuildContext context, int activeIndex, _) {
        final List<Widget> segments = <Widget>[];
        for (int i = 0; i < widget.children.length; i++) {
          final bool isActive = i == activeIndex;
          Widget segment = AnimatedContainer(
            duration: duration,
            height: 4.0,
            width: 24.0,
            decoration: BoxDecoration(
              color: isActive ? activeColor : inactiveColor,
              borderRadius: radius,
            ),
          );

          if (isInteractive) {
            segment = _buildIndicatorButton(segment, radius, i);
          }

          segments.add(
            Semantics(
              button: isInteractive,
              label: widget.indicatorSemanticsLabel.replaceAll(
                '{index}',
                '${i + 1}',
              ),
              selected: isActive,
              child: segment,
            ),
          );
        }

        return Wrap(
          direction: widget.orientation == .horizontal
              ? .horizontal
              : .vertical,
          spacing: spacing,
          runSpacing: spacing,
          alignment: .center,
          children: segments,
        );
      },
    );
  }

  Widget _buildIndicatorButton(
    Widget indicator,
    BorderRadius radius,
    int index,
  ) {
    return JustPressable(
      onTap: () => _effectiveController.animateToPage(index),
      builder: (BuildContext context, JustInteractionState state) {
        return FocusIndicator(
          isFocused: state.isFocusVisible,
          borderRadius: radius,
          child: ConstrainedBox(
            constraints: const BoxConstraints(minWidth: 24.0, minHeight: 24.0),
            child: Center(
              widthFactor: 1.0,
              heightFactor: 1.0,
              child: indicator,
            ),
          ),
        );
      },
    );
  }

  Duration _indicatorDuration(JustPresetTokens preset) {
    final JustMotionProfile motion = context.justMotion;
    return preset.shadowOffset == Offset.zero ? motion.fast : motion.instant;
  }

  Widget _buildFractionIndicator() {
    final JustColorScheme colors = context.justColors;
    final JustTypographyScheme typo = context.justTypo;
    final JustPresetTokens preset = context.justPresetTokens;
    final BorderRadius radius = preset.resolveBorderRadius(context.justRadius);

    return ValueListenableBuilder<int>(
      valueListenable: _effectiveController.pageListenable,
      builder: (BuildContext context, int activeIndex, _) {
        return Container(
          padding: const .symmetric(horizontal: 10.0, vertical: 4.0),
          decoration: BoxDecoration(
            color: colors.raised,
            borderRadius: radius,
            border: .all(
              width: preset.containerBorderWidth,
              color: preset.resolveContainerBorderColor(colors),
            ),
          ),
          child: Text(
            '${activeIndex + 1} / ${widget.children.length}',
            style: typo.bodySm.copyWith(
              color: colors.textPrimary,
              fontWeight: .w600,
            ),
          ),
        );
      },
    );
  }

  Widget _buildArrowButton({
    required bool isNext,
    required JustCarouselTheme theme,
  }) {
    final JustColorScheme colors = context.justColors;
    final JustPresetTokens preset = context.justPresetTokens;
    final double arrowSize =
        widget.style?.arrowSize ?? theme.style?.arrowSize ?? theme.arrowSize;
    final BorderRadius arrowRadius =
        widget.style?.arrowRadius ??
        theme.style?.arrowRadius ??
        theme.arrowRadius ??
        preset.resolveBorderRadius(context.justRadius);

    final IconData iconData = widget.orientation == Axis.horizontal
        ? ((isNext != _isRtl)
              ? Icons.chevron_right_rounded
              : Icons.chevron_left_rounded)
        : (isNext
              ? Icons.keyboard_arrow_down_rounded
              : Icons.keyboard_arrow_up_rounded);

    final List<BoxShadow> baseShadow = preset.resolveShadow(
      context.justShadows,
      .xs,
      isPressed: false,
    );
    final Offset pressOffset = baseShadow.isNotEmpty
        ? baseShadow.first.offset
        : .zero;

    return JustPressable(
      onTap: isNext ? _handleNext : _handlePrevious,
      semanticLabel: isNext ? 'Next slide' : 'Previous slide',
      builder: (BuildContext context, JustInteractionState state) {
        final bool isPressed = state.isPressed;
        final bool isHovered = state.isHovered;
        final Color base =
            widget.style?.arrowColor ??
            theme.style?.arrowColor ??
            theme.arrowColor ??
            colors.surface;
        final Color fg =
            widget.style?.activeArrowColor ??
            theme.style?.activeArrowColor ??
            theme.activeArrowColor ??
            colors.textPrimary;
        final Widget arrow = Container(
          width: arrowSize,
          height: arrowSize,
          decoration: BoxDecoration(
            color: isPressed || isHovered ? colors.hoverFill : base,
            borderRadius: arrowRadius,
            border: .all(
              width: preset.containerBorderWidth,
              color: preset.resolveControlBorderColor(colors),
            ),
            boxShadow: preset.resolveShadow(
              context.justShadows,
              .xs,
              isPressed: isPressed,
            ),
          ),
          child: Center(
            child: Icon(iconData, size: arrowSize * 0.55, color: fg),
          ),
        );

        return ConstrainedBox(
          constraints: const BoxConstraints(minWidth: 44.0, minHeight: 44.0),
          child: Center(
            widthFactor: 1.0,
            heightFactor: 1.0,
            child: FocusIndicator(
              isFocused: state.isFocusVisible,
              borderRadius: arrowRadius,
              child: preset.buildPressEffect(
                child: arrow,
                isPressed: isPressed,
                animations: _cachedMotion,
                customOffset: pressOffset,
              ),
            ),
          ),
        );
      },
    );
  }

  Widget _buildAutoScrollPauseButton(JustCarouselTheme theme) {
    final JustColorScheme colors = context.justColors;
    final JustPresetTokens preset = context.justPresetTokens;
    final BorderRadius buttonRadius = preset.resolveBorderRadius(
      context.justRadius,
    );
    final List<BoxShadow> baseShadow = preset.resolveShadow(
      context.justShadows,
      .xs,
      isPressed: false,
    );
    final Offset pressOffset = baseShadow.isNotEmpty
        ? baseShadow.first.offset
        : .zero;
    final Color base =
        widget.style?.arrowColor ??
        theme.style?.arrowColor ??
        theme.arrowColor ??
        colors.surface;
    final Color fg =
        widget.style?.activeArrowColor ??
        theme.style?.activeArrowColor ??
        theme.activeArrowColor ??
        colors.textPrimary;

    return JustPressable(
      onTap: _toggleAutoScrollPause,
      semanticLabel: _isPausedManually
          ? 'Resume auto-scroll'
          : 'Pause auto-scroll',
      builder: (BuildContext context, JustInteractionState state) {
        final Widget button = Container(
          width: 32.0,
          height: 32.0,
          decoration: BoxDecoration(
            color: state.isPressed || state.isHovered ? colors.hoverFill : base,
            borderRadius: buttonRadius,
            border: .all(
              width: preset.containerBorderWidth,
              color: preset.resolveControlBorderColor(colors),
            ),
            boxShadow: preset.resolveShadow(
              context.justShadows,
              .xs,
              isPressed: state.isPressed,
            ),
          ),
          child: Center(
            child: Icon(
              _isPausedManually
                  ? Icons.play_arrow_rounded
                  : Icons.pause_rounded,
              size: 18.0,
              color: fg,
            ),
          ),
        );
        return ConstrainedBox(
          constraints: const BoxConstraints(minWidth: 44.0, minHeight: 44.0),
          child: Center(
            widthFactor: 1.0,
            heightFactor: 1.0,
            child: FocusIndicator(
              isFocused: state.isFocusVisible,
              borderRadius: buttonRadius,
              child: preset.buildPressEffect(
                child: button,
                isPressed: state.isPressed,
                animations: _cachedMotion,
                customOffset: pressOffset,
              ),
            ),
          ),
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    if (widget.children.isEmpty) {
      return const SizedBox.shrink();
    }

    final JustCarouselTheme theme = _cachedTheme;
    final JustCarouselTransition effectiveTransition =
        widget.transition ??
        widget.style?.transition ??
        theme.style?.transition ??
        theme.transition;
    final JustCarouselIndicatorPosition effectiveIndicatorPosition =
        widget.indicatorPosition ??
        widget.style?.indicatorPosition ??
        theme.style?.indicatorPosition ??
        theme.indicatorPosition;
    final bool effectiveShowArrows =
        widget.showArrows ??
        widget.style?.showArrows ??
        theme.style?.showArrows ??
        theme.showArrows;

    final int itemCount = _isLooping
        ? widget.children.length * _kVirtualLoopMultiplier
        : widget.children.length;

    final Widget pageView = PageView.builder(
      key: ValueKey<PageController>(_pageController),
      scrollDirection: widget.orientation,
      controller: _pageController,
      physics: widget.physics,
      clipBehavior: widget.clipBehavior,
      itemCount: itemCount,
      itemBuilder: (BuildContext context, int virtualIndex) {
        final int realIndex = _isLooping
            ? virtualIndex % widget.children.length
            : virtualIndex;
        final Widget child = widget.children[realIndex];

        if (effectiveTransition == .none && widget.transitionBuilder == null) {
          return child;
        }

        return AnimatedBuilder(
          animation: _pageController,
          builder: (BuildContext context, _) {
            double progress = 0.0;
            if (_pageController.hasClients &&
                _pageController.position.hasContentDimensions) {
              final double page =
                  _pageController.page ??
                  _calculateVirtualPage(widget.initialPage).toDouble();
              progress = page - virtualIndex;
            }

            if (widget.transitionBuilder != null) {
              return widget.transitionBuilder!(context, child, progress);
            }

            return _buildBuiltInTransition(
              child,
              progress,
              effectiveTransition,
            );
          },
        );
      },
    );

    final Widget viewportStack = Stack(
      alignment: .center,
      children: <Widget>[
        Positioned.fill(child: pageView),
        if (effectiveIndicatorPosition == .inside)
          Positioned(
            left: widget.orientation == .horizontal ? 0.0 : null,
            right: 0.0,
            bottom: widget.orientation == .horizontal ? 12.0 : 0.0,
            top: widget.orientation == .vertical ? 0.0 : null,
            child: Center(child: _buildIndicators(theme)),
          ),
        if (effectiveShowArrows && widget.children.length > 1) ...<Widget>[
          PositionedDirectional(
            start: widget.orientation == .horizontal ? 8.0 : 0.0,
            end: widget.orientation == .horizontal ? null : 0.0,
            top: widget.orientation == .horizontal ? 0.0 : 8.0,
            bottom: widget.orientation == .horizontal ? 0.0 : null,
            child: Center(
              heightFactor: 1.0,
              child: _buildArrowButton(isNext: false, theme: theme),
            ),
          ),
          PositionedDirectional(
            end: widget.orientation == .horizontal ? 8.0 : 0.0,
            start: widget.orientation == .horizontal ? null : 0.0,
            top: widget.orientation == .horizontal ? 0.0 : null,
            bottom: widget.orientation == .horizontal ? 0.0 : 8.0,
            child: Center(
              heightFactor: 1.0,
              child: _buildArrowButton(isNext: true, theme: theme),
            ),
          ),
        ],
        if (_resolvedAutoScroll != null && widget.children.length > 1)
          PositionedDirectional(
            top: 8.0,
            start: widget.orientation == .vertical ? 8.0 : null,
            end: widget.orientation == .horizontal ? 8.0 : null,
            child: _buildAutoScrollPauseButton(theme),
          ),
      ],
    );

    Widget content;
    if (effectiveIndicatorPosition == .outside) {
      final bool isHorizontal = widget.orientation == .horizontal;
      content = Flex(
        direction: isHorizontal ? .vertical : .horizontal,
        children: <Widget>[
          Expanded(child: viewportStack),
          Padding(
            padding: const .all(8.0),
            child: Center(child: _buildIndicators(theme)),
          ),
        ],
      );
    } else {
      content = viewportStack;
    }

    return NotificationListener<ScrollNotification>(
      onNotification: (ScrollNotification notification) {
        if (notification is ScrollStartNotification) {
          _isInteracting = true;
        } else if (notification is ScrollEndNotification) {
          _isInteracting = false;
          _resetAutoScroll();
        }
        return false;
      },
      child: MouseRegion(
        onEnter: (_) {
          _isHovered = true;
        },
        onExit: (_) {
          _isHovered = false;
        },
        child: Listener(
          behavior: HitTestBehavior.opaque,
          onPointerDown: (_) {
            if (!_focusNode.hasFocus) {
              _focusNode.requestFocus();
            }
          },
          onPointerSignal: _handlePointerSignal,
          child: Focus(
            focusNode: _focusNode,
            onKeyEvent: _handleKeyEvent,
            child: FocusIndicator(
              isFocused: _isFocusVisible,
              borderRadius: context.justPresetTokens.resolveBorderRadius(
                context.justRadius,
              ),
              child: content,
            ),
          ),
        ),
      ),
    );
  }
}
