import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';
import 'package:just_ui_core/src/theme/preset_tokens.dart';
import 'package:just_ui_core/src/theme/theme_data.dart';
import 'package:just_ui_tokens/just_ui_tokens.dart'
    show JustColorScheme, JustMotionProfile;

import '../../overlay/just_overlay_controller.dart';
import '../../theme/theme_data_material.dart';
import '../../theme/theme_provider.dart';
import 'just_sheet_style.dart';
import 'just_sheet_theme.dart';
import 'just_sheet_variants.dart';

/// Represents an active sheet instance.
class _SheetInstance<T> {
  final String id;
  final Completer<T?> completer;
  final OverlayEntry barrierEntry;
  final OverlayEntry contentEntry;
  final AnimationController animationController;
  final bool isLocalController;

  /// Set as soon as a dismissal has been requested for this instance, so a
  /// second dismiss request for the same instance (e.g. a held-down Escape
  /// key delivering repeated key events, or a drag-to-dismiss racing the
  /// Escape handler) is a no-op instead of starting a second reverse
  /// animation.
  bool _dismissRequested = false;

  _SheetInstance({
    required this.id,
    required this.completer,
    required this.barrierEntry,
    required this.contentEntry,
    required this.animationController,
    required this.isLocalController,
  });
}

/// Imperative controller for managing slide-in sheets.
class JustSheetController extends JustOverlayController {
  OverlayState? _overlayState;
  BuildContext? _scopeContext;
  TickerProvider? _vsync;
  final List<_SheetInstance<dynamic>> _activeSheets =
      <_SheetInstance<dynamic>>[];

  Duration _resolveDuration() {
    const Duration fallback = Duration(milliseconds: 300);
    final BuildContext? ctx = (_scopeContext?.mounted ?? false)
        ? _scopeContext
        : _overlayState?.context;
    if (ctx == null || !ctx.mounted) return fallback;
    final JustMotionProfile? motion = JustThemeProvider.maybeOf(
      ctx,
      aspect: .animations,
    )?.theme.animations.resolve(ctx);
    final bool disableAnimations =
        motion?.normal == .zero ||
        (MediaQuery.maybeDisableAnimationsOf(ctx) ?? false);
    return disableAnimations ? .zero : (motion?.normal ?? fallback);
  }

  @override
  bool get isVisible => _activeSheets.isNotEmpty;

  /// Shows a slide-in sheet and returns a [Future] that completes with the value
  /// passed when the sheet is dismissed or confirmed.
  Future<T?> show<T>({
    required Widget content,
    SheetDirection direction = .bottom,
    bool barrierDismissable = true,
    Color? barrierColor,
    double? size,
    double? maxSize,
    bool draggable = false,
    JustSheetStyle? style,
    AnimationController? animationController,
    JustOverlayAnimationBuilder? animationBuilder,
  }) {
    assert(
      _overlayState != null,
      'JustSheetController must be attached to a JustSheetScope before calling show()',
    );
    assert(
      _vsync != null,
      'JustSheetController must have a valid TickerProvider from JustSheetScope',
    );

    final Completer<T?> completer = Completer<T?>();
    final String id = DateTime.now().microsecondsSinceEpoch.toString();

    final bool isLocalController = animationController == null;
    final AnimationController animController =
        animationController ??
        AnimationController(vsync: _vsync!, duration: _resolveDuration());

    late final _SheetInstance<T> instance;

    // 1. Barrier Entry
    final OverlayEntry barrierEntry = OverlayEntry(
      builder: (BuildContext context) {
        final JustColorScheme colors = context.justColors;
        final Color resolvedBarrierColor =
            style?.barrierColor ?? barrierColor ?? colors.scrim;

        return FadeTransition(
          opacity: animController,
          child: BlockSemantics(
            child: ModalBarrier(
              color: resolvedBarrierColor,
              dismissible: barrierDismissable,
              semanticsLabel: 'Dismiss',
              barrierSemanticsDismissible: barrierDismissable,
              onDismiss: barrierDismissable
                  ? () => _dismissSheet(instance, null)
                  : null,
            ),
          ),
        );
      },
    );

    final FocusNode? previousFocus = FocusManager.instance.primaryFocus;

    // 2. Content Entry
    final OverlayEntry contentEntry = OverlayEntry(
      builder: (BuildContext context) {
        return _JustSheetWidget(
          instance: instance,
          content: content,
          direction: direction,
          size: size,
          maxSize: maxSize,
          draggable: draggable,
          style: style,
          animationBuilder: animationBuilder,
          previousFocus: previousFocus,
          onDismiss: (dynamic val) => _dismissSheet(instance, val),
        );
      },
    );

    instance = _SheetInstance<T>(
      id: id,
      completer: completer,
      barrierEntry: barrierEntry,
      contentEntry: contentEntry,
      animationController: animController,
      isLocalController: isLocalController,
    );

    _activeSheets.add(instance);
    _overlayState!.insert(barrierEntry);
    _overlayState!.insert(contentEntry);

    animController.forward();

    return completer.future;
  }

