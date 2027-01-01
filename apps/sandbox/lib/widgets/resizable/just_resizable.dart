// justui-meta: registry=0d03ebc404761444d2d77a387c297f10219a5c1a3fb45637918dce0c688fc9e4 local=bb16222c219da280084ccf77f7f2aaa2193bc53e80f8b981def59f1aaa051008
import 'dart:collection' show UnmodifiableListView;
import 'dart:math' as math;

import 'package:flutter/services.dart'
    show
        HardwareKeyboard,
        KeyDownEvent,
        KeyEvent,
        KeyRepeatEvent,
        LogicalKeyboardKey,
        PointerEnterEvent,
        PointerExitEvent;
import 'package:flutter/widgets.dart';
import 'package:sandbox/core/just_ui_core.dart';

import '../shared/just_focus_indicator.dart';
import 'just_resizable_style.dart';
import 'just_resizable_theme.dart';
import 'just_resizable_variants.dart';

export 'just_resizable_style.dart';
export 'just_resizable_theme.dart';
export 'just_resizable_variants.dart';

/// Represents an individual resizable pane within a [JustResizable] container.
class JustResizablePanel extends StatelessWidget {
  /// The widget content rendered inside this panel.
  final Widget child;

  /// The initial proportional size of this panel (fraction from 0.0 to 1.0).
  ///
  /// When multiple panels define [initialSize], their values are normalized so
  /// that all panel fractions sum to 1.0. If omitted, available space is distributed equally.
  final double? initialSize;

  /// The minimum size of this panel in pixels.
  final double? minSize;

  /// The maximum size of this panel in pixels.
  final double? maxSize;

  /// Whether this panel can collapse down to 0 dimensions when dragged below [collapseThreshold].
  final bool collapsible;

  /// The threshold distance (in pixels or fractional ratio) below which a collapsible panel snaps to 0.
  /// Defaults to 50% of [minSize] if unspecified.
  final double? collapseThreshold;

  /// Optional magnetic snap target fractions for this panel (e.g. `[0.25, 0.50, 0.75]`).
  final List<double>? snapPoints;

  /// The fractional distance threshold within which snapping activates. Defaults to 0.03 (3%).
  final double snapThreshold;

  /// Whether this panel is resizable. If set to false, splitters bounding this panel are locked.
  final bool resizable;

  const JustResizablePanel({
    super.key,
    required this.child,
    this.initialSize,
    this.minSize,
    this.maxSize,
    this.collapsible = false,
    this.collapseThreshold,
    this.snapPoints,
    this.snapThreshold = 0.03,
    this.resizable = true,
  });

  @override
  Widget build(BuildContext context) => child;
}

/// Pure mathematical engine for fraction normalization, space distribution, and isolated drag calculations.
///
/// Complies with the Single Responsibility Principle (SRP) and operates free of widget dependencies.
abstract final class JustResizableEngine {
  /// Normalizes initial panel sizes into fractional values summing strictly to 1.0.
  static List<double> normalizeFractions(
    List<double?> initialSizes,
    int count,
  ) {
    if (count <= 0) return const <double>[];
    if (count == 1) return const <double>[1.0];

    final bool hasNonNull = initialSizes.any(
      (double? s) => s != null && s > 0.0,
    );
    if (!hasNonNull) {
      final double equalShare = 1.0 / count;
      return List<double>.filled(count, equalShare);
    }

    double totalSum = 0.0;
    final List<double> parsed = List<double>.filled(count, 0.0);
    for (int i = 0; i < count; i++) {
      final double? val = (i < initialSizes.length) ? initialSizes[i] : null;
      final double resolved = (val != null && val > 0.0) ? val : (1.0 / count);
      parsed[i] = resolved;
      totalSum += resolved;
    }

    if (totalSum <= 0.0) {
      final double equalShare = 1.0 / count;
      return List<double>.filled(count, equalShare);
    }

    return <double>[for (final double p in parsed) p / totalSum];
  }

  /// Computes the net space available for panels after subtracting divider line thicknesses.
  static double computeAvailableSpace(
    double totalSize,
    int panelCount,
    double dividerThickness,
  ) {
    if (!totalSize.isFinite || totalSize <= 0.0 || panelCount <= 0) return 0.0;
    if (panelCount == 1) return totalSize;
    final double totalDividerSpace = (panelCount - 1) * dividerThickness;
    return math.max(0.0, totalSize - totalDividerSpace);
  }

