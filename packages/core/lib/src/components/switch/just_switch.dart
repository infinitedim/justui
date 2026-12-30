import 'dart:math' as math;

import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';
import 'package:just_ui_core/src/theme/theme_data.dart';
import 'package:just_ui_tokens/just_ui_tokens.dart';

import '../../theme/theme_data_material.dart';
import '../../theme/theme_provider.dart';
import '../../theme/preset_tokens.dart';
import '../shared/_shared_focus_indicator.dart';
import 'just_switch_style.dart';
import 'just_switch_theme.dart';

/// A highly customizable, performant, and accessible Switch component.
///
/// Follows zero-Material visual widget policy and supports smooth 60fps translation
/// animations via [Transform.translate], haptic feedback, tap-to-toggle, drag-to-toggle,
/// and keyboard navigation.
/// A highly customizable, performant, and accessible Switch component.
///
/// Follows zero-Material visual widget policy and supports smooth 60fps translation
/// animations via [Transform.translate], haptic feedback, tap-to-toggle, drag-to-toggle,
/// and keyboard navigation.
class const JustSwitch({
  super.key,

  /// Whether the switch is active (ON) or inactive (OFF).
  required final bool value,

  /// If null, the switch is disabled.
  required final ValueChanged<bool>? onChanged,

  /// Optional text label placed alongside the switch. Tapping the label also toggles the switch.
  final Widget? label,

  /// The size classification for the switch track. Defaults to [.md].
  final JustSwitchSize size = .md,

  /// Whether the switch is explicitly disabled.
  final bool isDisabled = false,

  /// Per-instance style overrides.
  final JustSwitchStyle? style,

  /// If null, falls back to the theme extension setting.
  final bool? enableHaptic,

  /// Optional active track color override.
  final Color? activeColor,

  /// Optional builder to display an icon or widget inside the thumb.
  final Widget? Function(bool value)? thumbIcon,

  /// Optional external [FocusNode] to manage focus.
  final FocusNode? focusNode,
}) extends StatefulWidget {
  @override
  State<JustSwitch> createState() => _JustSwitchState();
}

