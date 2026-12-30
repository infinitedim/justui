import 'dart:async';

import 'package:material_ui/material_ui.dart' show Icons;
import 'package:flutter/scheduler.dart';
import 'package:flutter/services.dart' show LogicalKeyboardKey;
import 'package:flutter/widgets.dart';
import 'package:just_ui_core/src/theme/preset_tokens.dart';
import 'package:just_ui_core/src/theme/theme_data.dart';
import 'package:just_ui_tokens/just_ui_tokens.dart';

import '../../overlay/just_overlay_controller.dart';
import '../../theme/theme_data_material.dart';
import '../../theme/theme_provider.dart';
import '../shared/_shared_focus_indicator.dart';
import 'just_toast_style.dart';
import 'just_toast_theme.dart';
import 'just_toast_variants.dart';

/// Represents a single active toast entry in the overlay.
class _ToastEntry {
  final String id;
  final String message;
  final String? description;
  final ToastVariant variant;
  final Duration duration;
  final JustToastStyle? style;
  final Widget? icon;
  final Widget? action;
  final VoidCallback? onDismissed;
  final AnimationController animationController;
  final JustOverlayAnimationBuilder? animationBuilder;
  final bool isLocalController;
  final VoidCallback onExpired;

  Timer? _timer;
  Duration _remaining;
  bool _isHovered = false;
  bool _isFocused = false;

  /// Set as soon as a dismissal has been requested for this entry, so a
  /// second dismiss request for the same entry (e.g. the auto-dismiss timer
  /// firing while the user is also swiping it away, or a rapid double-tap on
  /// the close affordance) is a no-op instead of starting a second reverse
  /// animation.
  bool _dismissRequested = false;

  _ToastEntry({
    required this.id,
    required this.message,
    this.description,
    required this.variant,
    required this.duration,
    this.style,
    this.icon,
    this.action,
    this.onDismissed,
    required this.animationController,
    this.animationBuilder,
    required this.isLocalController,
    required this.onExpired,
  }) : _remaining = duration;

  bool get _isPaused => _isHovered || _isFocused;

  void startTimer() {
    cancelTimer();
    if (_dismissRequested) return;
    if (_remaining <= .zero) {
      _timer = Timer(.zero, onExpired);
      return;
    }
    const Duration maxTick = Duration(milliseconds: 100);
    final Duration tick = _remaining < maxTick ? _remaining : maxTick;
    _timer = Timer.periodic(tick, (Timer timer) {
      if (_dismissRequested) {
        timer.cancel();
        return;
      }
      if (_isPaused) return;
      _remaining -= tick;
      if (_remaining <= .zero) {
        timer.cancel();
        onExpired();
      }
    });
  }

  void cancelTimer() {
    _timer?.cancel();
    _timer = null;
  }

  void setHovered(bool hovered) {
    _isHovered = hovered;
  }

  void setFocused(bool focused) {
    _isFocused = focused;
  }
}

/// A pending toast waiting in the queue.
class _ToastPending {
  final String message;
  final String? description;
  final ToastVariant variant;
  final Duration duration;
  final JustToastStyle? style;
  final Widget? icon;
  final Widget? action;
  final VoidCallback? onDismissed;
  final AnimationController? animationController;
  final JustOverlayAnimationBuilder? animationBuilder;

  _ToastPending({
    required this.message,
    this.description,
    required this.variant,
    required this.duration,
    this.style,
    this.icon,
    this.action,
    this.onDismissed,
    this.animationController,
    this.animationBuilder,
  });
}

/// Imperative controller for managing stacked or queued toasts.
class JustToastController extends JustOverlayController {
  /// The behavior mode (stacked or queue) for multiple toasts.
  final ToastBehavior behavior;

  /// The maximum number of visible toasts in stacked mode, or maximum queued
  /// pending toasts in queue mode.
  final int? limit;

  /// The screen position where toasts are anchored.
  final ToastPosition position;

  /// Whether to enable horizontal swipe-to-dismiss gesture.
  final bool enableDragDismiss;