  /// Distributes available pixel space across panels using the Bresenham Remainder Distribution formula:
  ///
  /// $$P_{N-1} = \max\left(0.0, \text{availableSpace} - \sum_{i=0}^{N-2} P_i\right)$$
  ///
  /// This eliminates subpixel rounding drift and prevents layout overflow.
  static void distributePixelSizes({
    required double availableSpace,
    required List<double> fractions,
    required List<JustResizablePanel> panels,
    required List<double> output,
  }) {
    final int count = panels.length;
    if (count == 0 || output.isEmpty) return;
    if (availableSpace <= 0.0) {
      for (int i = 0; i < output.length; i++) {
        output[i] = 0.0;
      }
      return;
    }
    if (count == 1) {
      output[0] = (fractions.isNotEmpty && fractions[0] <= 0.0)
          ? 0.0
          : availableSpace;
      return;
    }

    double allocatedSum = 0.0;
    final int limit = math.min(count - 1, fractions.length - 1);
    for (int i = 0; i < limit; i++) {
      if (fractions[i] <= 0.0) {
        output[i] = 0.0;
        continue;
      }
      double size = availableSpace * fractions[i];
      final double? minSize = panels[i].minSize;
      final double? maxSize = panels[i].maxSize;
      if (minSize != null && size < minSize) size = minSize;
      if (maxSize != null && size > maxSize) size = maxSize;

      final double remaining = math.max(0.0, availableSpace - allocatedSum);
      if (size > remaining) {
        size = remaining;
      }
      output[i] = size;
      allocatedSum += size;
    }

    final int lastIndex = count - 1;
    if (lastIndex < fractions.length && fractions[lastIndex] <= 0.0) {
      output[lastIndex] = 0.0;
    } else {
      output[lastIndex] = math.max(0.0, availableSpace - allocatedSum);
    }
  }

  /// Calculates new panel fractions for an isolated splitter drag between panel [splitterIndex] and [splitterIndex] + 1.
  ///
  /// Guarantees that only adjacent panels exchange space while the total fraction sum remains invariant.
  static void applySplitterDrag({
    required int splitterIndex,
    required double deltaPixels,
    required double availableSpace,
    required List<double> currentFractions,
    required List<JustResizablePanel> panels,
    required List<double> outputFractions,
  }) {
    if (!identical(outputFractions, currentFractions)) {
      final int copyLen = math.min(
        currentFractions.length,
        outputFractions.length,
      );
      for (int i = 0; i < copyLen; i++) {
        outputFractions[i] = currentFractions[i];
      }
    }

    if (availableSpace <= 0.0) return;
    if (splitterIndex < 0 || splitterIndex >= panels.length - 1) return;
    if (splitterIndex >= currentFractions.length - 1) return;

    final JustResizablePanel panelA = panels[splitterIndex];
    final JustResizablePanel panelB = panels[splitterIndex + 1];
    if (!panelA.resizable || !panelB.resizable) return;

    final double combined =
        currentFractions[splitterIndex] + currentFractions[splitterIndex + 1];
    if (combined <= 0.0) return;

    final double deltaF = deltaPixels / availableSpace;
    final double targetA = (currentFractions[splitterIndex] + deltaF).clamp(
      0.0,
      combined,
    );

    final double minFA = panelA.minSize != null
        ? panelA.minSize! / availableSpace
        : 0.0;
    final double maxFA = panelA.maxSize != null
        ? panelA.maxSize! / availableSpace
        : 1.0;
    final double threshA = _resolveThreshold(panelA, minFA, availableSpace);

    final double minFB = panelB.minSize != null
        ? panelB.minSize! / availableSpace
        : 0.0;
    final double maxFB = panelB.maxSize != null
        ? panelB.maxSize! / availableSpace
        : 1.0;
    final double threshB = _resolveThreshold(panelB, minFB, availableSpace);

    double finalA = _constrainPair(
      targetA: targetA,
      combined: combined,
      panelA: panelA,
      panelB: panelB,
      minFA: minFA,
      maxFA: maxFA,
      threshA: threshA,
      minFB: minFB,
      maxFB: maxFB,
      threshB: threshB,
    );

    finalA = _resolveSnapping(
      finalA: finalA,
      combined: combined,
      panelA: panelA,
      panelB: panelB,
      minFA: minFA,
      maxFA: maxFA,
      minFB: minFB,
      maxFB: maxFB,
    );

    outputFractions[splitterIndex] = finalA;
    outputFractions[splitterIndex + 1] = combined - finalA;
  }

  static double _resolveThreshold(
    JustResizablePanel panel,
    double minFraction,
    double availableSpace,
  ) {
    final double? explicit = panel.collapseThreshold;
    if (explicit == null) return minFraction * 0.5;
    if (explicit <= 0.0) return 0.0;
    if (explicit <= 1.0) return explicit;
    return availableSpace > 0.0 ? explicit / availableSpace : 0.0;
  }

  static double _constrainPair({
    required double targetA,
    required double combined,
    required JustResizablePanel panelA,
    required JustResizablePanel panelB,
    required double minFA,
    required double maxFA,
    required double threshA,
    required double minFB,
    required double maxFB,
    required double threshB,
  }) {
    if (panelA.collapsible && targetA < threshA && combined <= maxFB) {
      return 0.0;
    }

    final double targetB = combined - targetA;
    if (panelB.collapsible && targetB < threshB && combined <= maxFA) {
      return combined;
    }

    final double effectiveMinA = math.max(minFA, combined - maxFB);
    final double effectiveMaxA = math.min(maxFA, combined - minFB);

    if (effectiveMinA > effectiveMaxA) {
      return (effectiveMinA + effectiveMaxA) / 2.0;
    }

    return targetA.clamp(effectiveMinA, effectiveMaxA);
  }