class _JustSwitchState extends State<JustSwitch>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller;
  late FocusNode _focusNode;
  final ValueNotifier<bool> _isHovered = ValueNotifier<bool>(false);
  final ValueNotifier<bool> _isPressed = ValueNotifier<bool>(false);
  final ValueNotifier<bool> _isFocusVisible = ValueNotifier<bool>(false);
  late final Listenable _statesListenable;
  bool _isDragging = false;
  bool? _themeEnableHaptic;

  bool get _isInteractive => !widget.isDisabled && widget.onChanged != null;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(
      vsync: this,
      duration: JustDuration.fast,
      value: widget.value ? 1.0 : 0.0,
    );
    _statesListenable = .merge(<Listenable?>[
      _isHovered,
      _isPressed,
      _isFocusVisible,
    ]);
    FocusManager.instance.addHighlightModeListener(_onHighlightModeChanged);
    _initFocusNode();
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _controller.duration = context.justMotion.fast;
    _themeEnableHaptic = context
        .justThemeExtension<JustSwitchTheme>()
        ?.enableHaptic;
  }

  void _initFocusNode() {
    _focusNode = widget.focusNode ?? FocusNode(canRequestFocus: _isInteractive);
    _focusNode.addListener(_onFocusChanged);
  }

  void _onFocusChanged() => _updateFocusVisible();

  void _onHighlightModeChanged(FocusHighlightMode mode) =>
      _updateFocusVisible();

  void _updateFocusVisible() {
    _isFocusVisible.value =
        _focusNode.hasFocus &&
        FocusManager.instance.highlightMode == .traditional;
  }

  KeyEventResult _handleKeyEvent(FocusNode node, KeyEvent event) {
    if (event is KeyDownEvent && _isInteractive) {
      if (event.logicalKey == .space || event.logicalKey == .enter) {
        _handleToggle();
        return .handled;
      }
    }
    return .ignored;
  }

  @override
  void didUpdateWidget(JustSwitch oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.focusNode != oldWidget.focusNode) {
      _focusNode.removeListener(_onFocusChanged);
      if (oldWidget.focusNode == null) {
        _focusNode.dispose();
      }
      _initFocusNode();
      _updateFocusVisible();
    } else if (widget.focusNode == null) {
      _focusNode.canRequestFocus = _isInteractive;
    }
    if (widget.value != oldWidget.value && !_isDragging) {
      if (widget.value) {
        _controller.forward();
      } else {
        _controller.reverse();
      }
    }
  }

  @override
  void dispose() {
    FocusManager.instance.removeHighlightModeListener(_onHighlightModeChanged);
    _focusNode.removeListener(_onFocusChanged);
    _controller.dispose();
    if (widget.focusNode == null) {
      _focusNode.dispose();
    }
    _isHovered.dispose();
    _isPressed.dispose();
    _isFocusVisible.dispose();
    super.dispose();
  }

  void _handleToggle() {
    if (!_isInteractive) return;
    _triggerToggle(!widget.value);
  }

  void _triggerToggle(bool newValue) {
    final bool finalEnableHaptic =
        widget.enableHaptic ??
        _themeEnableHaptic ??
        context.readTheme().presetTokens.selectionHapticDefault;

    if (finalEnableHaptic) {
      HapticFeedback.selectionClick();
    }
    widget.onChanged?.call(newValue);
  }

  void _handleDragStart(DragStartDetails details) {
    if (!_isInteractive) return;
    _isDragging = true;
  }

  void _handleDragUpdate(
    DragUpdateDetails details,
    double maxTravel,
    bool isRtl,
  ) {
    if (!_isDragging || maxTravel <= 0.0) return;
    final double rawDelta = details.primaryDelta ?? 0.0;
    final double delta = isRtl ? -rawDelta : rawDelta;
    _controller.value = (_controller.value + delta / maxTravel).clamp(0.0, 1.0);
  }

  void _handleDragEnd(DragEndDetails details) {
    if (!_isDragging) return;
    _isDragging = false;

    final bool targetValue = _controller.value >= 0.5;
    if (targetValue != widget.value) {
      _triggerToggle(targetValue);
      if (targetValue) {
        _controller.forward();
      } else {
        _controller.reverse();
      }
    } else {
      widget.value ? _controller.forward() : _controller.reverse();
    }
  }

  void _handleDragCancel() {
    if (!_isDragging) return;
    _isDragging = false;
    widget.value ? _controller.forward() : _controller.reverse();
  }

  @override
  Widget build(BuildContext context) {
    final JustSwitchTheme? switchTheme = context
        .justThemeExtension<JustSwitchTheme>();

    final JustColorScheme colors = context.justColors;
    final JustTypographyScheme typography = context.justTypo;
    final JustSpacingScheme spacing = context.justSpacing;
    final JustShadowScheme shadows = context.justShadows;
    final JustMotionProfile animations = context.justMotion;
    final JustPresetTokens presetTokens = context.justPresetTokens;
    final bool isRtl = Directionality.of(context) == .rtl;

    final bool isInteractive = _isInteractive;

    final double borderWidth = presetTokens.containerBorderWidth;

    // Resolve sizing values
    double trackWidth;
    double trackHeight;
    TextStyle textStyle;

    switch (widget.size) {
      case .sm:
        trackWidth = 32.0;
        trackHeight = 18.0;
        textStyle = typography.bodySm;
        break;
      case .md:
        trackWidth = 40.0;
        trackHeight = 22.0;
        textStyle = typography.bodyMd;
        break;
      case .lg:
        trackWidth = 48.0;
        trackHeight = 26.0;
        textStyle = typography.bodyLg;
        break;
    }

    final double trackInnerPadding = widget.size == .sm && borderWidth > 1.0
        ? 1.0
        : 2.0;
    final double resolvedThumbSize = math.max(
      0.0,
      trackHeight - (2 * borderWidth) - (2 * trackInnerPadding),
    );

    // Resolve theme styles
    final JustSwitchStyle? themeStyle = switchTheme?.style;
    final Color resolvedActiveTrackColor =
        widget.activeColor ??
        widget.style?.activeTrackColor ??
        themeStyle?.activeTrackColor ??
        colors.inverse;
    final Color resolvedInactiveTrackColor =
        widget.style?.inactiveTrackColor ??
        themeStyle?.inactiveTrackColor ??
        colors.surface;
    final Color resolvedActiveThumbColor =
        widget.style?.activeThumbColor ??
        themeStyle?.activeThumbColor ??
        colors.onInverse;
    final Color resolvedInactiveThumbColor =
        widget.style?.inactiveThumbColor ??
        themeStyle?.inactiveThumbColor ??
        colors.surface;
    final TextStyle resolvedTextStyle =
        widget.style?.textStyle ??
        themeStyle?.textStyle ??
        textStyle.copyWith(color: colors.textPrimary);

    final double maxTravel = math.max(
      0.0,
      trackWidth - trackInnerPadding * 2 - resolvedThumbSize - borderWidth * 2,
    );

    // One node for screen readers: the toggled state, the tap and the
    // visible label as its name (the track's own gesture node would
    // otherwise be an unnamed button). 'Switch' only names a switch that
    // has no label.
    return MergeSemantics(
      child: Semantics(
        toggled: widget.value,
        enabled: isInteractive,
        label: widget.label == null ? 'Switch' : null,
        child: Focus(
          canRequestFocus: false,
          skipTraversal: true,
          onKeyEvent: _handleKeyEvent,
          child: ExcludeFocus(
            excluding: !isInteractive && widget.focusNode == null,
            child: Focus.withExternalFocusNode(
              focusNode: _focusNode,
              child: MouseRegion(
                onEnter: (_) {
                  if (isInteractive) _isHovered.value = true;
                },
                onExit: (_) {
                  _isHovered.value = false;
                  _isPressed.value = false;
                },
                cursor: isInteractive
                    ? SystemMouseCursors.click
                    : SystemMouseCursors.basic,
                child: GestureDetector(
                  onTapDown: (_) {
                    if (isInteractive) _isPressed.value = true;
                  },
                  onTapUp: (_) => _isPressed.value = false,
                  onTapCancel: () => _isPressed.value = false,
                  onTap: isInteractive ? _handleToggle : null,
                  child: AnimatedBuilder(
                    animation: _statesListenable,
                    builder: (BuildContext context, _) {
                      final bool isFocusVisible =
                          isInteractive && _isFocusVisible.value;
                      return Opacity(
                        opacity: isInteractive ? 1.0 : 0.5,
                        child: ConstrainedBox(
                          constraints: const BoxConstraints(minHeight: 48.0),
                          child: Row(
                            mainAxisSize: .min,
                            crossAxisAlignment: .center,
                            children: <Widget>[
                              RepaintBoundary(
                                child: FocusIndicator(
                                  isFocused: isFocusVisible,
                                  borderRadius: .all(
                                    .circular(trackHeight / 2),
                                  ),
                                  child: GestureDetector(
                                    // The merged node above carries the tap for
                                    // screen readers; the drag is pointer-only.
                                    excludeFromSemantics: true,
                                    onTap: _handleToggle,
                                    onHorizontalDragStart: _handleDragStart,
                                    onHorizontalDragUpdate:
                                        (DragUpdateDetails details) =>
                                            _handleDragUpdate(
                                              details,
                                              maxTravel,
                                              isRtl,
                                            ),
                                    onHorizontalDragEnd: _handleDragEnd,
                                    onHorizontalDragCancel: _handleDragCancel,
                                    child: AnimatedBuilder(
                                      animation: _controller,
                                      builder: (BuildContext context, Widget? child) {
                                        final double rawProgress =
                                            _controller.value;
                                        final double progress = animations
                                            .defaultCurve
                                            .transform(rawProgress);

                                        // LERP track and thumb colors
                                        final Color currentTrackColor = .lerp(
                                          resolvedInactiveTrackColor,
                                          resolvedActiveTrackColor,
                                          rawProgress,
                                        )!;

                                        final Color currentThumbColor = .lerp(
                                          resolvedInactiveThumbColor,
                                          resolvedActiveThumbColor,
                                          rawProgress,
                                        )!;

                                        return Container(
                                          width: trackWidth,
                                          height: trackHeight,
                                          padding: .all(trackInnerPadding),
                                          decoration: BoxDecoration(
                                            color: currentTrackColor,
                                            borderRadius: .all(
                                              .circular(trackHeight / 2),
                                            ),
                                            border: .all(
                                              color: presetTokens
                                                  .resolveControlBorderColor(
                                                    colors,
                                                  ),
                                              width: borderWidth,
                                            ),
                                          ),
                                          child: Align(
                                            alignment: Alignment(
                                              isRtl
                                                  ? 1.0 - 2.0 * progress
                                                  : 2.0 * progress - 1.0,
                                              0.0,
                                            ),
                                            child: Container(
                                              width: resolvedThumbSize,
                                              height: resolvedThumbSize,
                                              decoration: BoxDecoration(
                                                color: currentThumbColor,
                                                shape: .circle,
                                                border: .all(
                                                  color: presetTokens
                                                      .resolveControlBorderColor(
                                                        colors,
                                                      ),
                                                  width: borderWidth,
                                                ),
                                                boxShadow:
                                                    widget.value &&
                                                        presetTokens
                                                            .selectedDropsShadow
                                                    ? null
                                                    : presetTokens
                                                          .resolveShadow(
                                                            shadows,
                                                            JustShadowLevel.xs,
                                                            isPressed: false,
                                                          ),
                                              ),
                                              child: widget.thumbIcon != null
                                                  ? Center(
                                                      child: widget.thumbIcon!(
                                                        widget.value,
                                                      ),
                                                    )
                                                  : null,
                                            ),
                                          ),
                                        );
                                      },
                                    ),
                                  ),
                                ),
                              ),
                              if (widget.label != null) ...<Widget>[
                                SizedBox(width: spacing.sm),
                                Flexible(
                                  child: DefaultTextStyle(
                                    style: resolvedTextStyle,
                                    child: widget.label!,
                                  ),
                                ),
                              ],
                            ],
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
      ),
    );
  }
}