  void _dismissSheet(_SheetInstance<dynamic> instance, dynamic result) {
    if (!_activeSheets.contains(instance) || instance._dismissRequested) {
      return;
    }
    instance._dismissRequested = true;

    instance.animationController.reverse().then((_) {
      if (!_activeSheets.contains(instance)) return;
      _cleanupSheetInstance(instance, result);
    });
  }

  /// Synchronously removes and disposes [instance]'s overlay entries and
  /// (if locally-owned) its animation controller, then completes its result.
  ///
  /// Guarded by [List.remove] returning `false` for an instance no longer in
  /// [_activeSheets], so this is safe to call more than once for the same
  /// [instance] -- only the first call has any effect. This makes it safe to
  /// race against the animated cleanup scheduled by [_dismissSheet].
  void _cleanupSheetInstance(_SheetInstance<dynamic> instance, dynamic result) {
    if (!_activeSheets.remove(instance)) return;

    instance.barrierEntry.remove();
    instance.barrierEntry.dispose();
    instance.contentEntry.remove();
    instance.contentEntry.dispose();

    if (instance.isLocalController) {
      instance.animationController.dispose();
    }

    if (!instance.completer.isCompleted) {
      instance.completer.complete(result);
    }
  }

  @override
  void dismiss() {
    final List<_SheetInstance<dynamic>> targets =
        List<_SheetInstance<dynamic>>.from(_activeSheets);
    for (final _SheetInstance<dynamic> sheet in targets) {
      _dismissSheet(sheet, null);
    }
  }

  /// Immediately tears down every active sheet without waiting for the exit
  /// animation to finish.
  ///
  /// Called when the hosting [JustSheetScope] is being disposed -- its
  /// [TickerProvider]/[OverlayState] are about to become unavailable, so any
  /// sheet still open must have its [OverlayEntry]s and locally-owned
  /// [AnimationController] released synchronously. Without this, entries
  /// inserted into an ancestor [Overlay] that outlives the scope (e.g. the
  /// app/root [Navigator]'s overlay) would stay inserted indefinitely,
  /// continuing to render stale content after the scope is gone.
  void forceDismissAll() {
    final List<_SheetInstance<dynamic>> targets =
        List<_SheetInstance<dynamic>>.from(_activeSheets);
    for (final _SheetInstance<dynamic> instance in targets) {
      _cleanupSheetInstance(instance, null);
    }
  }

  @override
  void dispose() {
    forceDismissAll();
  }
}

class const _ResolvedSheetStyle({
  required final Color backgroundColor,
  required final EdgeInsets padding,
  required final Color handleColor,
  required final List<BoxShadow> shadows,
  required final BorderRadius borderRadius,
  required final BoxBorder? border,
});

BoxBorder? _resolveSheetBorder(
  JustColorScheme colors,
  JustPresetTokens presetTokens,
  JustSheetStyle? style,
  JustSheetStyle? themeStyle,
) {
  final Color borderColor =
      style?.borderColor ??
      themeStyle?.borderColor ??
      presetTokens.resolveContainerBorderColor(colors);
  final double borderWidth =
      style?.borderWidth ??
      themeStyle?.borderWidth ??
      presetTokens.containerBorderWidth;
  return borderWidth > 0.0
      ? .fromBorderSide(BorderSide(color: borderColor, width: borderWidth))
      : null;
}