  static double _resolveSnapping({
    required double finalA,
    required double combined,
    required JustResizablePanel panelA,
    required JustResizablePanel panelB,
    required double minFA,
    required double maxFA,
    required double minFB,
    required double maxFB,
  }) {
    if (panelA.snapPoints != null) {
      for (final double snap in panelA.snapPoints!) {
        if ((finalA - snap).abs() <= panelA.snapThreshold) {
          final double candB = combined - snap;
          final bool validA =
              (panelA.collapsible && snap == 0.0) ||
              (snap >= minFA && snap <= maxFA);
          final bool validB =
              (panelB.collapsible && candB == 0.0) ||
              (candB >= minFB && candB <= maxFB);
          if (validA && validB) {
            return snap;
          }
        }
      }
    }

    if (panelB.snapPoints != null) {
      final double currentB = combined - finalA;
      for (final double snap in panelB.snapPoints!) {
        if ((currentB - snap).abs() <= panelB.snapThreshold) {
          final double candA = combined - snap;
          final bool validB =
              (panelB.collapsible && snap == 0.0) ||
              (snap >= minFB && snap <= maxFB);
          final bool validA =
              (panelA.collapsible && candA == 0.0) ||
              (candA >= minFA && candA <= maxFA);
          if (validA && validB) {
            return candA;
          }
        }
      }
    }

    return finalA;
  }
}

/// Controller that coordinates panel resizing, collapsing, and fraction persistence for [JustResizable].
class JustResizableController extends ChangeNotifier {
  final List<double> _fractions = <double>[];
  final List<double> _initialFractions = <double>[];
  final Map<int, double> _savedFractions = <int, double>{};
  late final List<double> _unmodifiableView = UnmodifiableListView<double>(
    _fractions,
  );

  /// Creates a [JustResizableController] with optional [initialFractions].
  JustResizableController({List<double>? initialFractions}) {
    if (initialFractions != null && initialFractions.isNotEmpty) {
      _setInitialFractions(initialFractions);
    }
  }

  void _setInitialFractions(List<double> initial) {
    final List<double> norm = JustResizableEngine.normalizeFractions(
      initial,
      initial.length,
    );
    _initialFractions.clear();
    _initialFractions.addAll(norm);
    _fractions.clear();
    _fractions.addAll(norm);
    for (int i = 0; i < norm.length; i++) {
      _savedFractions[i] = norm[i];
    }
  }

  void _initFromPanels(List<JustResizablePanel> panels) {
    if (_fractions.length == panels.length && _fractions.isNotEmpty) return;
    final List<double?> initialSizes = <double?>[
      for (final JustResizablePanel p in panels) p.initialSize,
    ];
    _setInitialFractions(
      JustResizableEngine.normalizeFractions(initialSizes, panels.length),
    );
  }

  /// An unmodifiable view of current panel fractions with zero runtime allocation on read.
  List<double> get fractions => _unmodifiableView;

  /// Number of panels managed by this controller.
  int get length => _fractions.length;

  /// Returns true if the panel at [index] is currently collapsed (fraction == 0.0).
  bool isCollapsed(int index) {
    if (index < 0 || index >= _fractions.length) return false;
    return _fractions[index] == 0.0;
  }

  /// Sets panel fractions directly. Normalizes values to sum to 1.0.
  void setFractions(List<double> newFractions) {
    if (newFractions.isEmpty) return;
    final List<double> norm = JustResizableEngine.normalizeFractions(
      newFractions,
      newFractions.length,
    );
    _fractions.clear();
    _fractions.addAll(norm);
    notifyListeners();
  }

  int _findActiveNeighbor(int index) {
    if (index + 1 < _fractions.length && _fractions[index + 1] > 0.0) {
      return index + 1;
    }
    if (index - 1 >= 0 && _fractions[index - 1] > 0.0) {
      return index - 1;
    }
    int bestIndex = -1;
    double maxFraction = 0.0;
    for (int i = 0; i < _fractions.length; i++) {
      if (i != index && _fractions[i] > maxFraction) {
        maxFraction = _fractions[i];
        bestIndex = i;
      }
    }
    return bestIndex;
  }

  /// Collapses panel at [index] to 0.0, transferring its space to the nearest active panel.
  void collapse(int index) {
    if (index < 0 || index >= _fractions.length) return;
    if (_fractions[index] <= 0.0) return;
    if (_fractions.length <= 1) return;

    final int targetIndex = _findActiveNeighbor(index);
    if (targetIndex == -1) return;

    final double currentFraction = _fractions[index];
    _savedFractions[index] = currentFraction;
    _fractions[index] = 0.0;
    _fractions[targetIndex] += currentFraction;
    notifyListeners();
  }

