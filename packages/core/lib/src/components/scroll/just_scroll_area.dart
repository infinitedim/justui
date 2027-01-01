import 'dart:math' as math;

import 'package:flutter/foundation.dart'
    show defaultTargetPlatform, TargetPlatform;
import 'package:flutter/gestures.dart';
import 'package:flutter/scheduler.dart';
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';
import 'package:just_ui_core/src/theme/preset_tokens.dart';
import 'package:just_ui_core/src/theme/schemes/radius_scheme.dart';
import 'package:just_ui_core/src/theme/schemes/shadow_scheme.dart';
import 'package:just_ui_core/src/theme/schemes/spacing_scheme.dart';
import 'package:just_ui_tokens/just_ui_tokens.dart'
    show JustColorScheme, JustMotionProfile;

import '../../theme/theme_data_material.dart';
import '../../theme/theme_provider.dart';
import '../shared/_shared_pressable.dart';
import '../shared/_shared_focus_indicator.dart';
import 'just_scroll_area_style.dart';
import 'just_scroll_area_theme.dart';

/// A performance-optimized scroll area with custom scrollbars, fade edges,
/// scroll-to-top floating button, infinite scroll triggers, and an optional
/// Lenis-style smooth scroll engine for ultra-fluid mouse wheel & keyboard
/// scrolling on desktop/web platforms.
///
/// Adheres to zero-Material visual policy and maps styles using JustUI design system.
class JustScrollArea extends StatefulWidget {
  /// The child layout inside the scroll view.
  final Widget child;

  /// The scroll axis direction. Defaults to [.vertical].
  final Axis direction;

  /// Whether to display the custom styled scrollbar. Defaults to true.
  final bool showScrollbar;

  /// Whether to apply transparent fade effects to the boundaries of the scroll view. Defaults to false.
  final bool fadeEdges;

  /// The rendering mode used for the fade gradients. Defaults to [.overlay].
  final JustScrollFadeMode fadeMode;

  /// Whether to show a floating button to scroll back to the top when scrolling down. Defaults to false.
  final bool scrollToTopButton;

  /// The distance scrolled before showing the scroll-to-top button. Defaults to 400.0.
  final double scrollToTopThreshold;

  /// The positioning alignment of the scroll-to-top button. Defaults to [.bottomRight].
  final Alignment scrollToTopAlignment;

  /// Optional custom padding offset for placing the scroll-to-top button.
  final Offset? scrollToTopOffset;

  /// The bottom scroll distance remaining before triggering [onReachBottom]. Defaults to 200.0.
  final double reachBottomThreshold;

  /// Callback executed when the scroll offset approaches the bottom, useful for infinite scrolling.
  final VoidCallback? onReachBottom;

  /// Callback executed when scrolling starts.
  final VoidCallback? onScrollStart;

  /// Callback executed when scrolling stops.
  final VoidCallback? onScrollEnd;

  /// The physics configuration of the scroll view.
  ///
  /// When [smoothScroll] is enabled, this is overridden with
  /// [NeverScrollableScrollPhysics] to prevent conflicts with the lerp engine.
  final ScrollPhysics? physics;

  /// External [ScrollController] to monitor or programmatically drive scrolling.
  final ScrollController? controller;

  /// Inner padding of the scroll viewport.
  final EdgeInsets? padding;

  /// Optional maximum height constraint.
  final double? maxHeight;

  /// The distance scrolled per keyboard arrow keypress. Defaults to 50.0.
  final double keyboardScrollStep;

  /// Per-instance style overrides.
  final JustScrollAreaStyle? style;

  /// Enables the Lenis-style smooth scroll engine.
  ///
  /// When `null` (default), auto-detects platform:
  /// - **Desktop** (macOS, Windows, Linux): enabled
  /// - **Mobile** (iOS, Android): disabled (native touch physics preserved)
  ///
  /// Set explicitly to `true` or `false` to override auto-detection.
  final bool? smoothScroll;

  /// The lerp interpolation factor controlling scroll smoothness (0.01-1.0).
  ///
  /// Lower values produce smoother, more cinematic scrolling with longer deceleration.
  /// Higher values produce snappier, more responsive scrolling.
  ///
  /// - `0.05`: Very cinematic and elegant
  /// - `0.10`: Lenis signature default (ideal balance)
  /// - `0.20+`: Very responsive and snappy
  ///
  /// Defaults to `0.10`.
  final double lerpFactor;

  /// Multiplier applied to mouse wheel scroll distance per notch.
  ///
  /// Increase to make wheel scrolling cover more distance per notch.
  /// Defaults to `1.0`.
  final double wheelMultiplier;

  /// Multiplier applied to touch/trackpad scroll distance.
  ///
  /// Defaults to `1.0`.
  final double touchMultiplier;

  /// Optional accessibility label announced for the scrollable region.
  final String? semanticsLabel;