  OverlayState? _overlayState;
  OverlayEntry? _stackEntry;
  BuildContext? _scopeContext;
  TickerProvider? _vsync;
  int _nextId = 0;
  final List<_ToastEntry> _activeToasts = <_ToastEntry>[];
  final List<_ToastPending> _queue = <_ToastPending>[];

  Duration _resolveDuration() {
    final BuildContext? ctx = (_scopeContext?.mounted ?? false)
        ? _scopeContext
        : _overlayState?.context;
    if (ctx == null || !ctx.mounted) return JustDuration.normal;
    final JustMotionProfile? motion = JustThemeProvider.maybeOf(
      ctx,
      aspect: .animations,
    )?.theme.animations.resolve(ctx);
    final bool disableAnimations =
        motion?.normal == .zero ||
        (MediaQuery.maybeDisableAnimationsOf(ctx) ?? false);
    return disableAnimations ? .zero : (motion?.normal ?? JustDuration.normal);
  }

  /// Creates a [JustToastController].
  JustToastController({
    this.behavior = .stacked,
    this.limit = 3,
    this.position = .bottomCenter,
    this.enableDragDismiss = true,
  });

  @override
  bool get isVisible => _activeToasts.isNotEmpty;

  /// Shows a toast notification.
  void show({
    required String message,
    String? description,
    ToastVariant variant = .info,
    Duration duration = const Duration(seconds: 3),
    JustToastStyle? style,
    AnimationController? animationController,
    JustOverlayAnimationBuilder? animationBuilder,
    Widget? icon,
    Widget? action,
    VoidCallback? onDismissed,
    int? limit,
  }) {
    assert(
      _overlayState != null,
      'JustToastController must be attached to a JustToastScope before calling show()',
    );
    assert(
      _vsync != null,
      'JustToastController must have a valid TickerProvider from JustToastScope',
    );

    final _ToastPending pending = _ToastPending(
      message: message,
      description: description,
      variant: variant,
      duration: duration,
      style: style,
      icon: icon,
      action: action,
      onDismissed: onDismissed,
      animationController: animationController,
      animationBuilder: animationBuilder,
    );

    final int? effectiveLimit = limit ?? this.limit;

    if (behavior == .queue) {
      if (_activeToasts.isNotEmpty) {
        if (effectiveLimit != null && _queue.length >= effectiveLimit) {
          if (_queue.isNotEmpty) {
            // Drops oldest queued toast when the queue cap is reached
            _queue.removeAt(0);
          }
        }
        if (effectiveLimit == null || effectiveLimit > 0) {
          _queue.add(pending);
        }
      } else {
        _showToast(pending);
      }
    } else {
      if (effectiveLimit != null) {
        // 1. Get non-dismissing active toasts
        final List<_ToastEntry> activeVisible = _activeToasts
            .where((_ToastEntry t) => !t._dismissRequested)
            .toList();

        // 2. If active visible toasts reach limit, dismiss the oldest active one
        if (activeVisible.length >= effectiveLimit) {
          _dismissToast(activeVisible.first);
        }

        // 3. Immediately clean up any toasts that are already reversing/dismissing
        // if total entries exceed effectiveLimit to prevent overlay accumulation during rapid click spam
        while (_activeToasts.length >= effectiveLimit &&
            _activeToasts.any((_ToastEntry t) => t._dismissRequested)) {
          final _ToastEntry oldestDismissing = _activeToasts.firstWhere(
            (_ToastEntry t) => t._dismissRequested,
          );
          _cleanupToastEntry(oldestDismissing);
        }
      }
      _showToast(pending);
    }
  }

  void _ensureStackEntry() {
    if (_stackEntry != null) return;
    final OverlayEntry stackEntry = OverlayEntry(
      builder: (BuildContext context) => _buildToastStack(context),
    );
    _stackEntry = stackEntry;
    _overlayState!.insert(stackEntry);
  }

  void _removeStackEntryIfEmpty() {
    if (_activeToasts.isNotEmpty) return;
    final OverlayEntry? entry = _stackEntry;
    _stackEntry = null;
    if (entry == null) return;
    if (entry.mounted) {
      entry.remove();
    }
    entry.dispose();
  }

