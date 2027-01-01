import 'package:flutter/widgets.dart';
import 'package:just_ui_core/just_ui_core.dart';

/// Reusable overlay entrance/exit animation wrapper.
///
/// Integrates with [JustMotionProfile] to automatically resolve
/// animation duration and curves based on the active theme preset.
/// Respects `MediaQuery.disableAnimationsOf` for accessibility.
///
/// Usage:
/// ```dart
/// JustOverlayTransition(
///   isVisible: _overlayController.isShowing,
///   onExitComplete: () => _overlayController.hide(),
///   child: calendarWidget,
/// )
/// ```
class JustOverlayTransition extends StatefulWidget {
  /// The overlay content to animate.
  final Widget child;

  /// Whether the overlay is currently visible.
  /// When set to `false`, the exit animation plays before [onExitComplete] fires.
  final bool isVisible;

  /// Called after the exit animation completes.
  /// Typically used to call `_overlayController.hide()`.
  final VoidCallback? onExitComplete;

  /// Override duration (defaults to resolved motion profile `fast` duration).
  final Duration? duration;

  /// Override entrance curve (defaults to resolved motion profile `enter` curve).
  final Curve? enterCurve;

  /// Override exit curve (defaults to resolved motion profile `exit` curve).
  final Curve? exitCurve;

  /// Alignment origin for the scale animation.
  /// Defaults to [Alignment.topCenter] for dropdown-style overlays.
  final Alignment scaleAlignment;

  /// Creates a [JustOverlayTransition].
  const JustOverlayTransition({
    super.key,
    required this.child,
    required this.isVisible,
    this.onExitComplete,
    this.duration,
    this.enterCurve,
    this.exitCurve,
    this.scaleAlignment = Alignment.topCenter,
  });

  @override
  State<JustOverlayTransition> createState() => _JustOverlayTransitionState();
}

class _JustOverlayTransitionState extends State<JustOverlayTransition>
    with SingleTickerProviderStateMixin {
  late AnimationController _controller;
  CurvedAnimation? _curvedAnimation;
  late Animation<double> _fadeAnimation;
  late Animation<double> _scaleAnimation;
  Curve _resolvedEnterCurve = Curves.easeOutCubic;
  Curve _resolvedExitCurve = Curves.easeInCubic;
  Duration _resolvedMotionDuration = const Duration(milliseconds: 150);

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(
      vsync: this,
      duration: widget.duration ?? _resolvedMotionDuration,
    );
    _setupAnimations(_resolvedEnterCurve, _resolvedExitCurve);
    if (widget.isVisible) {
      _controller.forward();
    }
  }

  void _setupAnimations(Curve enterCurve, Curve exitCurve) {
    _curvedAnimation?.dispose();
    final CurvedAnimation curved = CurvedAnimation(
      parent: _controller,
      curve: widget.enterCurve ?? enterCurve,
      reverseCurve: widget.exitCurve ?? exitCurve,
    );
    _curvedAnimation = curved;
    _fadeAnimation = curved;
    _scaleAnimation = Tween<double>(begin: 0.95, end: 1.0).animate(curved);
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final JustThemeProviderState? themeState = JustThemeProvider.maybeOf(
      context,
      aspect: .animations,
    );
    final bool disableAnimations =
        MediaQuery.maybeDisableAnimationsOf(context) ?? false;
    if (themeState != null) {
      final JustMotionProfile motion = themeState.theme.animations.resolve(
        context,
      );
      _resolvedMotionDuration = motion.fast;
      _resolvedEnterCurve = motion.enter;
      _resolvedExitCurve = motion.exit;
    }
    _controller.duration = disableAnimations
        ? .zero
        : (widget.duration ?? _resolvedMotionDuration);
    _setupAnimations(_resolvedEnterCurve, _resolvedExitCurve);
  }

  @override
  void didUpdateWidget(covariant JustOverlayTransition oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.duration != oldWidget.duration) {
      final bool disableAnimations =
          MediaQuery.maybeDisableAnimationsOf(context) ?? false;
      _controller.duration = disableAnimations
          ? .zero
          : (widget.duration ?? _resolvedMotionDuration);
    }
    if (widget.enterCurve != oldWidget.enterCurve ||
        widget.exitCurve != oldWidget.exitCurve) {
      _setupAnimations(_resolvedEnterCurve, _resolvedExitCurve);
    }
    if (widget.isVisible != oldWidget.isVisible) {
      if (widget.isVisible) {
        _controller.forward();
      } else {
        _controller.reverse().then((_) {
          if (!mounted) return;
          widget.onExitComplete?.call();
        });
      }
    }
  }

  @override
  void dispose() {
    _curvedAnimation?.dispose();
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    // Respect reduced motion accessibility setting
    if (MediaQuery.maybeDisableAnimationsOf(context) ?? false) {
      return widget.child;
    }

    return FadeTransition(
      opacity: _fadeAnimation,
      child: ScaleTransition(
        scale: _scaleAnimation,
        alignment: widget.scaleAlignment,
        child: widget.child,
      ),
    );
  }
}