  /// Whether the scrollbar thumb should always remain visible.
  final bool? thumbVisibility;

  /// Whether the scrollbar track should always remain visible.
  final bool? trackVisibility;

  /// Creates a [JustScrollArea].
  const JustScrollArea({
    super.key,
    required this.child,
    this.direction = .vertical,
    this.showScrollbar = true,
    this.fadeEdges = false,
    this.fadeMode = .overlay,
    this.scrollToTopButton = false,
    this.scrollToTopThreshold = 400.0,
    this.scrollToTopAlignment = .bottomRight,
    this.scrollToTopOffset,
    this.reachBottomThreshold = 200.0,
    this.onReachBottom,
    this.onScrollStart,
    this.onScrollEnd,
    this.physics,
    this.controller,
    this.padding,
    this.maxHeight,
    this.keyboardScrollStep = 50.0,
    this.style,
    this.smoothScroll,
    this.lerpFactor = 0.10,
    this.wheelMultiplier = 1.0,
    this.touchMultiplier = 1.0,
    this.semanticsLabel,
    this.thumbVisibility,
    this.trackVisibility,
  });

  @override
  State<JustScrollArea> createState() => _JustScrollAreaState();
}

class _JustScrollAreaState extends State<JustScrollArea>
    with SingleTickerProviderStateMixin {
  late final ScrollController _internalController;
  late final FocusNode _focusNode;
  final ValueNotifier<bool> _isFocusVisible = ValueNotifier<bool>(false);
  final ValueNotifier<double> _topFadeOpacity = ValueNotifier<double>(0.0);
  final ValueNotifier<double> _bottomFadeOpacity = ValueNotifier<double>(0.0);
  final ValueNotifier<bool> _showScrollToTop = ValueNotifier<bool>(false);
  bool _reachedBottomFlag = false;

  // --- Lenis Smooth Scroll Engine State ---
  late final Ticker _smoothTicker;
  double _targetOffset = 0.0;
  double _currentOffset = 0.0;
  bool _isSmoothing = false;
  Duration _lastTickTime = .zero;
  bool _isDragging = false;

  // --- Multi-Device Physics State ---
  DateTime? _lastPointerEventTime;
  double _lastDeltaMag = 0.0;
  bool _isTrackpadSignal = false;

  // --- Cached Environment State ---
  JustScrollAreaTheme? _cachedTheme;
  JustMotionProfile _cachedMotion = .standard;
  bool _isRtl = false;

  ScrollController get _resolvedController =>
      widget.controller ?? _internalController;

  /// Resolves whether smooth scroll is enabled, checking (in priority order):
  /// 1. Explicit widget parameter
  /// 2. Per-instance style override
  /// 3. Global theme style override
  /// 4. Platform auto-detection (desktop/web = true, mobile = false)
  bool get _isSmoothEnabled {
    if (widget.smoothScroll != null) return widget.smoothScroll!;

    final bool? themeSetting =
        widget.style?.smoothScroll ?? _cachedTheme?.style?.smoothScroll;
    if (themeSetting != null) return themeSetting;

    final TargetPlatform platform = defaultTargetPlatform;
    return platform == TargetPlatform.macOS ||
        platform == TargetPlatform.windows ||
        platform == TargetPlatform.linux;
  }

  /// Resolves the effective lerp factor from widget, style, or theme.
  double get _resolvedLerpFactor {
    return widget.style?.lerpFactor ?? widget.lerpFactor;
  }

  /// Resolves the effective lerp factor dynamically based on input device signal.
  double get _effectiveLerp {
    if (_isTrackpadSignal) return 0.35; // 1:1 responsive touch-pad feel
    return _resolvedLerpFactor.clamp(0.01, 1.0);
  }

  /// Resolves the effective wheel multiplier.
  double get _resolvedWheelMultiplier {
    return widget.style?.wheelMultiplier ?? widget.wheelMultiplier;
  }

  @override
  void initState() {
    super.initState();
    _internalController = ScrollController();
    _focusNode = FocusNode();
    _focusNode.addListener(_onFocusChanged);
    FocusManager.instance.addHighlightModeListener(_onHighlightModeChanged);
    _updateFocusVisible();
    _smoothTicker = createTicker(_onSmoothTick);

    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      _updateScrollMetrics();
      _syncOffsets();
    });
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _cachedTheme = context.justThemeExtension<JustScrollAreaTheme>();
    _cachedMotion = context.justAnimations.resolve(context);
    _isRtl = Directionality.of(context) == .rtl;
  }

  @override
  void didUpdateWidget(covariant JustScrollArea oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.controller != oldWidget.controller) {
      _stopSmoothing();
      _reachedBottomFlag = false;
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (!mounted) return;
        _syncOffsets();
        _updateScrollMetrics();
      });
    }
  }

  @override
  void dispose() {
    FocusManager.instance.removeHighlightModeListener(_onHighlightModeChanged);
    _focusNode.removeListener(_onFocusChanged);
    _stopSmoothing();
    _smoothTicker.dispose();
    _internalController.dispose();
    _focusNode.dispose();
    _isFocusVisible.dispose();
    _topFadeOpacity.dispose();
    _bottomFadeOpacity.dispose();
    _showScrollToTop.dispose();
    super.dispose();
  }

  void _onFocusChanged() {
    _updateFocusVisible();
  }

  void _onHighlightModeChanged(FocusHighlightMode mode) {
    _updateFocusVisible();
  }

  void _updateFocusVisible() {
    _isFocusVisible.value =
        _focusNode.hasFocus &&
        FocusManager.instance.highlightMode == .traditional;
  }

  /// Synchronizes the internal lerp offsets with the actual scroll controller position.
  void _syncOffsets() {
    if (!_resolvedController.hasClients) return;
    _currentOffset = _resolvedController.offset;
    _targetOffset = _currentOffset;
  }

  // ==========================================
  // --- Lenis Smooth Scroll Engine ---
  // ==========================================

  void _startSmoothing() {
    if (_isSmoothing) return;
    _isSmoothing = true;
    _lastTickTime = .zero;
    _smoothTicker.start();
  }

  void _stopSmoothing() {
    if (!_isSmoothing) return;
    _isSmoothing = false;
    _smoothTicker.stop();
    _lastTickTime = .zero;
  }

  /// Per-frame tick callback for the smooth scroll engine.
  ///
  /// Implements frame-rate independent exponential interpolation:
  /// alpha(dt) = 1 - (1 - lerp)^(60*dt)
  /// current += (target - current) * alpha
  void _onSmoothTick(Duration elapsed) {
    if (!_resolvedController.hasClients) {
      _stopSmoothing();
      return;
    }

    // Calculate frame-rate independent delta time (seconds)
    final double dt = _lastTickTime == .zero
        ? 1.0 /
              60.0 // Assume 60fps for the very first frame
        : (elapsed - _lastTickTime).inMicroseconds / 1000000.0;
    _lastTickTime = elapsed;

    // Clamp dt to prevent huge position jumps after tab switch/app resume
    final double clampedDt = dt.clamp(0.0, 0.1);

    // Frame-rate independent exponential interpolation factor
    final double lerp = _effectiveLerp;
    final double alpha = 1.0 - math.pow(1.0 - lerp, 60.0 * clampedDt);

    final double maxScroll = _resolvedController.position.maxScrollExtent;

    // Damped spring tension when target offset is in elastic overscroll zone
    if (_targetOffset < 0.0) {
      _targetOffset += (-_targetOffset * 10.0 * clampedDt);
      if (_targetOffset.abs() < 0.5) _targetOffset = 0.0;
    } else if (_targetOffset > maxScroll) {
      final double overshot = _targetOffset - maxScroll;
      _targetOffset -= (overshot * 10.0 * clampedDt);
      if ((_targetOffset - maxScroll).abs() < 0.5) _targetOffset = maxScroll;
    }

    // Interpolate current position toward target
    final double diff = _targetOffset - _currentOffset;
    _currentOffset += diff * alpha;

    // Epsilon threshold: snap when close enough (< 0.1px) and stop the ticker
    if (diff.abs() < 0.1) {
      _currentOffset = _targetOffset.clamp(0.0, maxScroll);
      _targetOffset = _currentOffset;
      if (_resolvedController.hasClients) {
        _resolvedController.jumpTo(_currentOffset);
      }
      _stopSmoothing();
      return;
    }

    // Apply interpolated position via jumpTo (zero animation overhead)
    final double safePosition = _currentOffset.clamp(0.0, maxScroll);
    if (_resolvedController.hasClients) {
      _resolvedController.jumpTo(safePosition);
    }
  }

  /// Handles mouse wheel and trackpad pointer signal events.
  ///
  /// Accumulates the scroll delta into [_targetOffset] with multi-device impulse physics
  /// and starts the smooth ticker if not already running.
  void _handlePointerSignal(PointerSignalEvent event) {
    if (event is! PointerScrollEvent) return;
    if (!_resolvedController.hasClients) return;

    // Register with the resolver so Flutter Web calls preventDefault() on the
    // DOM wheel event instead of scrolling the outer page.
    GestureBinding.instance.pointerSignalResolver.register(event, (
      PointerSignalEvent resolved,
    ) {
      if (resolved is! PointerScrollEvent || !_resolvedController.hasClients) {
        return;
      }
      _applyPointerScroll(resolved);
    });
  }

  void _applyPointerScroll(PointerScrollEvent event) {
    final double maxScroll = _resolvedController.position.maxScrollExtent;
    final DateTime now = .now();
    final double dtMs = _lastPointerEventTime == null
        ? 100.0
        : now.difference(_lastPointerEventTime!).inMicroseconds / 1000.0;
    _lastPointerEventTime = now;

    // Determine raw delta based on scroll axis
    final double rawDelta = widget.direction == .vertical
        ? event.scrollDelta.dy
        : event.scrollDelta.dx;

    // Detect precision trackpad vs mechanical wheel signal profile
    _isTrackpadSignal = dtMs < 20.0 && rawDelta.abs() < 15.0;

    // Multi-notch impulse acceleration multiplier for rapid mechanical wheel ticks
    double impulseMultiplier = 1.0;
    if (!_isTrackpadSignal &&
        dtMs < 60.0 &&
        rawDelta.sign == _lastDeltaMag.sign &&
        rawDelta.abs() > 0.1) {
      impulseMultiplier = 1.0 + 0.6 * math.exp(-0.02 * dtMs);
    }
    _lastDeltaMag = rawDelta;

    // Apply wheel multiplier and impulse acceleration
    final double delta =
        rawDelta * _resolvedWheelMultiplier * impulseMultiplier;

    // Respect reduced motion: jump directly to the clamped offset instead of
    // running the multi-frame smooth lerp ticker.
    final bool isReducedMotion = _cachedMotion.fast == .zero;
    if (isReducedMotion) {
      final double clamped = (_resolvedController.offset + delta).clamp(
        0.0,
        maxScroll,
      );
      _stopSmoothing();
      _currentOffset = clamped;
      _targetOffset = clamped;
      _resolvedController.jumpTo(clamped);
      return;
    }

    // Accumulate target offset with elastic overscroll allowance (+/- 60px)
    const double overscrollLimit = 60.0;
    _targetOffset = (_targetOffset + delta).clamp(
      -overscrollLimit,
      maxScroll + overscrollLimit,
    );

    // Start the ticker engine if not already running
    _startSmoothing();
  }

  // ==========================================
  // --- Scroll Metrics & Callbacks ---
  // ==========================================

  void _updateScrollMetrics() {
    if (!_resolvedController.hasClients) return;

    final ScrollPosition metrics = _resolvedController.position;
    final double offset = metrics.pixels;
    final double maxScroll = metrics.maxScrollExtent;

    // Resolve cached theme variables without Theme.of inside notifications/callbacks.
    final JustScrollAreaStyle? themeStyle = _cachedTheme?.style;
    final double resolvedFadeHeight =
        widget.style?.fadeHeight ?? themeStyle?.fadeHeight ?? 24.0;

    // Fade overlay updates
    if (widget.fadeEdges) {
      if (maxScroll <= 0) {
        _topFadeOpacity.value = 0.0;
        _bottomFadeOpacity.value = 0.0;
      } else {
        final double topOpacity = (offset / resolvedFadeHeight).clamp(0.0, 1.0);
        final double bottomOpacity = ((maxScroll - offset) / resolvedFadeHeight)
            .clamp(0.0, 1.0);

        _topFadeOpacity.value = topOpacity;
        _bottomFadeOpacity.value = bottomOpacity;
      }
    }

    // Scroll to Top visibility
    if (widget.scrollToTopButton) {
      _showScrollToTop.value = offset > widget.scrollToTopThreshold;
    }
  }

  void _checkReachBottom(ScrollNotification notification) {
    if (widget.onReachBottom == null) return;
    if (!_resolvedController.hasClients) return;

    // Guard: Only trigger when scrolling downwards
    if (notification is ScrollUpdateNotification) {
      final double delta = notification.scrollDelta ?? 0.0;
      if (delta <= 0) return; // Upwards or stationary scroll
    }

    final ScrollPosition metrics = _resolvedController.position;
    final double offset = metrics.pixels;
    final double maxScroll = metrics.maxScrollExtent;

    // Check if within threshold range
    if (maxScroll - offset <= widget.reachBottomThreshold) {
      if (!_reachedBottomFlag) {
        _reachedBottomFlag = true;
        widget.onReachBottom?.call();
      }
    } else {
      _reachedBottomFlag = false;
    }
  }

  bool _handleScrollNotification(ScrollNotification notification) {
    if (notification.depth == 0) {
      _updateScrollMetrics();
      _checkReachBottom(notification);

      if (notification is ScrollStartNotification) {
        // If scroll started by user drag (not by our jumpTo), immediately
        // stop the smooth engine and sync target to actual position.
        if (notification.dragDetails != null) {
          _isDragging = true;
          if (_isSmoothing) {
            _stopSmoothing();
          }
          _syncOffsets();
        }
        widget.onScrollStart?.call();
      } else if (notification is ScrollEndNotification) {
        if (_isDragging) {
          _isDragging = false;
          // Sync offsets after manual drag finishes
          _syncOffsets();
        }
        widget.onScrollEnd?.call();
      }
    }
    return false;
  }

  // ==========================================
  // --- Keyboard Handling ---
  // ==========================================

  double? _resolveKeyTargetOffset(
    LogicalKeyboardKey key,
    double baseOffset,
    double maxScroll,
    double viewportDimension,
  ) {
    if (key == .home) return 0.0;
    if (key == .end) return maxScroll;
    if (key == .pageDown) {
      return (baseOffset + viewportDimension).clamp(0.0, maxScroll);
    }
    if (key == .pageUp) {
      return (baseOffset - viewportDimension).clamp(0.0, maxScroll);
    }

    if (widget.direction == .vertical) {
      if (key == .arrowDown) {
        return (baseOffset + widget.keyboardScrollStep).clamp(0.0, maxScroll);
      }
      if (key == .arrowUp) {
        return (baseOffset - widget.keyboardScrollStep).clamp(0.0, maxScroll);
      }
    } else {
      final double dir = _isRtl ? -1.0 : 1.0;
      if (key == .arrowRight) {
        return (baseOffset + widget.keyboardScrollStep * dir).clamp(
          0.0,
          maxScroll,
        );
      }
      if (key == .arrowLeft) {
        return (baseOffset - widget.keyboardScrollStep * dir).clamp(
          0.0,
          maxScroll,
        );
      }
    }
    return null;
  }

  void _scrollToOffset(
    double targetOffset, {
    required JustMotionProfile animations,
    required Duration duration,
  }) {
    if (!_resolvedController.hasClients) return;
    if (animations.fast == .zero) {
      _stopSmoothing();
      _currentOffset = targetOffset;
      _targetOffset = targetOffset;
      _resolvedController.jumpTo(targetOffset);
      return;
    }

    if (_isSmoothEnabled) {
      // Route through the smooth lerp engine
      _targetOffset = targetOffset;
      _startSmoothing();
    } else {
      _resolvedController.animateTo(
        targetOffset,
        duration: duration,
        curve: animations.defaultCurve,
      );
    }
  }

  KeyEventResult _handleKeyEvent(FocusNode node, KeyEvent event) {
    if (event is! KeyDownEvent && event is! KeyRepeatEvent) return .ignored;
    if (!_resolvedController.hasClients) return .ignored;

    final JustMotionProfile animations = _cachedMotion;
    final bool isReducedMotion = animations.fast == .zero;
    final double maxScroll = _resolvedController.position.maxScrollExtent;
    final double viewportDimension =
        _resolvedController.position.viewportDimension;

    // Use target offset as baseline when smooth is active (to stack keyboard
    // inputs on top of an in-flight smooth scroll), otherwise use actual offset.
    final double baseOffset = _isSmoothEnabled && !isReducedMotion
        ? _targetOffset
        : _resolvedController.offset;

    final double? targetOffset = _resolveKeyTargetOffset(
      event.logicalKey,
      baseOffset,
      maxScroll,
      viewportDimension,
    );
    if (targetOffset == null) return .ignored;

    _scrollToOffset(
      targetOffset,
      animations: animations,
      duration: animations.fast,
    );

    return .handled;
  }

  // ==========================================
  // --- Build ---
  // ==========================================

  @override
  Widget build(BuildContext context) {
    final JustColorScheme colors = context.justColors;
    final JustSpacingScheme spacing = context.justSpacing;
    final JustShadowScheme shadows = context.justShadows;
    final JustRadiusScheme radius = context.justRadius;
    final JustMotionProfile animations = context.justAnimations.resolve(
      context,
    );
    final JustPresetTokens presetTokens = context.justPresetTokens;

    final JustScrollAreaTheme? globalTheme = context
        .justThemeExtension<JustScrollAreaTheme>();
    final JustScrollAreaStyle? themeStyle = globalTheme?.style;

    // Resolve spacing/colors configurations
    final Color resolvedFadeColor =
        widget.style?.fadeColor ?? themeStyle?.fadeColor ?? colors.canvas;
    // Keep the hue at the transparent end so the overlay fades without a dark seam.
    final Color fadeEndColor = resolvedFadeColor.withValues(alpha: 0.0);
    final double resolvedFadeHeight =
        widget.style?.fadeHeight ?? themeStyle?.fadeHeight ?? 24.0;

    final Color scrollbarThumbColor =
        widget.style?.scrollbarThumbColor ??
        themeStyle?.scrollbarThumbColor ??
        colors.borderControl;
    final Color scrollbarTrackColor =
        widget.style?.scrollbarTrackColor ??
        themeStyle?.scrollbarTrackColor ??
        const Color(0x00000000);
    final double scrollbarThickness =
        widget.style?.scrollbarThickness ??
        themeStyle?.scrollbarThickness ??
        6.0;
    final BorderRadius presetRadius = presetTokens.resolveBorderRadius(radius);
    final bool squareCorners = presetTokens.usesSharpGeometry;
    final Radius scrollbarRadius = squareCorners
        ? .zero
        : (widget.style?.scrollbarRadius ??
              themeStyle?.scrollbarRadius ??
              const .circular(3.0));
    final Radius? resolvedTrackRadius = squareCorners
        ? .zero
        : (widget.style?.scrollbarTrackRadius ??
              themeStyle?.scrollbarTrackRadius);

    final EdgeInsets resolvedScrollbarPadding =
        widget.style?.scrollbarPadding ?? themeStyle?.scrollbarPadding ?? .zero;
    final double resolvedScrollbarMargin =
        widget.style?.scrollbarMargin ?? themeStyle?.scrollbarMargin ?? 0.0;
    final double resolvedCrossAxisMargin =
        widget.style?.scrollbarCrossAxisMargin ??
        themeStyle?.scrollbarCrossAxisMargin ??
        0.0;
    final bool resolvedThumbVisibility =
        widget.thumbVisibility ??
        widget.style?.thumbVisibility ??
        themeStyle?.thumbVisibility ??
        false;
    final bool resolvedTrackVisibility =
        resolvedThumbVisibility &&
        (widget.trackVisibility ??
            widget.style?.trackVisibility ??
            themeStyle?.trackVisibility ??
            false);
    final BorderRadius resolvedFocusRadius =
        widget.style?.focusBorderRadius ??
        themeStyle?.focusBorderRadius ??
        presetRadius;

    final bool smoothEnabled = _isSmoothEnabled;

    // Create the viewport layout.
    // When smooth scroll is active, use NeverScrollableScrollPhysics to prevent
    // Flutter's built-in scroll physics from fighting with our lerp engine.
    // Suppress the inherited ScrollBehavior's default scrollbar so only
    // JustScrollArea's RawScrollbar (when enabled) renders on desktop/web.
    Widget scrollView = ScrollConfiguration(
      behavior: ScrollConfiguration.of(context).copyWith(scrollbars: false),
      child: SingleChildScrollView(
        controller: _resolvedController,
        scrollDirection: widget.direction,
        physics: smoothEnabled
            ? const NeverScrollableScrollPhysics()
            : widget.physics,
        padding: widget.padding,
        child: widget.child,
      ),
    );

    // Wrap with Listener to intercept pointer signal events (mouse wheel/trackpad)
    if (smoothEnabled) {
      scrollView = Listener(
        behavior: .opaque,
        onPointerSignal: _handlePointerSignal,
        child: scrollView,
      );
    }

    // Apply custom scrollbar wrapper
    if (widget.showScrollbar) {
      scrollView = RawScrollbar(
        controller: _resolvedController,
        thumbVisibility: resolvedThumbVisibility,
        trackVisibility: resolvedTrackVisibility,
        thumbColor: scrollbarThumbColor,
        trackColor: scrollbarTrackColor,
        trackBorderColor: const Color(0x00000000),
        thickness: scrollbarThickness,
        radius: scrollbarRadius,
        trackRadius: resolvedTrackRadius,
        padding: resolvedScrollbarPadding,
        mainAxisMargin: resolvedScrollbarMargin,
        crossAxisMargin: resolvedCrossAxisMargin,
        child: scrollView,
      );
    }

    // Apply fade edges
    if (widget.fadeEdges) {
      if (widget.fadeMode == .overlay) {
        scrollView = Stack(
          children: <Widget>[
            scrollView,
            // Top/Left boundary fade overlay
            Positioned(
              left: 0.0,
              top: 0.0,
              right: widget.direction == .vertical ? 0.0 : null,
              bottom: widget.direction == .horizontal ? 0.0 : null,
              width: widget.direction == .horizontal
                  ? resolvedFadeHeight
                  : null,
              height: widget.direction == .vertical ? resolvedFadeHeight : null,
              child: ValueListenableBuilder<double>(
                valueListenable: _topFadeOpacity,
                builder: (BuildContext context, double opacity, Widget? child) {
                  if (opacity == 0.0) return const SizedBox.shrink();
                  return IgnorePointer(
                    child: Opacity(
                      opacity: opacity,
                      child: Container(
                        decoration: BoxDecoration(
                          gradient: LinearGradient(
                            begin: widget.direction == .vertical
                                ? .topCenter
                                : .centerLeft,
                            end: widget.direction == .vertical
                                ? .bottomCenter
                                : .centerRight,
                            colors: <Color>[resolvedFadeColor, fadeEndColor],
                          ),
                        ),
                      ),
                    ),
                  );
                },
              ),
            ),
            // Bottom/Right boundary fade overlay
            Positioned(
              left: widget.direction == .horizontal ? null : 0.0,
              top: widget.direction == .vertical ? null : 0.0,
              right: 0.0,
              bottom: 0.0,
              width: widget.direction == .horizontal
                  ? resolvedFadeHeight
                  : null,
              height: widget.direction == .vertical ? resolvedFadeHeight : null,
              child: ValueListenableBuilder<double>(
                valueListenable: _bottomFadeOpacity,
                builder: (BuildContext context, double opacity, Widget? child) {
                  if (opacity == 0.0) return const SizedBox.shrink();
                  return IgnorePointer(
                    child: Opacity(
                      opacity: opacity,
                      child: Container(
                        decoration: BoxDecoration(
                          gradient: LinearGradient(
                            begin: widget.direction == .vertical
                                ? .bottomCenter
                                : .centerRight,
                            end: widget.direction == .vertical
                                ? .topCenter
                                : .centerLeft,
                            colors: <Color>[resolvedFadeColor, fadeEndColor],
                          ),
                        ),
                      ),
                    ),
                  );
                },
              ),
            ),
          ],
        );
      } else {
        // Shader Mask Mode (true alpha masking)
        scrollView = AnimatedBuilder(
          animation: Listenable.merge(<Listenable?>[
            _topFadeOpacity,
            _bottomFadeOpacity,
          ]),
          builder: (BuildContext context, Widget? child) {
            final double topOpacity = _topFadeOpacity.value;
            final double bottomOpacity = _bottomFadeOpacity.value;

            return ShaderMask(
              shaderCallback: (Rect bounds) {
                if (bounds.height <= 0 || bounds.width <= 0) {
                  return const LinearGradient(
                    colors: <Color>[Color(0xFFFFFFFF), Color(0xFFFFFFFF)],
                  ).createShader(bounds);
                }

                final double totalLength = widget.direction == .vertical
                    ? bounds.height
                    : bounds.width;
                final double topFraction = (resolvedFadeHeight / totalLength)
                    .clamp(0.0, 0.5);
                final double bottomFraction =
                    (1.0 - (resolvedFadeHeight / totalLength)).clamp(0.5, 1.0);

                return LinearGradient(
                  begin: widget.direction == .vertical
                      ? .topCenter
                      : .centerLeft,
                  end: widget.direction == .vertical
                      ? .bottomCenter
                      : .centerRight,
                  colors: <Color>[
                    Color.lerp(
                      const Color(0xFFFFFFFF),
                      const Color(0x00FFFFFF),
                      topOpacity,
                    )!,
                    const Color(0xFFFFFFFF),
                    const Color(0xFFFFFFFF),
                    Color.lerp(
                      const Color(0xFFFFFFFF),
                      const Color(0x00FFFFFF),
                      bottomOpacity,
                    )!,
                  ],
                  stops: <double>[0.0, topFraction, bottomFraction, 1.0],
                ).createShader(bounds);
              },
              blendMode: .dstIn,
              child: child,
            );
          },
          child: scrollView,
        );
      }
    }

    // Wrap in maxHeight constraint if specified
    Widget result = scrollView;
    if (widget.maxHeight != null) {
      result = ConstrainedBox(
        constraints: BoxConstraints(maxHeight: widget.maxHeight!),
        child: result,
      );
    }

    // Layer Scroll-to-Top Float Button
    if (widget.scrollToTopButton) {
      final Border buttonBorder = .all(
        color: presetTokens.resolveControlBorderColor(colors),
        width: presetTokens.containerBorderWidth,
      );
      final BorderRadius buttonRadius = presetTokens.resolveBorderRadius(
        radius,
        isCircle: true,
      );
      final EdgeInsetsGeometry buttonPadding = widget.scrollToTopOffset != null
          ? .only(
              left: widget.scrollToTopOffset!.dx >= 0
                  ? widget.scrollToTopOffset!.dx
                  : 0.0,
              top: widget.scrollToTopOffset!.dy >= 0
                  ? widget.scrollToTopOffset!.dy
                  : 0.0,
              right: widget.scrollToTopOffset!.dx < 0
                  ? -widget.scrollToTopOffset!.dx
                  : 0.0,
              bottom: widget.scrollToTopOffset!.dy < 0
                  ? -widget.scrollToTopOffset!.dy
                  : 0.0,
            )
          : .all(spacing.lg);
      result = Stack(
        children: <Widget>[
          result,
          ValueListenableBuilder<bool>(
            valueListenable: _showScrollToTop,
            builder: (BuildContext context, bool visible, Widget? child) {
              return Align(
                alignment: widget.scrollToTopAlignment,
                child: Padding(
                  padding: buttonPadding,
                  child: _ScrollToTopButton(
                    visible: visible,
                    animations: animations,
                    buttonBorder: buttonBorder,
                    buttonRadius: buttonRadius,
                    colors: colors,
                    shadows: shadows,
                    onTap: () {
                      _scrollToOffset(
                        0.0,
                        animations: _cachedMotion,
                        duration: _cachedMotion.normal,
                      );
                    },
                  ),
                ),
              );
            },
          ),
        ],
      );
    }

    return Semantics(
      container: true,
      label: widget.semanticsLabel,
      child: Focus(
        focusNode: _focusNode,
        onKeyEvent: _handleKeyEvent,
        child: ValueListenableBuilder<bool>(
          valueListenable: _isFocusVisible,
          builder: (BuildContext context, bool isFocusVisible, Widget? child) {
            return FocusIndicator(
              isFocused: isFocusVisible,
              borderRadius: resolvedFocusRadius,
              child: child!,
            );
          },
          child: NotificationListener<ScrollNotification>(
            onNotification: _handleScrollNotification,
            child: RepaintBoundary(child: result),
          ),
        ),
      ),
    );
  }
}