_ResolvedSheetStyle _resolveSheetStyle(
  BuildContext context,
  SheetDirection direction,
  JustSheetStyle? style,
) {
  final JustColorScheme colors = context.justColors;
  final JustSpacingScheme spacing = context.justSpacing;
  final JustRadiusScheme radius = context.justRadius;
  final JustShadowScheme shadows = context.justShadows;
  final JustPresetTokens presetTokens = context.justPresetTokens;
  final JustSheetTheme? globalTheme = context
      .justThemeExtension<JustSheetTheme>();

  final JustSheetStyle? directionThemeStyle = switch (direction) {
    .bottom => globalTheme?.bottomStyle,
    .top => globalTheme?.topStyle,
    .left => globalTheme?.leftStyle,
    .right => globalTheme?.rightStyle,
  };

  final BorderRadius defaultRadius = switch (direction) {
    .bottom => .vertical(top: radius.lg),
    .top => .vertical(bottom: radius.lg),
    .left => .horizontal(right: radius.lg),
    .right => .horizontal(left: radius.lg),
  };

  return _ResolvedSheetStyle(
    backgroundColor:
        style?.backgroundColor ??
        directionThemeStyle?.backgroundColor ??
        colors.raised,
    padding: style?.padding ?? directionThemeStyle?.padding ?? .all(spacing.lg),
    handleColor:
        style?.handleColor ??
        directionThemeStyle?.handleColor ??
        colors.borderControl,
    shadows:
        style?.shadows ??
        directionThemeStyle?.shadows ??
        presetTokens.resolveShadow(shadows, .lg, isPressed: false),
    borderRadius:
        style?.borderRadius ??
        directionThemeStyle?.borderRadius ??
        defaultRadius,
    border: _resolveSheetBorder(
      colors,
      presetTokens,
      style,
      directionThemeStyle,
    ),
  );
}

Alignment _sheetAlignment(SheetDirection direction) => switch (direction) {
  .bottom => .bottomCenter,
  .top => .topCenter,
  .left => .centerLeft,
  .right => .centerRight,
};

Offset _sheetSlideBeginOffset(SheetDirection direction) => switch (direction) {
  .bottom => const Offset(0, 1.0),
  .top => const Offset(0, -1.0),
  .left => const Offset(-1.0, 0),
  .right => const Offset(1.0, 0),
};