  /// Expands panel at [index] back to its saved pre-collapse fraction.
  void expand(int index) {
    if (index < 0 || index >= _fractions.length) return;
    if (_fractions[index] > 0.0) return;
    if (_fractions.length <= 1) return;

    final int targetIndex = _findActiveNeighbor(index);
    if (targetIndex == -1) return;

    final double? saved = _savedFractions[index];
    final double initial = _initialFractions.isNotEmpty
        ? _initialFractions[index]
        : (1.0 / _fractions.length);
    final double restore = (saved != null && saved > 0.0) ? saved : initial;

    final double available = _fractions[targetIndex];
    final double take = math.min(restore, available);
    if (take <= 0.0) return;

    _fractions[targetIndex] -= take;
    _fractions[index] = take;
    notifyListeners();
  }

  /// Toggles between collapsed and expanded state for panel at [index].
  void toggle(int index) {
    if (index < 0 || index >= _fractions.length) return;
    if (_fractions[index] <= 0.0) {
      expand(index);
    } else {
      collapse(index);
    }
  }

  /// Resets all panel fractions to their initial state.
  void reset() {
    if (_initialFractions.isEmpty) return;
    _fractions.clear();
    _fractions.addAll(_initialFractions);
    notifyListeners();
  }

  void _updateDragFractions({
    required int splitterIndex,
    required double deltaPixels,
    required double availableSpace,
    required List<JustResizablePanel> panels,
  }) {
    JustResizableEngine.applySplitterDrag(
      splitterIndex: splitterIndex,
      deltaPixels: deltaPixels,
      availableSpace: availableSpace,
      currentFractions: _fractions,
      panels: panels,
      outputFractions: _fractions,
    );
    notifyListeners();
  }
}

/// A responsive, high-performance resizable panel container.
///
/// Supports horizontal and vertical orientations, magnetic snap points, collapsible panels,
/// subpixel remainder distribution, and state preservation via offstaging.
class JustResizable extends StatefulWidget {
  /// List of resizable panels to layout.
  final List<JustResizablePanel> children;

  /// The layout orientation of panels (horizontal or vertical).
  final Axis direction;

  /// Optional external controller to programmatically inspect and mutate panel fractions.
  final JustResizableController? controller;

  /// Callback triggered continuously during dragging.
  final ValueChanged<List<double>>? onResize;

  /// Callback triggered when a resize drag begins.
  final VoidCallback? onResizeStart;

  /// Callback triggered when a resize drag concludes.
  final ValueChanged<List<double>>? onResizeEnd;

  /// Interactive touch and mouse hit box size for the splitter handles. Defaults to 8.0.
  final double handleHitSize;

  /// Custom thickness for the visible splitter divider line.
  final double? dividerThickness;

  /// Visual variant of the splitter handle (line, grip, or none).
  final JustResizableHandleVariant? handleVariant;

  /// Per-instance style overrides.
  final JustResizableStyle? style;

  /// Action triggered when double-tapping or double-clicking a splitter handle.
  final JustResizableDoubleTapBehavior? doubleTapBehavior;

  /// Distance in pixels adjusted per standard arrow keypress.
  final double? keyboardStep;

  /// Distance in pixels adjusted when Shift is held with arrow keypress.
  final double? keyboardShiftStep;

  /// Template for the screen reader label of each splitter handle. `{index}` is
  /// replaced with the 1-based splitter position (for example
  /// `'Pemisah panel {index}'`).
  final String splitterSemanticsLabel;

  /// Builder callback for customized splitter handle rendering (Open/Closed escape hatch).
  final Widget Function(
    BuildContext context,
    int index,
    bool isDragging,
    bool isHovered,
  )?
  handleBuilder;

  const JustResizable({
    super.key,
    required this.children,
    this.direction = .horizontal,
    this.controller,
    this.onResize,
    this.onResizeStart,
    this.onResizeEnd,
    this.handleHitSize = 8.0,
    this.dividerThickness,
    this.handleVariant,
    this.style,
    this.doubleTapBehavior,
    this.keyboardStep,
    this.keyboardShiftStep,
    this.splitterSemanticsLabel = 'Splitter divider {index}',
    this.handleBuilder,
  });

  @override
  State<JustResizable> createState() => _JustResizableState();
}

class _JustResizableState extends State<JustResizable> {
  JustResizableController? _internalController;
  final List<double> _pixelSizes = <double>[];
  final List<Widget> _flexChildren = <Widget>[];
  double _lastAvailableSpace = 0.0;

  JustResizableController get _effectiveController =>
      widget.controller ?? _internalController!;

  @override
  void initState() {
    super.initState();
    if (widget.controller == null) {
      _internalController = JustResizableController();
    }
    _effectiveController._initFromPanels(widget.children);
    _effectiveController.addListener(_onControllerChanged);
    _syncPixelBuffer();
  }