  Widget _buildToastStack(BuildContext context) {
    if (_activeToasts.isEmpty) return const SizedBox.shrink();
    final JustSpacingScheme spacing = context.justSpacing;
    final double margin = spacing.lg;
    final bool isTop =
        position == .topLeft || position == .topCenter || position == .topRight;
    final CrossAxisAlignment crossAxisAlignment = switch (position) {
      .topLeft || .bottomLeft => .start,
      .topRight || .bottomRight => .end,
      .topCenter || .bottomCenter => .center,
    };
    final List<_ToastEntry> ordered = isTop
        ? _activeToasts.reversed.toList()
        : _activeToasts;

    return PositionedDirectional(
      start: margin,
      end: margin,
      top: isTop ? margin : null,
      bottom: isTop ? null : margin,
      child: Column(
        mainAxisSize: .min,
        crossAxisAlignment: crossAxisAlignment,
        spacing: spacing.sm,
        children: <Widget>[
          for (final _ToastEntry entry in ordered)
            KeyedSubtree(
              key: ValueKey<String>(entry.id),
              child: _buildToastItem(context, entry, isTop),
            ),
        ],
      ),
    );
  }

  Widget _buildToastItem(BuildContext context, _ToastEntry entry, bool isTop) {
    Widget toastCard = RepaintBoundary(
      child: _JustToastWidget(
        entry: entry,
        enableDrag: enableDragDismiss,
        onDismiss: () => _dismissToast(entry),
      ),
    );

    if (entry.animationBuilder != null) {
      toastCard = entry.animationBuilder!(
        context,
        entry.animationController,
        toastCard,
      );
    }

    return _ToastTransitionWrapper(
      isTop: isTop,
      animation: entry.animationController,
      child: toastCard,
    );
  }

  void _showToast(_ToastPending pending) {
    final bool isLocalController = pending.animationController == null;
    final AnimationController animController =
        pending.animationController ??
        AnimationController(vsync: _vsync!, duration: _resolveDuration());

    late final _ToastEntry entry;
    entry = _ToastEntry(
      id: 'toast_${_nextId++}',
      message: pending.message,
      description: pending.description,
      variant: pending.variant,
      duration: pending.duration,
      style: pending.style,
      icon: pending.icon,
      action: pending.action,
      onDismissed: pending.onDismissed,
      animationController: animController,
      animationBuilder: pending.animationBuilder,
      isLocalController: isLocalController,
      onExpired: () => _dismissToast(entry),
    );

    _activeToasts.add(entry);
    _ensureStackEntry();
    entry.startTimer();

    animController.forward();
    _updatePositions();
  }

  void _dismissToast(_ToastEntry entry) {
    if (!_activeToasts.contains(entry) || entry._dismissRequested) return;
    entry._dismissRequested = true;

    entry.cancelTimer();
    entry.animationController.reverse().then((_) {
      if (!_activeToasts.contains(entry)) return;
      _cleanupToastEntry(entry);

      if (behavior == .queue && _queue.isNotEmpty) {
        _showToast(_queue.removeAt(0));
      }
    });
  }

  /// Synchronously removes [entry] and (unless its animation controller is
  /// external or shared with another queued/active entry) disposes the
  /// controller, then fires [entry.onDismissed] and updates the stack overlay.
  ///
  /// Guarded by [List.remove] returning `false` for an entry no longer in
  /// [_activeToasts], so repeated or racing calls are safe.
  void _cleanupToastEntry(_ToastEntry entry) {
    entry.cancelTimer();
    if (!_activeToasts.remove(entry)) return;

    _disposeControllerIfUnused(entry);
    _removeStackEntryIfEmpty();
    entry.onDismissed?.call();
    _updatePositions();
  }

  void _disposeControllerIfUnused(_ToastEntry entry) {
    if (!entry.isLocalController) return;
    final bool isShared =
        _queue.any(
          (_ToastPending q) =>
              q.animationController == entry.animationController,
        ) ||
        _activeToasts.any(
          (_ToastEntry t) =>
              t != entry && t.animationController == entry.animationController,
        );
    if (!isShared) {
      entry.animationController.dispose();
    }
  }