/// Inline sheet surface container with JustUI card styling and preset tokens.
///
/// Renders the sheet card chrome (background, directional corner rounding,
/// border, shadow, padding, optional drag grabber handle, and inherited
/// text/icon themes) without an overlay barrier, drag gesture detector, focus
/// trap, or [JustSheetScope] dependency.
class const JustSheetSurface({
  super.key,

  /// The content rendered inside the sheet surface.
  required final Widget child,

  /// Edge direction controlling corner rounding and axis sizing.
  final SheetDirection direction = .bottom,

  /// Whether to show the drag grabber bar on vertical sheets.
  final bool showHandle = false,

  /// Optional fractional viewport size along the sheet's primary axis (0.0 to 1.0).
  final double? size,

  /// Optional maximum fractional viewport size along the sheet's primary axis.
  final double? maxSize,

  /// Extra bottom spacing reserved inside bottom sheets (e.g. keyboard inset).
  final double? bottomInset,

  /// Per-instance style overrides.
  final JustSheetStyle? style,

  /// Whether to wrap the inner content in [SafeArea] for the sheet's edge.
  final bool useSafeArea = false,
}) extends StatelessWidget {
  (double?, double?, BoxConstraints?) _resolveDimensions(
    BuildContext context,
    BoxConstraints constraints,
    bool isVertical,
  ) {
    double? width;
    double? height;
    BoxConstraints? boxConstraints;
    if (size != null || maxSize != null) {
      final Size screenSize = MediaQuery.sizeOf(context);
      final double axisViewport = isVertical
          ? screenSize.height
          : screenSize.width;
      final double? maxExtent = maxSize != null && maxSize!.isFinite
          ? (axisViewport * maxSize!).clamp(0.0, .infinity)
          : null;
      if (size != null) {
        double extent = axisViewport * size!;
        if (maxExtent != null) {
          extent = extent.clamp(0.0, maxExtent);
        }
        if (isVertical) {
          height = extent;
        } else {
          width = extent;
        }
      } else if (maxExtent != null) {
        boxConstraints = isVertical
            ? BoxConstraints(maxHeight: maxExtent)
            : BoxConstraints(maxWidth: maxExtent);
      }
    }
    if (isVertical && constraints.hasBoundedWidth) {
      width = .infinity;
    } else if (!isVertical && constraints.hasBoundedHeight) {
      height = .infinity;
    }
    return (width, height, boxConstraints);
  }

  Widget _buildColumn(
    BuildContext context,
    BoxConstraints constraints,
    _ResolvedSheetStyle resolved,
    bool isVertical,
    bool hasMaxConstraint,
    double effectiveBottomInset,
  ) {
    final JustColorScheme colors = context.justColors;
    final JustSpacingScheme spacing = context.justSpacing;
    final JustRadiusScheme radius = context.justRadius;
    final JustTypographyScheme typography = context.justTypo;
    final bool expandChild =
        size != null && (isVertical || constraints.hasBoundedHeight);
    final bool hasBoundedMainAxis =
        isVertical && (constraints.hasBoundedHeight || hasMaxConstraint);

    final Widget styledChild = DefaultTextStyle(
      style: typography.bodyMd.copyWith(color: colors.textPrimary),
      child: IconTheme.merge(
        data: IconThemeData(color: colors.textPrimary),
        child: child,
      ),
    );

    final Widget bodyChild = expandChild
        ? Expanded(child: styledChild)
        : (hasBoundedMainAxis
              ? Flexible(fit: .loose, child: styledChild)
              : styledChild);

    return Column(
      mainAxisSize: expandChild ? .max : .min,
      crossAxisAlignment:
          (isVertical ? constraints.hasBoundedWidth : size != null)
          ? .stretch
          : .start,
      children: <Widget>[
        if (showHandle && isVertical)
          Center(
            child: Container(
              width: 36.0,
              height: 4.0,
              margin: .only(bottom: spacing.md),
              decoration: BoxDecoration(
                color: resolved.handleColor,
                borderRadius: .all(radius.xs),
              ),
            ),
          ),
        bodyChild,
        if (direction == .bottom && effectiveBottomInset > 0.0)
          SizedBox(height: effectiveBottomInset),
      ],
    );
  }

  Widget _buildSurface(
    BuildContext context,
    BoxConstraints constraints,
    _ResolvedSheetStyle resolved,
  ) {
    final bool isVertical = direction == .bottom || direction == .top;
    final bool hasBottomInset =
        direction == .bottom && (bottomInset ?? 0.0) > 0.0;
    final double effectiveBottomInset = hasBottomInset
        ? math.max(
            bottomInset!,
            useSafeArea ? MediaQuery.paddingOf(context).bottom : 0.0,
          )
        : 0.0;
    final (double? width, double? height, BoxConstraints? boxConstraints) =
        _resolveDimensions(context, constraints, isVertical);
    final Widget column = _buildColumn(
      context,
      constraints,
      resolved,
      isVertical,
      isVertical && boxConstraints != null,
      effectiveBottomInset,
    );

    return Container(
      width: width,
      height: height,
      constraints: boxConstraints,
      decoration: BoxDecoration(
        color: resolved.backgroundColor,
        borderRadius: resolved.borderRadius,
        border: resolved.border,
        boxShadow: resolved.shadows,
      ),
      padding: resolved.padding,
      child: useSafeArea
          ? SafeArea(
              top: direction == .top,
              bottom: direction == .bottom && !hasBottomInset,
              left: direction == .left,
              right: direction == .right,
              child: column,
            )
          : column,
    );
  }

  @override
  Widget build(BuildContext context) {
    final _ResolvedSheetStyle resolved = _resolveSheetStyle(
      context,
      direction,
      style,
    );
    return LayoutBuilder(
      builder: (BuildContext context, BoxConstraints constraints) {
        return _buildSurface(context, constraints, resolved);
      },
    );
  }
}

/// The internal widget for rendering the sheet content with drag-to-dismiss and focus trapping.
class const _JustSheetWidget({
  required final _SheetInstance<dynamic> instance,
  required final Widget content,
  required final SheetDirection direction,
  final double? size,
  final double? maxSize,
  required final bool draggable,
  final JustSheetStyle? style,
  final JustOverlayAnimationBuilder? animationBuilder,
  final FocusNode? previousFocus,
  required final ValueChanged<dynamic> onDismiss,
}) extends StatefulWidget {
  @override
  State<_JustSheetWidget> createState() => _JustSheetWidgetState();
}

class _JustSheetWidgetState extends State<_JustSheetWidget> {
  static const double _dismissVelocityThreshold = 500.0;

  late final FocusScopeNode _scopeNode;
  CurvedAnimation? _curvedAnimation;
  Animation<Offset>? _slideAnimation;
  Curve? _lastEnter;
  Curve? _lastExit;
  SheetDirection? _lastDirection;
  AnimationController? _lastController;
  Size _screenSize = .zero;