  @override
  void didUpdateWidget(JustResizable oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.controller != oldWidget.controller) {
      (oldWidget.controller ?? _internalController)?.removeListener(
        _onControllerChanged,
      );
      if (widget.controller == null) {
        _internalController ??= JustResizableController();
      }
      _effectiveController._initFromPanels(widget.children);
      _effectiveController.addListener(_onControllerChanged);
    } else if (widget.children.length != oldWidget.children.length) {
      _effectiveController._initFromPanels(widget.children);
    }
    _syncPixelBuffer();
  }

  @override
  void dispose() {
    _effectiveController.removeListener(_onControllerChanged);
    _internalController?.dispose();
    super.dispose();
  }

  void _onControllerChanged() {
    setState(() {});
  }

  void _syncPixelBuffer() {
    if (_pixelSizes.length != widget.children.length) {
      _pixelSizes.clear();
      _pixelSizes.addAll(List<double>.filled(widget.children.length, 0.0));
    }
  }

  void _onSplitterDragStart(int index) {
    widget.onResizeStart?.call();
  }

  void _onSplitterDragUpdate(int index, double delta) {
    _effectiveController._updateDragFractions(
      splitterIndex: index,
      deltaPixels: delta,
      availableSpace: _lastAvailableSpace,
      panels: widget.children,
    );
    widget.onResize?.call(_effectiveController.fractions);
  }

  void _onSplitterDragEnd(int index) {
    widget.onResizeEnd?.call(_effectiveController.fractions);
  }

  void _onSplitterDoubleTap(int index) {
    final JustResizableTheme theme =
        context.justThemeExtension<JustResizableTheme>() ?? .defaults;
    final JustResizableDoubleTapBehavior behavior =
        widget.doubleTapBehavior ??
        widget.style?.doubleTapBehavior ??
        theme.style?.doubleTapBehavior ??
        theme.doubleTapBehavior;

    switch (behavior) {
      case .toggle:
        _effectiveController.toggle(index);
      case .collapse:
        _effectiveController.collapse(index);
      case .reset:
        _effectiveController.reset();
      case .none:
        break;
    }
  }

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(
      builder: (BuildContext context, BoxConstraints constraints) {
        final double totalSize = widget.direction == .horizontal
            ? constraints.maxWidth
            : constraints.maxHeight;

        assert(
          totalSize.isFinite,
          'JustResizable requires finite constraints along its main axis (${widget.direction}). '
          'Consider placing it inside a SizedBox, Expanded, or other bounded container.',
        );

        if (!totalSize.isFinite || totalSize <= 0.0) {
          return const SizedBox.shrink();
        }

        final JustResizableTheme theme =
            context.justThemeExtension<JustResizableTheme>() ?? .defaults;
        final JustPresetTokens presetTokens = context.justPresetTokens;
        final double defaultThickness = presetTokens.containerBorderWidth;
        // The stock extension ships with a 1px fallback. Let the preset
        // decide the width unless a custom theme supplies a thickness.
        final bool hasThemeThickness =
            !identical(theme, JustResizableTheme.defaults) &&
            theme.dividerThickness > 0.0;
        final double thickness =
            widget.dividerThickness ??
            widget.style?.dividerThickness ??
            theme.style?.dividerThickness ??
            (hasThemeThickness ? theme.dividerThickness : defaultThickness);
        final double hitSize = widget.handleHitSize;
        final JustResizableHandleVariant variant =
            widget.handleVariant ??
            widget.style?.handleVariant ??
            theme.style?.handleVariant ??
            theme.handleVariant;

        final double keyboardStep =
            widget.keyboardStep ??
            widget.style?.keyboardStep ??
            theme.style?.keyboardStep ??
            theme.keyboardStep;
        final double keyboardShiftStep =
            widget.keyboardShiftStep ??
            widget.style?.keyboardShiftStep ??
            theme.style?.keyboardShiftStep ??
            theme.keyboardShiftStep;

        final double availableSpace = JustResizableEngine.computeAvailableSpace(
          totalSize,
          widget.children.length,
          thickness,
        );
        _lastAvailableSpace = availableSpace;

        _syncPixelBuffer();

        JustResizableEngine.distributePixelSizes(
          availableSpace: availableSpace,
          fractions: _effectiveController.fractions,
          panels: widget.children,
          output: _pixelSizes,
        );

        _flexChildren.clear();
        final bool isHorizontal = widget.direction == .horizontal;
        final double overlayExtent = math.max(thickness, hitSize);
        final double halfOverlay = (overlayExtent - thickness) / 2.0;
        final List<Widget> splitterOverlays = <Widget>[];
        double splitterOffset = 0.0;

        for (int i = 0; i < widget.children.length; i++) {
          final JustResizablePanel panel = widget.children[i];
          final double size = _pixelSizes[i];
          final bool isCollapsed = _effectiveController.isCollapsed(i);
          final double effectiveSize = isCollapsed ? 0.0 : size;

          _flexChildren.add(
            SizedBox(
              width: isHorizontal ? effectiveSize : null,
              height: !isHorizontal ? effectiveSize : null,
              child: Offstage(
                offstage: isCollapsed,
                child: TickerMode(enabled: !isCollapsed, child: panel),
              ),
            ),
          );
          splitterOffset += effectiveSize;

          if (i < widget.children.length - 1) {
            // Reserve exact divider thickness inside the Flex so panel math
            // stays invariant, while painting splitters above all panels in
            // the outer Stack so grip pills, focus rings and hit boxes are
            // never occluded by the following panel.
            _flexChildren.add(
              SizedBox(
                width: isHorizontal ? thickness : null,
                height: !isHorizontal ? thickness : null,
              ),
            );
            final bool isLocked =
                !panel.resizable || !widget.children[i + 1].resizable;
            final double fraction = _effectiveController.fractions.length > i
                ? _effectiveController.fractions[i]
                : 0.0;
            final double overlayStart = splitterOffset - halfOverlay;
            splitterOverlays.add(
              Positioned(
                left: isHorizontal ? overlayStart : 0.0,
                right: isHorizontal ? null : 0.0,
                top: isHorizontal ? 0.0 : overlayStart,
                bottom: isHorizontal ? 0.0 : null,
                width: isHorizontal ? overlayExtent : null,
                height: isHorizontal ? null : overlayExtent,
                child: _ResizableSplitter(
                  key: ValueKey<int>(i),
                  index: i,
                  direction: widget.direction,
                  thickness: thickness,
                  hitSize: hitSize,
                  variant: variant,
                  style: widget.style,
                  resizable: !isLocked,
                  keyboardStep: keyboardStep,
                  keyboardShiftStep: keyboardShiftStep,
                  fraction: fraction,
                  semanticsLabel: widget.splitterSemanticsLabel.replaceAll(
                    '{index}',
                    '${i + 1}',
                  ),
                  handleBuilder: widget.handleBuilder,
                  onDragStart: _onSplitterDragStart,
                  onDragUpdate: _onSplitterDragUpdate,
                  onDragEnd: _onSplitterDragEnd,
                  onDoubleTap: _onSplitterDoubleTap,
                ),
              ),
            );
            splitterOffset += thickness;
          }
        }

        return Stack(
          clipBehavior: .none,
          children: <Widget>[
            Flex(
              direction: widget.direction,
              crossAxisAlignment: .stretch,
              mainAxisSize: .max,
              children: _flexChildren,
            ),
            ...splitterOverlays,
          ],
        );
      },
    );
  }
}