  void _updatePositions() {
    if (_activeToasts.isEmpty || _stackEntry == null) return;
    if (SchedulerBinding.instance.schedulerPhase != SchedulerPhase.idle) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        _updatePositions();
      });
      return;
    }
    final OverlayEntry? entry = _stackEntry;
    if (entry != null && entry.mounted) {
      entry.markNeedsBuild();
    }
  }

  @override
  void dismiss() {
    final List<_ToastEntry> targets = List<_ToastEntry>.from(_activeToasts);
    for (final _ToastEntry toast in targets) {
      _dismissToast(toast);
    }
  }

  /// Immediately tears down every active toast without waiting for the exit
  /// animation to finish.
  ///
  /// Called when the hosting [JustToastScope] is disposed or when [dispose] is
  /// called, ensuring overlay entries and locally-owned animation controllers
  /// are released synchronously. Pending queued toasts are left untouched so
  /// they can be shown if this controller is re-attached to a new scope.
  void forceDismissAll() {
    final List<_ToastEntry> targets = List<_ToastEntry>.from(_activeToasts);
    _activeToasts.clear();
    _removeStackEntryIfEmpty();
    for (final _ToastEntry entry in targets) {
      entry.cancelTimer();
      _disposeControllerIfUnused(entry);
      entry.onDismissed?.call();
    }
  }

  @override
  void dispose() {
    forceDismissAll();
    _queue.clear();
  }
}

/// Handles slide/fade entrance and exit for a toast entry inside the stack.
class const _ToastTransitionWrapper({
  required final bool isTop,
  required final Animation<double> animation,
  required final Widget child,
}) extends StatefulWidget {
  @override
  State<_ToastTransitionWrapper> createState() =>
      _ToastTransitionWrapperState();
}

class _ToastTransitionWrapperState extends State<_ToastTransitionWrapper> {
  CurvedAnimation? _curvedAnimation;
  late Animation<Offset> _slideAnimation;
  Curve? _lastEnter;
  Curve? _lastExit;
  bool? _lastIsTop;
  Animation<double>? _lastParent;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _syncAnimation(context.justMotion);
  }

  @override
  void didUpdateWidget(covariant _ToastTransitionWrapper oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.animation != oldWidget.animation ||
        widget.isTop != oldWidget.isTop) {
      _syncAnimation(context.justMotion);
    }
  }

  void _syncAnimation(JustMotionProfile motion) {
    if (_curvedAnimation != null &&
        _lastParent == widget.animation &&
        _lastEnter == motion.enter &&
        _lastExit == motion.exit &&
        _lastIsTop == widget.isTop) {
      return;
    }
    _curvedAnimation?.dispose();
    _lastParent = widget.animation;
    _lastEnter = motion.enter;
    _lastExit = motion.exit;
    _lastIsTop = widget.isTop;
    final CurvedAnimation curved = CurvedAnimation(
      parent: widget.animation,
      curve: motion.enter,
      reverseCurve: motion.exit,
    );
    _curvedAnimation = curved;
    final Tween<Offset> slideTween = widget.isTop
        ? Tween<Offset>(begin: const Offset(0, -1), end: .zero)
        : Tween<Offset>(begin: const Offset(0, 1), end: .zero);
    _slideAnimation = curved.drive(slideTween);
  }

  @override
  void dispose() {
    _curvedAnimation?.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final CurvedAnimation curved = _curvedAnimation!;
    return FadeTransition(
      opacity: curved,
      child: SlideTransition(position: _slideAnimation, child: widget.child),
    );
  }
}

/// Visual card wrapper for a toast, supporting swipe-to-dismiss and timer pause.
class const _JustToastWidget({
  required final _ToastEntry entry,
  required final bool enableDrag,
  required final VoidCallback onDismiss,
}) extends StatefulWidget {
  @override
  State<_JustToastWidget> createState() => _JustToastWidgetState();
}