  @override
  void initState() {
    super.initState();
    _scopeNode = FocusScopeNode(
      canRequestFocus: true,
      traversalEdgeBehavior: .closedLoop,
    );
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) {
        _scopeNode.requestFocus();
      }
    });
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _screenSize = MediaQuery.sizeOf(context);
    _syncAnimations(context.justMotion);
  }

  @override
  void didUpdateWidget(covariant _JustSheetWidget oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.instance.animationController !=
            oldWidget.instance.animationController ||
        widget.direction != oldWidget.direction) {
      _syncAnimations(context.justMotion);
    }
  }

  void _syncAnimations(JustMotionProfile motion) {
    final AnimationController controller = widget.instance.animationController;
    if (_curvedAnimation != null &&
        _lastController == controller &&
        _lastEnter == motion.enter &&
        _lastExit == motion.exit &&
        _lastDirection == widget.direction) {
      return;
    }
    _curvedAnimation?.dispose();
    _lastController = controller;
    _lastEnter = motion.enter;
    _lastExit = motion.exit;
    _lastDirection = widget.direction;
    final CurvedAnimation curved = CurvedAnimation(
      parent: controller,
      curve: motion.enter,
      reverseCurve: motion.exit,
    );
    _curvedAnimation = curved;
    _slideAnimation = Tween<Offset>(
      begin: _sheetSlideBeginOffset(widget.direction),
      end: .zero,
    ).animate(curved);
  }

  @override
  void dispose() {
    _curvedAnimation?.dispose();
    _scopeNode.dispose();
    final FocusNode? previousFocus = widget.previousFocus;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      final BuildContext? focusContext = previousFocus?.context;
      if (previousFocus != null &&
          focusContext != null &&
          focusContext.mounted &&
          previousFocus.canRequestFocus) {
        previousFocus.requestFocus();
      }
    });
    super.dispose();
  }

  void _onVerticalDragUpdate(DragUpdateDetails details) {
    if (!widget.draggable || _screenSize.height <= 0.0) return;
    final double delta = (details.primaryDelta ?? 0.0) / _screenSize.height;

    // For bottom: dragging down (positive delta) reduces animation value.
    // For top: dragging up (negative delta) reduces animation value.
    if (widget.direction == .bottom) {
      widget.instance.animationController.value =
          (widget.instance.animationController.value - delta).clamp(0.0, 1.0);
    } else if (widget.direction == .top) {
      widget.instance.animationController.value =
          (widget.instance.animationController.value + delta).clamp(0.0, 1.0);
    }
  }

  void _onHorizontalDragUpdate(DragUpdateDetails details) {
    if (!widget.draggable || _screenSize.width <= 0.0) return;
    final double delta = (details.primaryDelta ?? 0.0) / _screenSize.width;

    // For right: dragging right (positive delta) reduces animation value.
    // For left: dragging left (negative delta) reduces animation value.
    if (widget.direction == .right) {
      widget.instance.animationController.value =
          (widget.instance.animationController.value - delta).clamp(0.0, 1.0);
    } else if (widget.direction == .left) {
      widget.instance.animationController.value =
          (widget.instance.animationController.value + delta).clamp(0.0, 1.0);
    }
  }

  void _onDragEnd(DragEndDetails details) {
    if (!widget.draggable) return;
    final double velocity = details.primaryVelocity ?? 0.0;
    final bool flingDismiss = switch (widget.direction) {
      .bottom => velocity > _dismissVelocityThreshold,
      .top => velocity < -_dismissVelocityThreshold,
      .right => velocity > _dismissVelocityThreshold,
      .left => velocity < -_dismissVelocityThreshold,
    };
    if (flingDismiss || widget.instance.animationController.value < 0.5) {
      widget.onDismiss(null);
    } else {
      widget.instance.animationController.forward();
    }
  }

  void _onDragCancel() {
    if (!widget.draggable || widget.instance._dismissRequested) return;
    widget.instance.animationController.forward();
  }

  Widget _buildAnimatedCard(BuildContext context, Widget card) {
    if (widget.animationBuilder != null) {
      return widget.animationBuilder!(
        context,
        widget.instance.animationController,
        card,
      );
    }
    return SlideTransition(position: _slideAnimation!, child: card);
  }

  @override
  Widget build(BuildContext context) {
    final bool isVertical =
        widget.direction == .bottom || widget.direction == .top;
    final double bottomInset = widget.direction == .bottom
        ? MediaQuery.viewInsetsOf(context).bottom
        : 0.0;

    Widget card = JustSheetSurface(
      direction: widget.direction,
      showHandle: widget.draggable,
      size: widget.size,
      maxSize: widget.maxSize,
      bottomInset: bottomInset,
      style: widget.style,
      useSafeArea: true,
      child: widget.content,
    );

    if (widget.draggable) {
      card = GestureDetector(
        onVerticalDragUpdate: isVertical ? _onVerticalDragUpdate : null,
        onVerticalDragEnd: isVertical ? _onDragEnd : null,
        onVerticalDragCancel: isVertical ? _onDragCancel : null,
        onHorizontalDragUpdate: !isVertical ? _onHorizontalDragUpdate : null,
        onHorizontalDragEnd: !isVertical ? _onDragEnd : null,
        onHorizontalDragCancel: !isVertical ? _onDragCancel : null,
        child: card,
      );
    }

    return RepaintBoundary(
      child: FocusScope(
        node: _scopeNode,
        autofocus: true,
        canRequestFocus: true,
        onKeyEvent: (FocusNode node, KeyEvent event) {
          if (event is KeyDownEvent && event.logicalKey == .escape) {
            widget.onDismiss(null);
            return KeyEventResult.handled;
          }
          return KeyEventResult.ignored;
        },
        child: Stack(
          children: <Widget>[
            Align(
              alignment: _sheetAlignment(widget.direction),
              child: Semantics(
                scopesRoute: true,
                namesRoute: true,
                explicitChildNodes: true,
                label: 'Sheet',
                child: _buildAnimatedCard(context, card),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// Scope widget that binds a [JustSheetController] and handles the Flutter context/ticker binding.
class const JustSheetScope({
  super.key,

  /// The controller that manages the sheet overlay.
  required final JustSheetController controller,

  /// The child subtree.
  required final Widget child,
}) extends StatefulWidget {
  /// Retrieves the nearest [JustSheetController] from the ancestor scope.
  static JustSheetController of(BuildContext context) {
    final _JustSheetScopeInherited? scope = context
        .dependOnInheritedWidgetOfExactType<_JustSheetScopeInherited>();
    assert(scope != null, 'No JustSheetScope found in context');
    return scope!.controller;
  }

  /// Retrieves the nearest [JustSheetController] from the ancestor scope if available.
  static JustSheetController? maybeOf(BuildContext context) {
    final _JustSheetScopeInherited? scope = context
        .dependOnInheritedWidgetOfExactType<_JustSheetScopeInherited>();
    return scope?.controller;
  }

  @override
  State<JustSheetScope> createState() => _JustSheetScopeState();
}

class _JustSheetScopeState extends State<JustSheetScope>
    with TickerProviderStateMixin {
  @override
  void initState() {
    super.initState();
    widget.controller._vsync = this;
  }

  @override
  void didUpdateWidget(covariant JustSheetScope oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.controller != oldWidget.controller) {
      // The old controller is being detached from this scope, so it must
      // release any sheets it still has open the same way dispose() does.
      oldWidget.controller.forceDismissAll();
      oldWidget.controller._vsync = null;
      oldWidget.controller._overlayState = null;
      oldWidget.controller._scopeContext = null;
      widget.controller._vsync = this;
      widget.controller._overlayState = Overlay.of(context);
      widget.controller._scopeContext = context;
    }
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    widget.controller._overlayState = Overlay.of(context);
    widget.controller._scopeContext = context;
  }

  @override
  void dispose() {
    // Force-clear any sheets still open before this scope's TickerProvider
    // and OverlayState become unavailable below, otherwise their
    // OverlayEntry(s) would be orphaned in the ancestor Overlay indefinitely.
    widget.controller.forceDismissAll();
    widget.controller._vsync = null;
    widget.controller._overlayState = null;
    widget.controller._scopeContext = null;
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return _JustSheetScopeInherited(
      controller: widget.controller,
      child: widget.child,
    );
  }
}

class const _JustSheetScopeInherited({
  required super.child,
  required final JustSheetController controller,
}) extends InheritedWidget {
  @override
  bool updateShouldNotify(_JustSheetScopeInherited oldWidget) {
    return controller != oldWidget.controller;
  }
}

/// Context extensions to easily access sheet functionality.
extension JustSheetContextExtension on BuildContext {
  /// Retrieves the nearest [JustSheetController] for showing sheets.
  JustSheetController get justSheet => JustSheetScope.of(this);
}

class const _SheetRouteTransition({
  required final SheetDirection direction,
  required final JustMotionProfile motion,
  required final Animation<double> animation,
  required final Widget child,
}) extends StatefulWidget {
  @override
  State<_SheetRouteTransition> createState() => _SheetRouteTransitionState();
}

class _SheetRouteTransitionState extends State<_SheetRouteTransition> {
  late CurvedAnimation _curved;
  late Animation<Offset> _slide;

  @override
  void initState() {
    super.initState();
    _initAnimation();
  }

  void _initAnimation() {
    _curved = CurvedAnimation(
      parent: widget.animation,
      curve: widget.motion.enter,
      reverseCurve: widget.motion.exit,
    );
    _slide = Tween<Offset>(
      begin: _sheetSlideBeginOffset(widget.direction),
      end: .zero,
    ).animate(_curved);
  }

  @override
  void didUpdateWidget(covariant _SheetRouteTransition oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.animation != oldWidget.animation ||
        widget.motion.enter != oldWidget.motion.enter ||
        widget.motion.exit != oldWidget.motion.exit ||
        widget.direction != oldWidget.direction) {
      _curved.dispose();
      _initAnimation();
    }
  }

  @override
  void dispose() {
    _curved.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return SlideTransition(position: _slide, child: widget.child);
  }
}

Widget _buildSheetRouteTransition(
  SheetDirection direction,
  JustMotionProfile motion,
  Animation<double> animation,
  Widget child,
) {
  return _SheetRouteTransition(
    direction: direction,
    motion: motion,
    animation: animation,
    child: child,
  );
}

Future<T?> _showFallbackBottomSheet<T>({
  required BuildContext context,
  required Widget content,
  required SheetDirection direction,
  required bool barrierDismissable,
  Color? barrierColor,
  double? size,
  double? maxSize,
  required bool draggable,
  JustSheetStyle? style,
}) {
  final JustThemeData theme = context.readTheme();
  final JustColorScheme colors = theme.colors;
  final JustMotionProfile motion = theme.animations.resolve(context);

  return showGeneralDialog<T>(
    context: context,
    barrierDismissible: barrierDismissable,
    useRootNavigator: false,
    barrierLabel: 'Dismiss',
    transitionDuration: motion.normal,
    barrierColor: style?.barrierColor ?? barrierColor ?? colors.scrim,
    pageBuilder:
        (
          BuildContext pageContext,
          Animation<double> animation,
          Animation<double> secondaryAnimation,
        ) {
          return Align(
            alignment: _sheetAlignment(direction),
            child: JustSheetSurface(
              direction: direction,
              showHandle: draggable,
              size: size,
              maxSize: maxSize,
              bottomInset: direction == .bottom
                  ? MediaQuery.viewInsetsOf(pageContext).bottom
                  : 0.0,
              style: style,
              useSafeArea: true,
              child: content,
            ),
          );
        },
    transitionBuilder: (
      BuildContext _,
      Animation<double> animation,
      Animation<double> secondaryAnimation,
      Widget child,
    ) => _buildSheetRouteTransition(direction, motion, animation, child),
  );
}

/// Shows a modal bottom sheet with JustUI styling and physics-based enter/exit animations.
///
/// If a [JustSheetScope] is present in [context], it delegates to it. Otherwise,
/// it presents a modal sheet route matching the exact visual and animation specs of [JustSheet].
Future<T?> showJustBottomSheet<T>({
  required BuildContext context,
  required Widget content,
  SheetDirection direction = .bottom,
  bool barrierDismissable = true,
  Color? barrierColor,
  double? size,
  double? maxSize,
  bool draggable = true,
  JustSheetStyle? style,
}) {
  final JustSheetController? scope = JustSheetScope.maybeOf(context);
  if (scope != null) {
    return scope.show<T>(
      content: content,
      direction: direction,
      barrierDismissable: barrierDismissable,
      barrierColor: barrierColor,
      size: size,
      maxSize: maxSize,
      draggable: draggable,
      style: style,
    );
  }
  return _showFallbackBottomSheet<T>(
    context: context,
    content: content,
    direction: direction,
    barrierDismissable: barrierDismissable,
    barrierColor: barrierColor,
    size: size,
    maxSize: maxSize,
    draggable: draggable,
    style: style,
  );
}