class _ResizableSplitter extends StatefulWidget {
  final int index;
  final Axis direction;
  final double thickness;
  final double hitSize;
  final JustResizableHandleVariant variant;
  final JustResizableStyle? style;
  final bool resizable;
  final double keyboardStep;
  final double keyboardShiftStep;
  final double fraction;
  final String semanticsLabel;
  final ValueChanged<int>? onDragStart;
  final void Function(int index, double delta)? onDragUpdate;
  final ValueChanged<int>? onDragEnd;
  final ValueChanged<int>? onDoubleTap;
  final Widget Function(
    BuildContext context,
    int index,
    bool isDragging,
    bool isHovered,
  )?
  handleBuilder;

  const _ResizableSplitter({
    super.key,
    required this.index,
    required this.direction,
    required this.thickness,
    required this.hitSize,
    required this.variant,
    this.style,
    this.resizable = true,
    this.keyboardStep = 16.0,
    this.keyboardShiftStep = 4.0,
    this.fraction = 0.5,
    required this.semanticsLabel,
    this.onDragStart,
    this.onDragUpdate,
    this.onDragEnd,
    this.onDoubleTap,
    this.handleBuilder,
  });

  @override
  State<_ResizableSplitter> createState() => _ResizableSplitterState();
}

class _ResizableSplitterState extends State<_ResizableSplitter> {
  late final FocusNode _focusNode;
  bool _isHovered = false;
  bool _isDragging = false;
  bool _isFocused = false;

  @override
  void initState() {
    super.initState();
    _focusNode = FocusNode(debugLabel: 'JustResizableSplitter_${widget.index}');
  }

  @override
  void dispose() {
    _focusNode.dispose();
    super.dispose();
  }

  MouseCursor get _cursor {
    if (!widget.resizable) return SystemMouseCursors.basic;
    return widget.direction == .horizontal
        ? SystemMouseCursors.resizeColumn
        : SystemMouseCursors.resizeRow;
  }

  void _handleFocusChange(bool focused) {
    if (_isFocused != focused) {
      setState(() => _isFocused = focused);
    }
  }

  KeyEventResult _handleKeyEvent(FocusNode node, KeyEvent event) {
    if (event is! KeyDownEvent && event is! KeyRepeatEvent) {
      return .ignored;
    }
    if (!widget.resizable) return .ignored;

    final bool isShift = HardwareKeyboard.instance.isShiftPressed;
    final double step = isShift
        ? widget.keyboardShiftStep
        : widget.keyboardStep;
    final bool isHorizontal = widget.direction == .horizontal;
    final LogicalKeyboardKey key = event.logicalKey;

    final bool isNegative = isHorizontal
        ? (key == .arrowLeft)
        : (key == .arrowUp);
    final bool isPositive = isHorizontal
        ? (key == .arrowRight)
        : (key == .arrowDown);

    if (isNegative) {
      widget.onDragUpdate?.call(widget.index, -step);
      return .handled;
    }
    if (isPositive) {
      widget.onDragUpdate?.call(widget.index, step);
      return .handled;
    }
    if (key == .home) {
      widget.onDragUpdate?.call(widget.index, -999999.0);
      return .handled;
    }
    if (key == .end) {
      widget.onDragUpdate?.call(widget.index, 999999.0);
      return .handled;
    }
    if (key == .enter || key == .space) {
      widget.onDoubleTap?.call(widget.index);
      return .handled;
    }

    return .ignored;
  }