class _JustToastWidgetState extends State<_JustToastWidget>
    with SingleTickerProviderStateMixin {
  double _dragX = 0.0;
  late AnimationController _swipeBackController;
  CurvedAnimation? _swipeBackCurved;
  late Animation<double> _swipeBackAnimation;

  @override
  void initState() {
    super.initState();
    _swipeBackController = AnimationController(
      vsync: this,
      duration: JustDuration.fast,
    );
    _swipeBackAnimation = Tween<double>(
      begin: 0.0,
      end: 0.0,
    ).animate(_swipeBackController);
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final JustMotionProfile? motion = JustThemeProvider.maybeOf(
      context,
      aspect: .animations,
    )?.theme.animations.resolve(context);
    final bool disableAnimations =
        motion?.fast == .zero ||
        (MediaQuery.maybeDisableAnimationsOf(context) ?? false);
    _swipeBackController.duration = disableAnimations
        ? .zero
        : (motion?.fast ?? JustDuration.fast);
  }

  @override
  void dispose() {
    _swipeBackCurved?.dispose();
    _swipeBackController.dispose();
    super.dispose();
  }

  void _onHorizontalDragUpdate(DragUpdateDetails details) {
    if (!widget.enableDrag) return;
    setState(() {
      _dragX += details.delta.dx;
    });
  }

  void _animateSwipeBack() {
    _swipeBackCurved?.dispose();
    final CurvedAnimation curved = CurvedAnimation(
      parent: _swipeBackController,
      curve: JustCurves.default_,
    );
    _swipeBackCurved = curved;
    _swipeBackAnimation = Tween<double>(
      begin: _dragX,
      end: 0.0,
    ).animate(curved);
    _dragX = 0.0;
    _swipeBackController.forward(from: 0.0);
  }

  void _onHorizontalDragEnd(DragEndDetails details) {
    if (!widget.enableDrag) return;
    if (_dragX.abs() > 100.0) {
      widget.onDismiss();
    } else {
      _animateSwipeBack();
    }
  }

  void _onHorizontalDragCancel() {
    if (!widget.enableDrag || _dragX == 0.0) return;
    _animateSwipeBack();
  }

  @override
  Widget build(BuildContext context) {
    return Focus(
      canRequestFocus: false,
      skipTraversal: true,
      onFocusChange: (bool hasFocus) => widget.entry.setFocused(hasFocus),
      child: MouseRegion(
        onEnter: (_) => widget.entry.setHovered(true),
        onExit: (_) => widget.entry.setHovered(false),
        child: AnimatedBuilder(
          animation: _swipeBackController,
          builder: (BuildContext context, Widget? child) {
            final double currentX = _swipeBackController.isAnimating
                ? _swipeBackAnimation.value
                : _dragX;
            final double opacity = (1.0 - (currentX.abs() / 300.0)).clamp(
              0.0,
              1.0,
            );
            return Transform.translate(
              offset: Offset(currentX, 0.0),
              child: Opacity(
                opacity: opacity,
                child: GestureDetector(
                  onHorizontalDragUpdate: _onHorizontalDragUpdate,
                  onHorizontalDragEnd: _onHorizontalDragEnd,
                  onHorizontalDragCancel: _onHorizontalDragCancel,
                  child: child,
                ),
              ),
            );
          },
          child: _buildCard(context),
        ),
      ),
    );
  }

  Widget _buildCard(BuildContext context) {
    return JustToastSurface(
      message: widget.entry.message,
      description: widget.entry.description,
      variant: widget.entry.variant,
      style: widget.entry.style,
      icon: widget.entry.icon,
      action: widget.entry.action,
      onDismiss: widget.onDismiss,
      showCloseButton: true,
      liveRegion: true,
    );
  }
}

class const _ToastCloseButton({
  required final Color iconColor,
  final VoidCallback? onDismiss,
}) extends StatefulWidget {
  @override
  State<_ToastCloseButton> createState() => _ToastCloseButtonState();
}