class const _ScrollToTopButton({
  required final bool visible,
  required final JustMotionProfile animations,
  required final Border buttonBorder,
  required final BorderRadius buttonRadius,
  required final JustColorScheme colors,
  required final JustShadowScheme shadows,
  required final VoidCallback onTap,
}) extends StatefulWidget {
  @override
  State<_ScrollToTopButton> createState() => _ScrollToTopButtonState();
}

class _ScrollToTopButtonState extends State<_ScrollToTopButton>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller;
  late final CurvedAnimation _curved;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(
      vsync: this,
      duration: widget.animations.fast,
      value: widget.visible ? 1.0 : 0.0,
    );
    _curved = CurvedAnimation(
      parent: _controller,
      curve: widget.animations.defaultCurve,
    );
    _controller.addStatusListener(_onStatusChanged);
  }

  void _onStatusChanged(AnimationStatus status) {
    if (status == .dismissed && mounted) {
      setState(() {});
    }
  }

  @override
  void didUpdateWidget(covariant _ScrollToTopButton oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.animations != oldWidget.animations) {
      _controller.duration = widget.animations.fast;
      _curved.curve = widget.animations.defaultCurve;
    }
    if (widget.visible != oldWidget.visible) {
      if (_controller.duration == .zero) {
        _controller.value = widget.visible ? 1.0 : 0.0;
        setState(() {});
      } else if (widget.visible) {
        setState(() {});
        _controller.forward();
      } else {
        _controller.reverse();
      }
    }
  }

  @override
  void dispose() {
    _controller.removeStatusListener(_onStatusChanged);
    _curved.dispose();
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    if (!widget.visible && _controller.isDismissed) {
      return const SizedBox.shrink();
    }
    return IgnorePointer(
      ignoring: !widget.visible,
      child: ExcludeFocus(
        excluding: !widget.visible,
        child: ExcludeSemantics(
          excluding: !widget.visible,
          child: FadeTransition(
            opacity: _curved,
            child: ScaleTransition(
              scale: _curved,
              child: Semantics(
                button: true,
                label: 'Scroll to top',
                child: JustPressable(
                  enabled: widget.visible,
                  onTap: widget.onTap,
                  builder: (BuildContext context, JustInteractionState state) {
                    return ConstrainedBox(
                      constraints: const BoxConstraints(
                        minWidth: 48.0,
                        minHeight: 48.0,
                      ),
                      child: Center(
                        child: FocusIndicator(
                          isFocused: state.isFocusVisible,
                          borderRadius: widget.buttonRadius,
                          child: Container(
                            width: 40.0,
                            height: 40.0,
                            decoration: BoxDecoration(
                              color: state.isPressed
                                  ? widget.colors.selection
                                  : (state.isHovered
                                        ? widget.colors.hoverFill
                                        : widget.colors.surface),
                              shape: .circle,
                              border: widget.buttonBorder,
                              boxShadow: widget.shadows.md,
                            ),
                            child: Center(
                              child: SizedBox(
                                width: 16.0,
                                height: 16.0,
                                child: CustomPaint(
                                  painter: _ChevronUpPainter(
                                    color: widget.colors.textPrimary,
                                    strokeWidth: 2.0,
                                  ),
                                ),
                              ),
                            ),
                          ),
                        ),
                      ),
                    );
                  },
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class const _ChevronUpPainter({
  required final Color color,
  required final double strokeWidth,
}) extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final Paint paint = Paint()
      ..color = color
      ..strokeWidth = strokeWidth
      ..style = .stroke
      ..strokeCap = .round
      ..strokeJoin = .round;

    final Path path = Path();
    path.moveTo(size.width * 0.25, size.height * 0.65);
    path.lineTo(size.width * 0.5, size.height * 0.35);
    path.lineTo(size.width * 0.75, size.height * 0.65);

    canvas.drawPath(path, paint);
  }

  @override
  bool shouldRepaint(covariant _ChevronUpPainter oldDelegate) =>
      color != oldDelegate.color || strokeWidth != oldDelegate.strokeWidth;
}