  void _handleMouseEnter(PointerEnterEvent _) {
    setState(() => _isHovered = true);
  }

  void _handleMouseExit(PointerExitEvent _) {
    setState(() => _isHovered = false);
  }

  void _handleDoubleTap() {
    widget.onDoubleTap?.call(widget.index);
  }

  void _handleDragStart(DragStartDetails details) {
    setState(() => _isDragging = true);
    widget.onDragStart?.call(widget.index);
  }

  void _handleHorizontalDragUpdate(DragUpdateDetails details) {
    widget.onDragUpdate?.call(
      widget.index,
      details.primaryDelta ?? details.delta.dx,
    );
  }

  void _handleVerticalDragUpdate(DragUpdateDetails details) {
    widget.onDragUpdate?.call(
      widget.index,
      details.primaryDelta ?? details.delta.dy,
    );
  }

  void _handleDragEnd(DragEndDetails details) {
    setState(() => _isDragging = false);
    widget.onDragEnd?.call(widget.index);
  }

  void _handleDragCancel() {
    setState(() => _isDragging = false);
    widget.onDragEnd?.call(widget.index);
  }

  Widget _buildGripDots(bool isHorizontal, Color dotColor) {
    final Container dot = Container(
      width: 2.5,
      height: 2.5,
      decoration: BoxDecoration(color: dotColor, shape: .circle),
    );

    return isHorizontal
        ? Column(
            mainAxisSize: .min,
            mainAxisAlignment: .center,
            children: <Widget>[dot, const SizedBox(height: 3.0), dot],
          )
        : Row(
            mainAxisSize: .min,
            mainAxisAlignment: .center,
            children: <Widget>[dot, const SizedBox(width: 3.0), dot],
          );
  }

  Widget _buildGrip({
    required bool isHorizontal,
    required double gripW,
    required double gripH,
    required Color gripBg,
    required Color gripBorder,
    required Color dotColor,
    required double gripBorderWidth,
    required BorderRadius gripRadius,
    required Widget line,
  }) {
    final Widget gripPill = FocusIndicator(
      isFocused: _isFocused,
      borderRadius: gripRadius,
      child: Container(
        width: gripW,
        height: gripH,
        decoration: BoxDecoration(
          color: gripBg,
          border: .all(color: gripBorder, width: gripBorderWidth),
          borderRadius: gripRadius,
        ),
        child: Center(child: _buildGripDots(isHorizontal, dotColor)),
      ),
    );

    return Stack(
      clipBehavior: .none,
      alignment: .center,
      children: <Widget>[
        Center(child: line),
        // The splitter box is only `thickness` (1-2.5 px) wide so panel math
        // stays exact; OverflowBox lets the centered grip pill render at its
        // full size without being crushed to the divider width.
        OverflowBox(
          minWidth: gripW,
          maxWidth: gripW,
          minHeight: gripH,
          maxHeight: gripH,
          child: gripPill,
        ),
      ],
    );
  }