class _ToastCloseButtonState extends State<_ToastCloseButton> {
  static const Map<ShortcutActivator, Intent> _shortcuts =
      <ShortcutActivator, Intent>{
        SingleActivator(LogicalKeyboardKey.enter): ActivateIntent(),
        SingleActivator(LogicalKeyboardKey.space): ActivateIntent(),
      };

  bool _focused = false;

  void _handleFocusHighlight(bool show) {
    if (_focused != show) {
      setState(() => _focused = show);
    }
  }

  @override
  Widget build(BuildContext context) {
    final bool enabled = widget.onDismiss != null;
    final BorderRadius radius = context.justPresetTokens.resolveBorderRadius(
      context.justRadius,
    );
    return Semantics(
      container: true,
      button: true,
      enabled: enabled,
      label: 'Dismiss',
      child: FocusableActionDetector(
        enabled: enabled,
        mouseCursor: enabled ? SystemMouseCursors.click : MouseCursor.defer,
        shortcuts: _shortcuts,
        actions: <Type, Action<Intent>>{
          ActivateIntent: CallbackAction<ActivateIntent>(
            onInvoke: (ActivateIntent _) {
              widget.onDismiss?.call();
              return null;
            },
          ),
        },
        onShowFocusHighlight: _handleFocusHighlight,
        child: GestureDetector(
          behavior: .opaque,
          onTap: widget.onDismiss,
          child: FocusIndicator(
            isFocused: _focused,
            borderRadius: radius,
            child: ConstrainedBox(
              constraints: const BoxConstraints(
                minWidth: 24.0,
                minHeight: 24.0,
              ),
              child: Icon(Icons.close, color: widget.iconColor, size: 16.0),
            ),
          ),
        ),
      ),
    );
  }
}

class _ToastVisuals {
  final Color bgColor;
  final Color borderColor;
  final double borderWidth;
  final BorderRadius borderRadius;
  final EdgeInsets padding;
  final TextStyle textStyle;
  final TextStyle descriptionTextStyle;
  final double minWidth;
  final double maxWidth;
  final List<BoxShadow> shadows;

  const _ToastVisuals({
    required this.bgColor,
    required this.borderColor,
    required this.borderWidth,
    required this.borderRadius,
    required this.padding,
    required this.textStyle,
    required this.descriptionTextStyle,
    required this.minWidth,
    required this.maxWidth,
    required this.shadows,
  });
}

/// Standalone visual card surface for a toast notification.
class const JustToastSurface({
  super.key,

  /// Primary message text displayed in the toast.
  required final String message,

  /// Optional secondary description text displayed below [message].
  final String? description,

  /// Semantic variant controlling default icon, tint, and theme lookup.
  final ToastVariant variant = .info,

  /// Per-instance style overrides.
  final JustToastStyle? style,

  /// Custom text style applied to [description].
  final TextStyle? descriptionTextStyle,

  /// Optional leading icon widget. Defaults to a variant-appropriate icon.
  final Widget? icon,

  /// Optional trailing action widget replacing the default close button.
  final Widget? action,

  /// Callback invoked when the default close button is tapped.
  final VoidCallback? onDismiss,

  /// Whether to display the default close button when [action] is null.
  final bool showCloseButton = true,

  /// Whether to announce toast updates as a screen-reader live region.
  final bool liveRegion = false,
}) extends StatelessWidget {
  JustToastStyle? _variantStyle(JustToastTheme? globalTheme) {
    return switch (variant) {
      .info => globalTheme?.infoStyle,
      .success => globalTheme?.successStyle,
      .warning => globalTheme?.warningStyle,
      .error => globalTheme?.errorStyle,
    };
  }

  ({Color fill, Color title, IconData icon}) _variantRoles(
    JustColorScheme colors,
  ) => switch (variant) {
    .success => (
      fill: colors.successTint,
      title: colors.success,
      icon: Icons.check_circle_outline,
    ),
    .warning => (
      fill: colors.warningTint,
      title: colors.warning,
      icon: Icons.warning_amber_outlined,
    ),
    .error => (
      fill: colors.errorTint,
      title: colors.error,
      icon: Icons.cancel_outlined,
    ),
    .info => (
      fill: colors.raised,
      title: colors.textPrimary,
      icon: Icons.info_outline,
    ),
  };

  _ToastVisuals _resolveVisuals(
    BuildContext context,
    JustColorScheme colors,
    ({Color fill, Color title, IconData icon}) roles,
  ) {
    final JustSpacingScheme spacing = context.justSpacing;
    final JustRadiusScheme radius = context.justRadius;
    final JustTypographyScheme typography = context.justTypo;
    final JustShadowScheme shadows = context.justShadows;
    final JustPresetTokens presetTokens = context.justPresetTokens;
    final JustToastStyle? themeStyle = _variantStyle(
      context.justThemeExtension<JustToastTheme>(),
    );
    final double maxWidth = style?.maxWidth ?? themeStyle?.maxWidth ?? 360.0;
    final double rawMin = style?.minWidth ?? themeStyle?.minWidth ?? 280.0;
    final Color fg =
        style?.foregroundColor ?? themeStyle?.foregroundColor ?? roles.title;
    return _ToastVisuals(
      bgColor:
          style?.backgroundColor ?? themeStyle?.backgroundColor ?? roles.fill,
      borderColor:
          style?.borderColor ??
          themeStyle?.borderColor ??
          presetTokens.resolveContainerBorderColor(colors),
      borderWidth:
          style?.borderWidth ??
          themeStyle?.borderWidth ??
          presetTokens.containerBorderWidth,
      borderRadius:
          style?.borderRadius ??
          themeStyle?.borderRadius ??
          presetTokens.resolveBorderRadius(radius),
      padding:
          style?.padding ??
          themeStyle?.padding ??
          .symmetric(horizontal: spacing.md, vertical: spacing.sm),
      textStyle:
          style?.textStyle ??
          themeStyle?.textStyle ??
          typography.bodySm.copyWith(color: fg, fontWeight: .w600),
      descriptionTextStyle:
          descriptionTextStyle ??
          typography.bodySm.copyWith(color: colors.textPrimary),
      minWidth: rawMin > maxWidth ? maxWidth : rawMin,
      maxWidth: maxWidth,
      shadows:
          style?.shadows ??
          themeStyle?.shadows ??
          presetTokens.resolveShadow(shadows, .md, isPressed: false),
    );
  }

  Widget _buildBody(TextStyle textStyle, TextStyle descStyle) {
    if (description == null) {
      return Text(message, style: textStyle);
    }
    return Column(
      mainAxisSize: .min,
      crossAxisAlignment: .start,
      children: <Widget>[
        Text(message, style: textStyle),
        const SizedBox(height: 2),
        Text(description!, style: descStyle),
      ],
    );
  }

  @override
  Widget build(BuildContext context) {
    final JustColorScheme colors = context.justColors;
    final JustSpacingScheme spacing = context.justSpacing;
    final ({Color fill, Color title, IconData icon}) roles = _variantRoles(
      colors,
    );
    final _ToastVisuals visuals = _resolveVisuals(context, colors, roles);
    final Widget resolvedIcon =
        icon ?? Icon(roles.icon, color: roles.title, size: 20.0);

    final Widget card = Container(
      constraints: BoxConstraints(
        minWidth: visuals.minWidth,
        maxWidth: visuals.maxWidth,
        minHeight: 48.0,
      ),
      decoration: BoxDecoration(
        color: visuals.bgColor,
        borderRadius: visuals.borderRadius,
        border: visuals.borderWidth > 0
            ? .fromBorderSide(
                BorderSide(
                  color: visuals.borderColor,
                  width: visuals.borderWidth,
                ),
              )
            : null,
        boxShadow: visuals.shadows,
      ),
      padding: visuals.padding,
      child: Row(
        mainAxisSize: .min,
        crossAxisAlignment: description != null ? .start : .center,
        children: <Widget>[
          resolvedIcon,
          SizedBox(width: spacing.sm),
          Expanded(
            child: _buildBody(visuals.textStyle, visuals.descriptionTextStyle),
          ),
          if (action != null) ...<Widget>[
            SizedBox(width: spacing.sm),
            action!,
          ] else if (showCloseButton) ...<Widget>[
            SizedBox(width: spacing.sm),
            _ToastCloseButton(
              iconColor: colors.textSecondary,
              onDismiss: onDismiss,
            ),
          ],
        ],
      ),
    );

    if (!liveRegion) return card;
    return Semantics(liveRegion: true, child: card);
  }
}