  @override
  Widget build(BuildContext context) {
    final JustColorScheme colors = context.justColors;
    final JustPresetTokens presetTokens = context.justPresetTokens;
    final JustResizableTheme theme =
        context.justThemeExtension<JustResizableTheme>() ?? .defaults;
    final JustResizableStyle? themeStyle = theme.style;

    final Color baseDividerColor =
        widget.style?.dividerColor ??
        themeStyle?.dividerColor ??
        presetTokens.resolveControlBorderColor(colors);
    final Color activeDividerColor =
        widget.style?.activeDividerColor ??
        themeStyle?.activeDividerColor ??
        colors.inverse;
    final Color effectiveLineColor = (_isHovered || _isDragging || _isFocused)
        ? activeDividerColor
        : baseDividerColor;

    final bool isHorizontal = widget.direction == .horizontal;

    Widget handleContent;
    if (widget.handleBuilder != null) {
      handleContent = widget.handleBuilder!(
        context,
        widget.index,
        _isDragging,
        _isHovered,
      );
    } else if (widget.variant == .none) {
      handleContent = const SizedBox.shrink();
    } else {
      final Container line = Container(
        width: isHorizontal ? widget.thickness : .infinity,
        height: isHorizontal ? .infinity : widget.thickness,
        color: effectiveLineColor,
      );

      if (widget.variant == .line) {
        handleContent = Center(child: line);
      } else {
        final Color baseGripBg =
            widget.style?.gripColor ?? themeStyle?.gripColor ?? colors.raised;
        final Color activeGripBg =
            widget.style?.activeGripColor ??
            themeStyle?.activeGripColor ??
            baseGripBg;
        final Color gripBg = (_isHovered || _isDragging || _isFocused)
            ? activeGripBg
            : baseGripBg;

        final Color gripBorder = (_isHovered || _isDragging || _isFocused)
            ? (widget.style?.activeGripBorderColor ??
                  themeStyle?.activeGripBorderColor ??
                  activeDividerColor)
            : (widget.style?.gripBorderColor ??
                  themeStyle?.gripBorderColor ??
                  baseDividerColor);
        final Color dotColor =
            widget.style?.gripDotColor ??
            themeStyle?.gripDotColor ??
            ((_isHovered || _isDragging || _isFocused)
                ? colors.inverse
                : colors.textSecondary);
        final double gripBorderWidth = presetTokens.containerBorderWidth;
        final BorderRadius gripRadius =
            widget.style?.gripRadius ??
            themeStyle?.gripRadius ??
            presetTokens.resolveBorderRadius(context.justRadius);

        final double gripW =
            widget.style?.gripSize?.width ??
            themeStyle?.gripSize?.width ??
            (isHorizontal ? 12.0 : 22.0);
        final double gripH =
            widget.style?.gripSize?.height ??
            themeStyle?.gripSize?.height ??
            (isHorizontal ? 22.0 : 12.0);

        handleContent = _buildGrip(
          isHorizontal: isHorizontal,
          gripW: gripW,
          gripH: gripH,
          gripBg: gripBg,
          gripBorder: gripBorder,
          dotColor: dotColor,
          gripBorderWidth: gripBorderWidth,
          gripRadius: gripRadius,
          line: line,
        );
      }
    }

    final bool isCustomHandle = widget.handleBuilder != null;
    final bool usesGripPill = !isCustomHandle && widget.variant == .grip;

    final BorderRadius focusRadius = usesGripPill
        ? (widget.style?.gripRadius ??
              themeStyle?.gripRadius ??
              presetTokens.resolveBorderRadius(context.justRadius))
        : .zero;

    // `_buildGrip` wraps the centered pill inside `FocusIndicator` so the ring
    // outlines the pill rather than the 1 px divider strip.
    final Widget indicatorWrapped = usesGripPill
        ? handleContent
        : FocusIndicator(
            isFocused: _isFocused,
            borderRadius: focusRadius,
            child: handleContent,
          );

    return Semantics(
      slider: true,
      enabled: widget.resizable,
      label: widget.semanticsLabel,
      value: '${(widget.fraction * 100).round()}%',
      increasedValue: widget.resizable
          ? '${math.min(100, ((widget.fraction + 0.05) * 100).round())}%'
          : null,
      decreasedValue: widget.resizable
          ? '${math.max(0, ((widget.fraction - 0.05) * 100).round())}%'
          : null,
      onIncrease: widget.resizable
          ? () => widget.onDragUpdate?.call(widget.index, widget.keyboardStep)
          : null,
      onDecrease: widget.resizable
          ? () => widget.onDragUpdate?.call(widget.index, -widget.keyboardStep)
          : null,
      child: Focus(
        focusNode: _focusNode,
        canRequestFocus: widget.resizable,
        onFocusChange: _handleFocusChange,
        onKeyEvent: _handleKeyEvent,
        child: Stack(
          clipBehavior: .none,
          alignment: .center,
          children: <Widget>[
            if (isCustomHandle)
              indicatorWrapped
            else
              IgnorePointer(child: indicatorWrapped),
            Positioned.fill(
              child: MouseRegion(
                cursor: _cursor,
                onEnter: _handleMouseEnter,
                onExit: _handleMouseExit,
                child: GestureDetector(
                  behavior: .translucent,
                  onTap: () {
                    if (widget.resizable && !_focusNode.hasFocus) {
                      _focusNode.requestFocus();
                    }
                  },
                  onDoubleTap: _handleDoubleTap,
                  onHorizontalDragStart: isHorizontal && widget.resizable
                      ? _handleDragStart
                      : null,
                  onHorizontalDragUpdate: isHorizontal && widget.resizable
                      ? _handleHorizontalDragUpdate
                      : null,
                  onHorizontalDragEnd: isHorizontal && widget.resizable
                      ? _handleDragEnd
                      : null,
                  onHorizontalDragCancel: isHorizontal && widget.resizable
                      ? _handleDragCancel
                      : null,
                  onVerticalDragStart: !isHorizontal && widget.resizable
                      ? _handleDragStart
                      : null,
                  onVerticalDragUpdate: !isHorizontal && widget.resizable
                      ? _handleVerticalDragUpdate
                      : null,
                  onVerticalDragEnd: !isHorizontal && widget.resizable
                      ? _handleDragEnd
                      : null,
                  onVerticalDragCancel: !isHorizontal && widget.resizable
                      ? _handleDragCancel
                      : null,
                  child: const SizedBox.expand(),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