/// Scope widget that binds a [JustToastController] and handles the Flutter context/ticker binding.
class const JustToastScope({
  super.key,

  /// If omitted, a default controller using [limit], [position], [behavior], and [enableDragDismiss] is automatically created.
  final JustToastController? controller,

  /// The maximum number of active/queued toasts. Defaults to 3.
  final int? limit = 3,

  /// The screen position where toasts are anchored. Defaults to [ToastPosition.bottomCenter].
  final ToastPosition position = .bottomCenter,

  /// The behavior mode (stacked or queue) for multiple toasts. Defaults to [ToastBehavior.stacked].
  final ToastBehavior behavior = .stacked,

  /// Whether to enable horizontal swipe-to-dismiss gesture. Defaults to true.
  final bool enableDragDismiss = true,

  /// The child subtree.
  required final Widget child,
}) extends StatefulWidget {
  /// Retrieves the nearest [JustToastController] from the ancestor scope.
  static JustToastController of(BuildContext context) {
    final _JustToastScopeInherited? scope = context
        .dependOnInheritedWidgetOfExactType<_JustToastScopeInherited>();
    assert(scope != null, 'No JustToastScope found in context');
    return scope!.controller;
  }

  @override
  State<JustToastScope> createState() => _JustToastScopeState();
}

class _JustToastScopeState extends State<JustToastScope>
    with TickerProviderStateMixin {
  JustToastController? _internalController;

  JustToastController get _effectiveController =>
      widget.controller ?? _internalController!;

  @override
  void initState() {
    super.initState();
    _initController();
  }

  void _initController() {
    if (widget.controller == null) {
      _internalController = JustToastController(
        limit: widget.limit,
        position: widget.position,
        behavior: widget.behavior,
        enableDragDismiss: widget.enableDragDismiss,
      );
    } else {
      _internalController = null;
    }
    _effectiveController._vsync = this;
  }

  @override
  void didUpdateWidget(covariant JustToastScope oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.controller != oldWidget.controller) {
      final JustToastController? oldInternal = _internalController;
      final JustToastController? oldCtrl = oldWidget.controller ?? oldInternal;
      oldCtrl?.forceDismissAll();
      oldCtrl?._vsync = null;
      oldCtrl?._overlayState = null;
      oldCtrl?._scopeContext = null;
      oldInternal?.dispose();

      _initController();
    }
    _effectiveController._vsync = this;
    _effectiveController._overlayState = Overlay.maybeOf(context);
    _effectiveController._scopeContext = context;
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final OverlayState? newOverlay = Overlay.maybeOf(context);
    if (_effectiveController._overlayState != null &&
        _effectiveController._overlayState != newOverlay) {
      _effectiveController.forceDismissAll();
    }
    _effectiveController._overlayState = newOverlay;
    _effectiveController._scopeContext = context;
  }

  @override
  void dispose() {
    final JustToastController? internal = _internalController;
    _effectiveController.forceDismissAll();
    _effectiveController._vsync = null;
    _effectiveController._overlayState = null;
    _effectiveController._scopeContext = null;
    internal?.dispose();
    _internalController = null;
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return _JustToastScopeInherited(
      controller: _effectiveController,
      child: widget.child,
    );
  }
}

class const _JustToastScopeInherited({
  required super.child,
  required final JustToastController controller,
}) extends InheritedWidget {
  @override
  bool updateShouldNotify(_JustToastScopeInherited oldWidget) {
    return controller != oldWidget.controller;
  }
}

/// Context extensions to easily access toast functionality.
extension JustToastContextExtension on BuildContext {
  /// Retrieves the nearest [JustToastController] for showing toast notifications.
  JustToastController get justToast => JustToastScope.of(this);
}
